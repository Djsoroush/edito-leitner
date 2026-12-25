-- Édito Leitner — optional sync with a code.
-- Run once in Supabase: SQL Editor → New query → paste → Run.
-- The table is locked (no direct access). The app can only call the two functions below,
-- and only with a code. The code itself is never stored: only its SHA-256 hash.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.edito_sync (
  id         text primary key,                 -- sha256(code)
  cards      jsonb  not null default '{}'::jsonb,
  settings   jsonb  not null default '{}'::jsonb,
  rev        bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.edito_sync enable row level security;
revoke all on table public.edito_sync from anon, authenticated;

-- Save changed cards. For each card the newest answer (position 4 = time) wins.
create or replace function public.edito_push(p_code text, p_cards jsonb, p_settings jsonb default null, p_create boolean default false)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare h text; r public.edito_sync; v_prev bigint;
begin
  if p_code is null or p_code !~ '^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_code'); end if;
  if p_cards is null then p_cards := '{}'::jsonb; end if;
  if jsonb_typeof(p_cards) <> 'object' or pg_column_size(p_cards) > 800000
     or (p_settings is not null and pg_column_size(p_settings) > 4000) then
    return jsonb_build_object('ok', false, 'error', 'too_big'); end if;
  h := encode(extensions.digest(p_code, 'sha256'), 'hex');
  select * into r from public.edito_sync where id = h for update;
  if not found then
    if not p_create then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
    insert into public.edito_sync(id) values (h) on conflict (id) do nothing;
    select * into r from public.edito_sync where id = h for update;
  end if;
  v_prev := r.rev;
  update public.edito_sync set
    cards = coalesce((
      select jsonb_object_agg(k, case
          when n is null then o
          when o is null then n
          when coalesce((n->>4)::numeric, 0) > coalesce((o->>4)::numeric, 0) then n
          else o end)
      from (select coalesce(a.key, b.key) as k, a.value as o, b.value as n
            from jsonb_each(r.cards) a
            full join (select key, value from jsonb_each(p_cards) where jsonb_typeof(value) = 'array') b
              on a.key = b.key) x), '{}'::jsonb),
    settings = case when p_settings is not null
                     and coalesce((p_settings->>'t')::numeric, 0) > coalesce((r.settings->>'t')::numeric, 0)
                    then p_settings else r.settings end,
    rev = r.rev + 1,
    updated_at = now()
  where id = h
  returning * into r;
  if pg_column_size(r.cards) > 2000000 then raise exception 'too big'; end if;
  return jsonb_build_object('ok', true, 'rev', r.rev, 'prev', v_prev);
end $$;

-- Read everything for a code. If the app already has the latest version, send nothing.
create or replace function public.edito_pull(p_code text, p_rev bigint default -1)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.edito_sync;
begin
  if p_code is null or p_code !~ '^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_code'); end if;
  select * into r from public.edito_sync where id = encode(extensions.digest(p_code, 'sha256'), 'hex');
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if r.rev = p_rev then return jsonb_build_object('ok', true, 'rev', r.rev, 'same', true); end if;
  return jsonb_build_object('ok', true, 'rev', r.rev, 'cards', r.cards, 'settings', r.settings);
end $$;

revoke all on function public.edito_push(text, jsonb, jsonb, boolean) from public;
revoke all on function public.edito_pull(text, bigint) from public;
grant execute on function public.edito_push(text, jsonb, jsonb, boolean) to anon, authenticated;
grant execute on function public.edito_pull(text, bigint) to anon, authenticated;

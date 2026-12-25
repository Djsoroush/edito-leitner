<p align="center">
  <a href="https://djsoroush.github.io/edito-leitner/"><img src="screenshots/banner.jpg" alt="Édito Leitner: 3,123 French words, the right ones each day, with le and la you remember" width="100%"></a>
</p>

<h3 align="center">French vocabulary that stays in your memory, with the right gender, a few minutes a day.</h3>

<p align="center">
  <a href="https://djsoroush.github.io/edito-leitner/"><b>📱 Open the app: djsoroush.github.io/edito-leitner</b></a><br>
  For Persian speakers · iPhone, Android and computer · free, no ads, no sign-up
</p>

<p align="center">
  <a href="https://github.com/Djsoroush/edito-leitner/actions/workflows/tests.yml"><img alt="Tests" src="https://github.com/Djsoroush/edito-leitner/actions/workflows/tests.yml/badge.svg?branch=main"></a>
  <img alt="Works without internet" src="https://img.shields.io/badge/works-without%20internet-1d8752">
  <img alt="No framework" src="https://img.shields.io/badge/stack-HTML%20·%20CSS%20·%20JS-172033">
</p>

## Why I built it

I love learning French, and I'm preparing for the **TCF exam**. The *Édito* course books have thousands of words, and
reading a list doesn't make them stay. I needed an app that helps me **memorize the vocabulary properly**.

So I built one that chooses the right words for each day. I use it often, and it helps me most with one of the hardest
parts of French: knowing if a word is **masculine or feminine**. My friends use it too, and they love it.

## Three things that make it different

### 🔵🔴 You learn the gender together with the word

<p align="center"><img src="screenshots/gender.jpg" alt="Three cards: la chaussure in red, le musicien and la musicienne side by side, and le or la journaliste" width="100%"></p>

- **Le is blue and la is red**, on every card and in the word list.
- **Both forms are shown when they exist:** *le musicien, la musicienne*. Tap one to hear it.
- **The article follows the real rule:** *l'hippopotame*, but *le haricot* and *le yaourt*.

### 👋 Missing a few days is not a disaster

Many study apps punish you with a mountain of cards. Here you choose a **daily goal**. After a break, the app spreads the
waiting reviews over the next days, pauses new words until you catch up, and tells you how long it will take.

### 🔄 Your phone and computer stay together, without an account

There is no email and no password. One device gives you a code, and you type it once on the other. If you study on both,
even offline, the progress is merged **card by card and the newest answer wins**.

## What it looks like

<p align="center"><img src="screenshots/screens.jpg" alt="Today, question, answer, word list, and the welcome back message after missed days" width="100%"></p>

<sub>The progress in these pictures is invented.</sub>

**Main features:** 3,123 words from A1 to B1 in book order, Persian meanings, French audio, five review boxes, extra
practice, search that ignores accents, light and dark mode, backup and restore.
[See the user guide](docs/GUIDE.md) in English and فارسی.

## How it works

```mermaid
flowchart LR
    A["📚 3,123 words"] --> B["🎯 Today's cards<br/>reviews first,<br/>then new words"]
    B --> C{"Did you<br/>know it?"}
    C -->|yes| D["⬆️ Next box<br/>back in 2, 4, 8,<br/>then 16 days"]
    C -->|no| E["↩️ Box 1<br/>back tomorrow"]
    D --> F["📱 Saved on the phone"]
    E --> F
    F <-.->|"optional sync,<br/>with a code"| G["☁️ Supabase"]
```

| Choice | Why |
|---|---|
| **The phone is the main copy** | The app opens fast and works fully offline. Sync is an extra, not a requirement. |
| **A code instead of an account** | The server keeps a hash of the code, the boxes, the study settings and a first name, nothing else. Nobody can read the table directly: the app can only call two functions. |
| **Plain HTML, CSS and JavaScript** | Nothing to install or compile, and free to host. |
| **Automatic tests in a real browser** | They check the boxes, missed days, sync, offline use and the word list, including genders that were wrong before. |

**Built with:** HTML, CSS, JavaScript, Service Worker, Supabase (PostgreSQL), Playwright and GitHub Actions.

## My part

I decided what the app should do, starting from what I needed as a learner: the vocabulary of my course, meanings in my
own language, and masculine and feminine on every card. I use it for my own study, so I see quickly what helps
and what gets in the way.

## What I learned

**An app can work perfectly and still teach something wrong.** A full check of the word list found 34 words with the
wrong gender, such as *la chaussure* shown as *le*. Nothing crashed, so it was easy to miss.

Now the content is tested like the code: each time something changes, automatic checks look at the genders, the meanings
and the order of the words.

## Focused on purpose

Édito Leitner does one thing well: it helps Persian speakers remember the words of one course, with their gender. That
focus keeps it simple, and it **makes learning easier, saves time and helps me concentrate**.

**Next:** original example sentences, and a mode where you listen and type the word.

## License

[MIT](LICENSE) for the code and the Persian meanings. The word selection, pronunciation and example sentences come from
[B-amooz](https://lang.b-amooz.com/fr/vocabulary/book-collection/10/edito) and are not covered by it.
*Édito* is published by Didier. This project is not affiliated with either. [Details](NOTICE.md).

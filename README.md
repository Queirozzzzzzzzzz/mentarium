# Mentarium

**English** | [Português (Brasil)](README.pt-BR.md)

A personal, local-first tutor for Brazilian university entrance exams (ENEM, Fuvest and ITA), with a choice of two looks: a clean modern one and a peaceful Frutiger Aero world.

You open it, click **Start studying**, and follow along for at most 60 minutes. Mentarium decides what is worth studying, skips what you already know, and brings knowledge back just before you would forget it.

![Modern style: a white card on a quiet light background](docs/screenshots/modern-desktop-home-day-en-US.jpg)
![Frutiger Aero style: a glass card over a sunny lake, green hills and white futuristic buildings](docs/screenshots/aero-desktop-home-day-en-US.jpg)

> **Status: design preview. A first set of study content exists, but the learning engine that will use it does not yet.** See [docs/PROGRESS.md](docs/PROGRESS.md).

## Principles

- Learning is measured by independent, lasting problem-solving, not by time or content consumed.
- Ambitious goals extend the horizon, never the daily workload.
- Study data stays on your device. No account, server or paid API is required.
- Estimates are always labelled as estimates.
- Available in English and Brazilian Portuguese.
- One app for computers and phones, always usable offline.

## Installation and usage

There is no public version yet, only a design preview with two sample activities. To run it, install [Node.js](https://nodejs.org/) 24 or newer, then:

```
git clone https://github.com/Queirozzzzzzzzzz/mentarium.git
cd mentarium
npm ci
npm run build
npm run preview
```

Open <http://localhost:4173/mentarium/>. To run all checks, use `npx playwright install chromium` once, then `npm run check`.

An Android test build exists for developers. See [how to install it](docs/TESTING.md#installing-a-test-build).

From Phase 4, Mentarium will:

- Open from a public web page and install on computers and phones, with no account.
- Offer an Android app, built from the same code. Publication on Google Play is planned for the final phase.
- Support several students on one device, each with separate progress.
- Move a student's progress between devices through an export file.

An illustrated guide in both languages for non-technical users will ship with that release. See the [roadmap](docs/ROADMAP.md).

## Documentation

Technical documentation is in English.

| Document | Contents |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Stack, platforms, storage, Google Play, privacy, risks |
| [Learning science](docs/LEARNING_SCIENCE.md) | Evidence behind the teaching method |
| [Adaptive engine](docs/ADAPTIVE_ENGINE.md) | Mastery, scheduling, reviews |
| [Curriculum](docs/CURRICULUM.md) | Exam facts, weights, coverage strategy |
| [Content format](docs/CONTENT_FORMAT.md) | Authoring, validation, licensing |
| [Visual identity](docs/VISUAL_IDENTITY.md) | Design rules of both visual styles |
| [Gamification](docs/GAMIFICATION.md) | XP, achievements, evolving world |
| [Roadmap](docs/ROADMAP.md) | Phases and acceptance criteria |
| [Progress](docs/PROGRESS.md) | Current state and next step |
| [Testing](docs/TESTING.md) | Test strategy and simulated students |

## Contributing

1. Read [CLAUDE.md](CLAUDE.md) for the project rules, whether or not you use Claude Code.
2. Keep changes small and covered by tests.
3. For educational content, follow [the content format](docs/CONTENT_FORMAT.md), including sources and licensing.
4. Update both README versions together.
5. Never include personal study data in commits, issues or screenshots.

## Licenses

- **Source code:** [MIT](LICENSE).
- **Original educational content:** [CC BY-SA 4.0](LICENSE-CONTENT). This covers original material in `content/`.
- **Third-party material is excluded from both.** This includes official exam questions, which keep their own terms and attribution, and the [bundled software and font](public/third-party-licenses.txt). See the [licensing policy](docs/CONTENT_FORMAT.md#licensing-policy).

Mentarium is independent. It is not affiliated with or endorsed by Inep, MEC, Fuvest, USP or ITA.

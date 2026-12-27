# Mentarium

**English** | [Português (Brasil)](README.pt-BR.md)

A personal, local-first tutor for Brazilian university entrance exams (ENEM, Fuvest and ITA), set in a peaceful Frutiger Aero world.

You open it, click **Start studying**, and follow along for at most 60 minutes. Mentarium decides what is worth studying, skips what you already know, and brings knowledge back just before you would forget it.

> **Status: planning complete, no application yet.** See [docs/PROGRESS.md](docs/PROGRESS.md).

## Principles

- Learning is measured by independent, lasting problem-solving, not by time or content consumed.
- Ambitious goals extend the horizon, never the daily workload.
- Study data stays on your device. No account, server or paid API is required.
- Estimates are always labelled as estimates.
- Available in English and Brazilian Portuguese.

## Installation and usage

Not available yet. From Phase 4, Mentarium will:

- Open from a public web page and install on computers and phones, with no account.
- Support several students on one device, each with separate progress.
- Move a student's progress between devices through an export file.

An illustrated guide in both languages for non-technical users will ship with that release. See the [roadmap](docs/ROADMAP.md).

## Documentation

Technical documentation is in English.

| Document | Contents |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Stack, modules, storage, privacy, risks |
| [Learning science](docs/LEARNING_SCIENCE.md) | Evidence behind the teaching method |
| [Adaptive engine](docs/ADAPTIVE_ENGINE.md) | Mastery, scheduling, reviews |
| [Curriculum](docs/CURRICULUM.md) | Exam facts, weights, coverage strategy |
| [Content format](docs/CONTENT_FORMAT.md) | Authoring, validation, licensing |
| [Visual identity](docs/VISUAL_IDENTITY.md) | Frutiger Aero design rules |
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
- **Third-party material is excluded from both.** This includes official exam questions, which keep their own terms and attribution. See the [licensing policy](docs/CONTENT_FORMAT.md#licensing-policy).

Mentarium is independent. It is not affiliated with or endorsed by Inep, MEC, Fuvest, USP or ITA.

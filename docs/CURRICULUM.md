# Curriculum

## Default target profile

| Priority | Target |
|---|---|
| Primary | ENEM 2027, for Computer Science at USP |
| Additional | Fuvest (Computer Science) and ITA (Computer Engineering) |
| Foreign language | English |
| Milestone | ENEM 800+, followed by continued academic growth |

Targets are settings, not code.

## Exam facts

Checked on 2026-12-27. These are the latest published rules, and the 2027 cycle may differ. **Recheck every edital before encoding a blueprint.**

### ENEM

- News reports citing Inep say the format stays the same in 2027, with a new matrix from 2028 [1]. The 2027 edital was not yet published.
- ENEM 2026 was held on 8 and 15 November. If 2027 is similar, about 315 study hours remain at 60 minutes a day.
- The reference matrix has 30 competencies and 120 skills across four areas, plus a list of knowledge objects [2].
- The essay has five competencies, each scored 0–200.

**ENEM-USP, Computer Science (IME, full-time)**, from the 2027 admission rules, which used ENEM 2026 [3]:

| Test | Weight | Minimum |
|---|---|---|
| Mathematics | 3 | 650 |
| Essay | 2 | 500 |
| Natural Sciences | 2 | 500 |
| Languages | 2 | 500 |
| Humanities | 1 | 500 |

The São Carlos course (ICMC, *Ciências de Computação*) uses the same weights with lower minimums. The essay is the first tie-breaker.

### Fuvest 2028 (held in 2027)

- Phase 1 has 80 multiple-choice questions, according to news reports.
- Phase 2, day 1: 8 questions plus an essay, according to news reports.
- Phase 2, day 2: 10 questions, according to news reports. Computer Science takes **type 1, Mathematics** [4].

### ITA

From the official 2027 edital [5]:

- Phase 1: 48 questions, 12 each in Mathematics, Physics, Chemistry and English.
- Each subject needs at least 5 correct. **English is only a cutoff**: it does not count toward the average.
- Phase 2: 10 written questions each in Mathematics, Physics and Chemistry, plus 15 Portuguese questions and an essay.
- Final average: 20% phase 1, and 20% each for Mathematics, Physics, Chemistry and Portuguese.
- There are eligibility rules, including age and medical requirements. Candidates should read them early.

## What this implies

- Mathematics matters most in all three targets.
- Physics and Chemistry serve ENEM and ITA together, so depth there pays twice.
- The essay has a high weight, breaks ties, and develops slowly. Start it early.
- Humanities has the lowest weight for this course, but still counts and has a minimum. Gaps are covered efficiently, not ignored.
- English serves ENEM's foreign language questions, Fuvest and the ITA cutoff.

These are starting weights. Actual priorities come from the [engine](ADAPTIVE_ENGINE.md) and the student's evidence.

## Scope

Mathematics, Physics, Chemistry, Biology, History, Geography, Philosophy, Sociology, Portuguese, Literature, English, Spanish and Essay. Spanish comes last, because the default profile uses English.

Planning estimate: about 400 concepts for ENEM, and about 200 extensions for Fuvest and ITA. Actual counts will come from mapping the official syllabi.

## Expansion order

1. **Seed (Phase 2):** about 25 concepts across all areas, including prerequisite chains such as ratio → percentage → stoichiometry.
2. **Highest value first:** by exam relevance, area weight, and number of concepts unlocked.
3. **Depth with breadth:** Fuvest and ITA levels are added to a concept when it is written, if they build on it naturally. Mathematics, Physics and Chemistry go first.
4. **Remaining coverage**, until every official item is mapped.

Content ships in batches while the app is in use. The student's own gaps can reorder the queue.

## Honest coverage

- Coverage is reported per exam and area as mapped, written and validated.
- The interface says when an area is incomplete. Partial coverage is never presented as full preparation.
- Exam relevance records its source. Without data, it is labelled an editorial estimate.

## Sources

1. [Folha de Dourados: Inep discute nova matriz do Enem](https://www.folhadedourados.com.br/inep-discute-nova-matriz-do-enem-mas-mudancas-ocorrerao-a-partir-de-2028) (secondary source)
2. [Inep: Matriz de Referência ENEM](https://download.inep.gov.br/download/enem/matriz_referencia.pdf)
3. [USP: Resolução ENEM-USP 2027, Anexo II](https://www.fuvest.br/wp-content/uploads/enem2027-resolucao.pdf)
4. [Fuvest: tipos de prova da 2ª fase 2028](https://www.fuvest.br/wp-content/uploads/fuvest2028-fase2-tipos-prova.pdf). Question counts come from [Estratégia](https://vestibulares.estrategia.com/portal/noticias/fuvest-anuncia-mudancas-no-vestibular-2028-veja-como-ficam-as-provas/) (secondary source).
5. [ITA: edital 2027](https://www.vestibular.ita.br/instrucoes/edital_2027.pdf)

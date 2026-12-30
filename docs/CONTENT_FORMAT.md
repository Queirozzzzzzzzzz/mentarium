# Content format

Format versions: **1.0**, and [**1.1**](#complete-lessons-format-11) for complete lessons. New concepts use 1.1. The schema in [`tools/content/schema.ts`](../tools/content/schema.ts) is the authority on fields. This page explains how to use them.

## Layout

```
content/
  concepts/<area>/<concept-id>.yaml          structure and logic, no prose
  concepts/<area>/<concept-id>.pt-BR.yaml    Portuguese text
  concepts/<area>/<concept-id>.en-US.yaml    English text
  official/<exam>/<year>/<id>.yaml           official items, under their own terms
  exams/<exam>-<year>.yaml                   blueprints: sections, weights, dates
  sources.yaml                               bibliography, referenced by id
  checks/<concept-id>.yaml                   records of second solutions
```

Original content is CC BY-SA 4.0. One set of files per concept keeps authoring and review small. Ids are permanent.

## Commands

| Command | Use |
|---|---|
| `npm run content` | Check everything, and report sizes |
| `npm run content -- stamp <id>` | Record that the English text matches the current Portuguese text. Run it only after comparing them |
| `npm run content -- sheet <id>` | Print a concept without answers, to be solved again |

Use `all` in place of an id for every concept. Builds run the same checks, and fail on any problem.

## Concept example

Structure, shortened from [`mat.porcentagem.variacao.yaml`](../content/concepts/matematica/mat.porcentagem.variacao.yaml):

```yaml
format: '1.0'
id: mat.porcentagem.variacao
area: matematica
license: CC-BY-SA-4.0
status: machine_checked
minutes: 12
prerequisites: [{ id: mat.razao, level: foundation }]
objectives: [sucessivos]
relevance: { enem: { value: 0.9, basis: editorial } }   # basis: editorial, or a source id
matrix: [enem.mt.H16]
explanations: [{ id: intuicao, kind: intuition }]       # intuition | precise | alternative
examples: [{ id: aumento-e-desconto, level: enem }]
misconceptions: [{ id: soma-percentuais, repair: intuicao }]
items:
  - id: desconto-sucessivo
    family: sucessivos
    objective: sucessivos
    level: enem                # foundation | enem | enem_advanced | fuvest | ita
    context: familiar          # familiar | unfamiliar
    type: numeric              # numeric | choice | multistep | open | essay
    minutes: 2
    params: { p: { from: 100, to: 400, step: 50, format: brl }, d: { in: [10, 20, 30] } }
    let: { resta: 100 - d }
    answer: p * (1 - d/100)^2
    decimals: 2
    bounds: [40, 400]
    wrong: [{ value: p * (1 - 2*d/100), misconception: soma-percentuais }]
sources: [inep-matriz]
```

Text, `mat.porcentagem.variacao.en-US.yaml`. The `pt-BR` file has the same keys, except `matches`:

```yaml
matches: "0123456789ab"        # written by the stamp command
title: Percentage change
explanations:
  intuicao: |-
    Increasing by 10% means multiplying by [[1.10]].
items:
  desconto-sucessivo:
    prompt: A product that costs [[p]] gets two successive discounts of [[d]]%. What is the final price, in reais?
    solution: Each discount keeps [[resta]]% of the previous price.
```

**Fields that need care**

- `let` names values worked out from the parameters, for use in answers and texts.
- `where` lists conditions that discard unwanted combinations of parameters.
- `bounds` is the range in which every answer must fall. Choose it by estimating, not by running the formula.
- `decimals` is how many decimals the exact answer needs. With `rounded: true` the answer may be endless, and a correct rounding is accepted.
- `unit` on parameters, `let` and answers makes the compiler check dimensions. Physical constants are parameters with units.
- `wrong` and `misconception` link a typical mistake to the explanation that repairs it.
- `uses` lists other concepts an item needs besides its own.

## Text markup

| Written | Shown |
|---|---|
| `[[name]]` | Value of a parameter or `let`, with its format and unit |
| `[[1.5]]` | That number, with the separators of each language |
| `\( … \)` and `\[ … \]` | Formula inside a sentence, and on its own line |
| `**text**` and `*text*` | Strong, and emphasis. No formulas inside |
| Lines starting with `- ` | List |
| Lines like `| a | b |` | Table. The first line is its header |
| `{{name}}` on its own line | [Figure](#complete-lessons-format-11) |

## Packaging

The build writes one pack per area, `content/<area>.json`, with both languages and without drafts, and `content/index.json` with the logic and titles of the published concepts. The web app keeps the packs for offline use, and the Android app carries the same files. Packs are not committed. Figures are part of the text files, so there are no images to load. CI warns when the projected total nears the [download target](ARCHITECTURE.md#performance-targets).

## Languages

- `pt-BR` is the source language for content, because the exams are Brazilian. `en-US` is translated from it.
- Structure is written once. Text files cannot contain answers, parameters, levels or any other logic.
- Numbers with separators use [markup](#text-markup), so each language gets the right ones, including inside formulas.
- Brazilian context stays Brazilian in English: reais remain reais.
- Each text file records the version of the source text it matches. Editing the Portuguese marks the English as outdated.

**Text that is not translated**

| Material | Shown as |
|---|---|
| Official exam questions | Original language. Inep's no-derivatives license also rules out publishing translations |
| Portuguese, Literature and Essay passages | Portuguese, since the language itself is being studied |
| Foreign language passages | Their own language |

These carry a `lang` field. Instructions, original explanations and feedback around them are still translated.

## Templates first

- Prefer one parameterized template to many similar static items. A seed makes each variant reproducible.
- Expressions use a small arithmetic language with our own evaluator. No `eval`.
- Templates may also vary context, representation and the unknown, since changing only numbers tests little.
- Variants of one template share a `family` and count once as mastery evidence.
- Changing language is not a new variant.
- Reuse an explanation by id rather than rewriting it.
- Write static items where reasoning cannot be parameterized, such as text interpretation and history.

Target per concept: 2–4 item families covering the levels it needs, with at least one unfamiliar context. Add more only when the engine runs out of useful items.

## Validation status

| Status | Requirement |
|---|---|
| `draft` | Written. Never shown to students |
| `machine_checked` | Passes every automated check |
| `cross_checked` | Solved again without seeing the key, with the same result. Factual claims match a cited source. Both languages are complete, and the translation was compared with the source |
| `human_reviewed` | Approved by a qualified person |

The compiler refuses `cross_checked` without a matching record in `content/checks/`: made by a solver who never saw the answers (`independent: true`), agreeing on two versions of every item, with facts and translation compared. Any later change to the concept makes the record expire. Open answers are compared by reading.

**`cross_checked` is not human validation.** The seed concepts were checked on 2026-12-27, and the three complete lessons again on 2026-12-29, by separate AI agents. Some solved every closed question from sheets without answers, twice, and matched the key each time. Others then reviewed facts, levels, teaching quality and translation, with the full content in view. They come from the same family of models as the author, so they can share its blind spots. No concept is `human_reviewed` yet: [PROGRESS](PROGRESS.md#for-human-review) lists what most needs a person.

A second solution by the author is useful but is recorded as `independent: false`, and does not raise the status.

Students see `cross_checked` and above. The student should not review their own upcoming items, because it spoils them. The lesson of each topic says how it was checked, and an error can be reported from there and after any answer.

## Automated checks

- Schema, unique ids, file names, valid references, and an acyclic prerequisite graph. A prerequisite level must exist in the other concept.
- Every template is tried with up to 400 combinations of values. Answers must be finite, within bounds, and exact at the stated number of decimals.
- Wrong answers must differ from the right one and from each other, for every combination. Choice items have one correct option and no two that look the same.
- LaTeX renders, and units are consistent.
- Near-duplicate prompts are flagged.
- Every level a concept offers can be mastered: two families and an unfamiliar context.
- Every objective, misconception and passage is used by some item.
- Sources and license fields are present.
- Both languages have identical keys and values, with none missing, empty or outdated.
- Text files contain no logic, and no separators typed by hand.
- Untranslated passages declare `lang`.
- In format 1.1, no [part of the lesson](#complete-lessons-format-11) is missing. Figures use only allowed shapes, every label exists in both languages, and every figure is shown at the same places in both.

[`tests/unit/content/checks.test.ts`](../tests/unit/content/checks.test.ts) breaks a valid concept in one way at a time, and proves that every check can fail.

**What they cannot tell:** whether a prompt is clear, a fact is true, or an answer key rests on sound reasoning. That is what cross-checking is for.

## Complete lessons: format 1.1

Version 1.1 makes a concept a complete lesson, not only a set of questions. Three concepts use it, as samples for [the owner to review](ROADMAP.md#phase-6b-complete-lessons): [`mat.funcao.quadratica`](../content/concepts/matematica/mat.funcao.quadratica.yaml), [`fis.energia.mecanica`](../content/concepts/fisica/fis.energia.mecanica.yaml) and [`his.brasil.abolicao`](../content/concepts/historia/his.brasil.abolicao.yaml). The other 22 still use 1.0, which stays valid until they are upgraded. Use the samples as models.

| Part of a lesson | What 1.1 requires | The 25 concepts before |
|---|---|---|
| Theory | An `intuition` and a `precise` explanation for every level. More may follow, with a `level`, for text that only matters from there on | Two short texts, 57 words each (median) |
| Another way to explain | An `alternative`. It must change the representation: a table, a picture, a concrete case or an analogy, not other words | 1 of 25 |
| Worked examples | One at the lowest level, and one at each level above `enem` that has questions | Missing in 12 of 15 with advanced levels |
| Common mistakes | `mistake`, plus `fix`: why it fails and what to do instead | One line that names the mistake |
| Wrong options | `why`: what is wrong with each one | 35 of 96 said nothing |
| Search words | `search`, for the lowest level and for each level above `enem` that has questions | None |
| Solutions | A paragraph, or a list of steps | One paragraph |
| Figures | Optional. Used where a drawing explains better than words | None |

Text file, only what is new:

```yaml
explanations:
  intuicao: |-
    Text before the drawing.
    {{curva}}
misconceptions:
  soma-percentuais:
    mistake: Adding successive percentages, as if they all applied to the initial value
    fix: The second change starts from a new value. Multiply the factors instead of adding the rates.
figures:
  curva:
    caption: Shown below the drawing.
    description: Read aloud to who cannot see it. It says what the drawing shows, not only its subject.
    labels: { topo: highest point }
search:
  enem:
    youtube: [successive percentage changes explained]
    google: [successive percentage change practice problems]
items:
  sobe-e-desce:
    why:
      igual: The fall applies to a larger amount than the rise did, so it takes away more than was added.
```

**Figures** are drawn once, in the structure file:

```yaml
figures:
  curva:
    size: [320, 200]
    svg: |-
      <path class="line" d="M20 180Q160 -100 300 180"/>
      <text class="strong" x="160" y="30" text-anchor="middle">{topo}</text>
```

- Allowed shapes and looks are in [`tools/content/figure.ts`](../tools/content/figure.ts). There are no colours: the visual style decides them. Text is always a label, so it can be translated.
- Keep the width at 320, the narrowest phone, and leave room for longer labels in the other language.
- `{{name}}` goes on its own line of an explanation or example, at the same place in both languages. Questions have no figures yet.

**Rules for search words**

- Written for each language, not translated: `aumentos e descontos sucessivos enem` has no English twin. The check for outdated translations skips them.
- Specific enough to land on this concept at its level, with the words teachers use. One to three phrases each, up to 80 characters. YouTube phrases suit a lesson, and Google phrases suit a text or exercises.
- Never a link to one video or page: those disappear, and nobody here has checked them.
- Never needed to understand the concept or to answer its questions.

**Reading time** comes from the text, at a slow reading pace, and tells the engine whether a lesson fits in the time left. Split a text that is too long to read at once.

**Upgrading makes the check record expire**, because the concept changed. The upgraded concept needs a new independent cross-check.

## Licensing policy

This is a working policy, not legal advice. Checked on 2026-12-27.

| Material | Finding | Policy |
|---|---|---|
| Inep items | [Portaria Inep 591/2026](https://abmes.org.br/arquivos/legislacoes/legislacoes-2026-12-01-d08282a6.pdf), arts. 8–10, accepts educational use of isolated published items within copyright law and citation limits | Isolated items only, never whole exams |
| Inep website | The footer licenses its content under [CC BY-ND 3.0](https://creativecommons.org/licenses/by-nd/3.0/deed.pt_BR). Whether that covers exam PDFs on the download server is not stated | Copy verbatim with attribution. **Do not adapt**: write an original item instead |
| Texts and images inside items | May belong to third parties | Exclude the item unless its rights are clear |
| Inep name and logos | The ordinance allows naming the exam, but bans logos and implied affiliation | Text references only, plus a notice of independence |
| Fuvest and ITA items | No reuse license found | Link to the official exam. Write original items |
| Citation right | [Law 9.610/1998](https://www2.camara.leg.br/legin/fed/lei/1998/lei-9610-19-fevereiro-1998-365399-normaatualizada-pl.html), art. 46, III and VIII | Short, justified, attributed passages |

Each official item records: exam, year, booklet colour, question number, URL, access date, license basis and official answer source. If any is missing, the build fails.

Original items may follow an exam's style, but are never labelled as official.

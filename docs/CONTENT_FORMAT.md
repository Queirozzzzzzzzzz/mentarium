# Content format

Format version: **0.2 (draft)**. Phase 2 finalizes it as 1.0 with a Zod schema, which then becomes the authority.

## Layout

```
content/
  concepts/<area>/<concept-id>.yaml          structure and logic, no prose
  concepts/<area>/<concept-id>.pt-BR.yaml    Portuguese text
  concepts/<area>/<concept-id>.en-US.yaml    English text
  official/<exam>/<year>/<id>.yaml           official items, under their own terms
  exams/<exam>-<year>.yaml                   blueprints: sections, weights, dates
  sources.yaml                               bibliography, referenced by id
```

Original content is CC BY-SA 4.0. One set of files per concept keeps authoring and review small. Ids are permanent.

## Concept example

Structure, `mat.porcentagem.variacao.yaml`:

```yaml
format: 0.2
id: mat.porcentagem.variacao
area: matematica
prerequisites:
  - { id: mat.razao, level: foundation }
objectives: [sucessivos]
relevance:
  enem: { value: 0.9, basis: editorial }   # or a source id
matrix: [enem.mt.H16]
minutes: 12
explanations:
  - { id: intuicao, kind: intuition }      # intuition | precise | alternative
examples: []
misconceptions:
  - { id: soma-percentuais, repair: intuicao }
items:
  - id: desconto-sucessivo
    family: sucessivos
    level: enem
    context: familiar          # familiar | unfamiliar
    type: numeric              # numeric | choice | open | multistep | essay
    params:
      p: { from: 100, to: 400, step: 50, format: brl }
      d: { in: [10, 20, 30] }
    answer: p * (1 - d/100)^2
    tolerance: 0.01
    wrong:
      - { value: p * (1 - 2*d/100), misconception: soma-percentuais }
sources: [inep-matriz]
status: draft
```

Text, `mat.porcentagem.variacao.en-US.yaml`. The `pt-BR` file has exactly the same keys:

```yaml
title: Percentage change
objectives:
  sucessivos: Calculate successive increases and discounts
explanations:
  intuicao: |
    Increasing by 10% means multiplying by {num:1.10}.
misconceptions:
  soma-percentuais: Adds successive percentages together
items:
  desconto-sucessivo:
    prompt: |
      A product that costs {p} gets two successive discounts of {d}%. What is the final price?
    solution: |
      Each discount applies to the already reduced price.
```

## Packaging

The compiler writes one pack per area, with both languages, and reports its size. Every platform uses the same packs. Images must be SVG or WebP. CI warns when the projected total nears the [download target](ARCHITECTURE.md#performance-targets).

## Languages

- `pt-BR` is the source language for content, because the exams are Brazilian. `en-US` is translated from it.
- Structure is written once. Text files cannot contain answers, parameters, levels or any other logic.
- Numbers in text use placeholders, such as `{p}` and `{num:1.10}`, so each language gets the right separators, including inside formulas.
- Diagram labels are text entries, never drawn into the image.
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

Students see `cross_checked` and above, and the app shows the status. The student should not review their own upcoming items, because it spoils them. A "Reportar erro" button appears after each answer.

## Automated checks

- Schema, unique ids, valid references, and an acyclic prerequisite graph.
- Every template is sampled. Answers must be finite, sensible and within limits.
- Wrong options must differ from the answer and from each other, for every sample.
- LaTeX renders, and units are consistent.
- Near-duplicate prompts are flagged.
- Every mastery claim is reachable: enough families and an unfamiliar context.
- Sources and license fields are present.
- Both languages have identical keys and placeholders, with none missing, empty or outdated.
- Text files contain no logic.
- Untranslated passages declare `lang`.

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

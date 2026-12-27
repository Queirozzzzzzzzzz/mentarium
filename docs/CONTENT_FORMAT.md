# Content format

Format version: **0.1 (draft)**. Phase 2 finalizes it as 1.0 with a Zod schema, which then becomes the authority.

## Layout

```
content/
  concepts/<area>/<concept-id>.yaml    original content (CC BY-SA 4.0)
  official/<exam>/<year>/<id>.yaml     official items, under their own terms
  exams/<exam>-<year>.yaml             blueprints: sections, weights, dates
  sources.yaml                         bibliography, referenced by id
```

One file per concept keeps authoring and review small. Ids are permanent.

## Concept example

```yaml
format: 0.1
id: mat.porcentagem.variacao
title: Variação percentual
area: matematica
prerequisites:
  - { id: mat.razao, level: foundation }
objectives:
  - Calcular aumentos e descontos sucessivos
relevance:
  enem: { value: 0.9, basis: editorial }   # or a source id
matrix: [enem.mt.H16]
minutes: 12
explanations:
  - id: intuicao
    kind: intuition            # intuition | precise | alternative
    body: |
      Aumentar 10% é multiplicar por $1{,}10$.
examples: []
misconceptions:
  - id: soma-percentuais
    text: Soma percentuais sucessivos
    repair: intuicao
items:
  - id: desconto-sucessivo
    family: sucessivos
    level: enem
    context: familiar          # familiar | unfamiliar
    type: numeric              # numeric | choice | open | multistep | essay
    params:
      p: { from: 100, to: 400, step: 50 }
      d: { in: [10, 20, 30] }
    prompt: |
      Um produto de R$ {p} recebe dois descontos seguidos de {d}%. Qual é o preço final?
    answer: p * (1 - d/100)^2
    tolerance: 0.01
    wrong:
      - { value: p * (1 - 2*d/100), misconception: soma-percentuais }
    solution: |
      Cada desconto incide sobre o valor já reduzido.
sources: [inep-matriz]
status: draft
```

## Templates first

- Prefer one parameterized template to many similar static items. A seed makes each variant reproducible.
- Expressions use a small arithmetic language with our own evaluator. No `eval`.
- Templates may also vary context, representation and the unknown, since changing only numbers tests little.
- Variants of one template share a `family` and count once as mastery evidence.
- Reuse an explanation by id rather than rewriting it.
- Write static items where reasoning cannot be parameterized, such as text interpretation and history.

Target per concept: 2–4 item families covering the levels it needs, with at least one unfamiliar context. Add more only when the engine runs out of useful items.

## Validation status

| Status | Requirement |
|---|---|
| `draft` | Written. Never shown to students |
| `machine_checked` | Passes every automated check |
| `cross_checked` | Solved again without seeing the key, with the same result. Factual claims match a cited source |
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

# Mentarium

[English](README.md) | **Português (Brasil)**

Um tutor pessoal para vestibulares brasileiros (ENEM, Fuvest e ITA), que funciona no seu próprio dispositivo e oferece dois visuais: um moderno e limpo e um tranquilo mundo Frutiger Aero.

Você abre, clica em **Começar estudo** e segue as atividades por no máximo 60 minutos. O Mentarium decide o que vale a pena estudar, pula o que você já sabe e retoma cada conhecimento pouco antes de você esquecê-lo.

![Estilo Moderno: um cartão branco sobre um fundo claro e discreto](docs/screenshots/modern-desktop-home-day-pt-BR.jpg)
![Estilo Frutiger Aero: um cartão de vidro sobre um lago ensolarado, colinas verdes e prédios brancos futuristas](docs/screenshots/aero-desktop-home-day-pt-BR.jpg)

> **Situação: já dá para estudar todos os dias, com um primeiro conjunto de 25 assuntos.** O conteúdo foi conferido por IA, ainda não por professores. Veja [docs/PROGRESS.md](docs/PROGRESS.md).

## Princípios

- O aprendizado é medido pela capacidade duradoura de resolver problemas por conta própria, não por tempo ou conteúdo consumido.
- Metas ambiciosas ampliam o prazo, nunca a carga diária.
- Os dados de estudo ficam no seu dispositivo. Não é preciso ter conta, servidor nem API paga.
- Estimativas são sempre identificadas como estimativas.
- Disponível em inglês e português do Brasil.
- Um só aplicativo para computadores e celulares, sempre utilizável sem internet.

## Instalação e uso

Abra **<https://queirozzzzzzzzzz.github.io/mentarium/>** em um computador ou celular. Funciona sem internet depois da primeira visita e pode ser instalado como um aplicativo, sem conta. O [guia ilustrado](docs/guide/README.pt-BR.md) explica a instalação, o uso diário, vários estudantes no mesmo aparelho e como levar o progresso para outro aparelho.

Para executá-lo a partir do código-fonte, instale o [Node.js](https://nodejs.org/) 24 ou mais recente e então:

```
git clone https://github.com/Queirozzzzzzzzzz/mentarium.git
cd mentarium
npm ci
npm run build
npm run preview
```

Abra <http://localhost:4173/mentarium/>. Para executar todas as verificações, use `npx playwright install chromium` uma vez e depois `npm run check`.

Um aplicativo Android é feito com o mesmo código. Por enquanto, ele é uma versão de teste para desenvolvedores. Veja [como instalá-la](docs/TESTING.md#installing-a-test-build). A publicação no Google Play está prevista para a última fase do [roteiro](docs/ROADMAP.md).

## Documentação

A documentação técnica está em inglês.

| Documento | Conteúdo |
|---|---|
| [Arquitetura](docs/ARCHITECTURE.md) | Tecnologias, plataformas, armazenamento, Google Play, privacidade, riscos |
| [Ciência da aprendizagem](docs/LEARNING_SCIENCE.md) | Evidências por trás do método de ensino |
| [Motor adaptativo](docs/ADAPTIVE_ENGINE.md) | Domínio, planejamento, revisões |
| [Currículo](docs/CURRICULUM.md) | Dados das provas, pesos, estratégia de cobertura |
| [Formato do conteúdo](docs/CONTENT_FORMAT.md) | Autoria, validação, licenciamento |
| [Identidade visual](docs/VISUAL_IDENTITY.md) | Regras de design dos dois estilos visuais |
| [Gamificação](docs/GAMIFICATION.md) | XP, conquistas, mundo em evolução |
| [Roteiro](docs/ROADMAP.md) | Fases e critérios de aceitação |
| [Progresso](docs/PROGRESS.md) | Estado atual e próximo passo |
| [Testes](docs/TESTING.md) | Estratégia de testes e estudantes simulados |

## Como contribuir

1. Leia as regras do projeto em [CLAUDE.md](CLAUDE.md), mesmo que você não use o Claude Code.
2. Faça mudanças pequenas e cobertas por testes.
3. Para conteúdo educacional, siga [o formato do conteúdo](docs/CONTENT_FORMAT.md), incluindo fontes e licenciamento.
4. Atualize as duas versões do README juntas.
5. Nunca inclua dados pessoais de estudo em commits, issues ou capturas de tela.

## Licenças

- **Código-fonte:** [MIT](LICENSE).
- **Conteúdo educacional original:** [CC BY-SA 4.0](LICENSE-CONTENT). Abrange o material original em `content/`.
- **Materiais de terceiros estão excluídos de ambas.** Isso inclui questões oficiais de provas, que mantêm seus próprios termos e atribuição, e também [os softwares e a fonte incluídos](public/third-party-licenses.txt). Veja a [política de licenciamento](docs/CONTENT_FORMAT.md#licensing-policy).

O Mentarium é independente. Não tem vínculo com Inep, MEC, Fuvest, USP ou ITA, nem é endossado por eles.

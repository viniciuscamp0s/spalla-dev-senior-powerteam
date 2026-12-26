# Créditos

Este repositório junta as habilidades de desenvolvimento que usamos todos os dias com o Claude Code e o Codex. Uma
parte é nossa (os documentos, as skills em [`skills/`](skills/) e as ferramentas). A maior parte são skills, plugins e
ferramentas abertas de terceiros: **elas não são redistribuídas aqui**. Apontamos para o repositório original, com
autor e licença conferidos no próprio repositório em 25/11/2026, e a instalação baixa de lá. Todo o mérito delas é de
quem as fez.

Se você é autor de uma delas e quer outra forma de crédito, abra uma issue.

## Skills e plugins de terceiros, por função

| Função | Skill ou plugin | Autor | Repositório original | Licença |
|---|---|---|---|---|
| Planejar, executar, testar, depurar, revisar (o método inteiro) | `superpowers`: `brainstorming`, `writing-plans`, `executing-plans`, `subagent-driven-development`, `dispatching-parallel-agents`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `using-git-worktrees`, `finishing-a-development-branch`, `writing-skills` | Jesse Vincent (obra) | [obra/superpowers](https://github.com/obra/superpowers) | MIT |
| Construir uma funcionalidade com exploração, arquitetura e revisão | `feature-dev` (plugin oficial) | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Revisar código | `code-review` (plugin oficial) | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Simplificar código | `code-simplifier` (plugin oficial) | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Segurança (varredura e triagem) | `claude-security` (plugin oficial) e o comando `/security-review` do Claude Code | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Segurança (classes de ataque por domínio, porteira do achado, severidade, verificador) | `security-audit-skill`: entrou em parte na nossa `checagem-de-seguranca` (riscos 18 a 20, porteira, âncoras de severidade, verificador) e 8 referências por domínio copiadas sem alteração em `skills/checagem-de-seguranca/referencias/cloudflare-security-audit/`, com a licença ao lado, commit `c1c8a8c` | Cloudflare | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | MIT |
| Frontend com direção visual | `frontend-design` (plugin oficial) | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Criar e medir skills | `skill-creator` (plugin oficial) | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Manter o CLAUDE.md enxuto e atual | `claude-md-management` (plugin oficial) | Anthropic | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Apache-2.0 |
| Padrão de engenharia (prompts de projeto novo, setup de projeto existente, refatoração, revisão multiagente) | `vibe-coding-toolkit` | Matheus Gomes (soumatheusgomes) | [soumatheusgomes/vibe-coding-toolkit](https://github.com/soumatheusgomes/vibe-coding-toolkit) | MIT |
| Economia de cota: saída de comandos | `rtk` (Rust Token Killer) | rtk-ai | [rtk-ai/rtk](https://github.com/rtk-ai/rtk) | Apache-2.0 |
| Execução enxuta: as regras que só ele tinha viraram a nossa skill [`execucao-enxuta`](skills/execucao-enxuta/SKILL.md) (adaptadas, com a nota de copyright; o plugin não é instalado, ver [`docs/03-economia-de-cota.md`](docs/03-economia-de-cota.md)) | `ponytail` | Dietrich Gebert | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | MIT |
| Diagnóstico de código emaranhado (só os passos de listar e redesenhar, como entrada de um plano aprovado) | `untangle-codebase` | Maze (caldoai) | [caldoai/skills](https://github.com/caldoai/skills) | MIT |
| Auditoria de sessão: inspirou o passo 2 da nossa [`checkpoint-de-raciocinio`](skills/checkpoint-de-raciocinio/SKILL.md) (só a ideia, com as nossas palavras) | `session-skill-audit` | aiwithremy | [aiwithremy/session-skill-audit](https://github.com/aiwithremy/session-skill-audit) | sem arquivo de licença em 25/11/2026: não instalamos nem copiamos |
| Frontend: crítica, auditoria e polimento de interface | `impeccable` | Paul Bakaus | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 |
| Frontend: estilos, paletas, fontes e regras de UX | `ui-ux-pro-max` | nextlevelbuilder | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT |
| Frontend: React e Next.js com desempenho | `vercel-react-best-practices` | Vercel | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | MIT (declarada no frontmatter da skill) |
| Frontend: revisão pelas Web Interface Guidelines | `web-design-guidelines` | Vercel | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | conferir no repositório (sem arquivo LICENSE na raiz em 25/11/2026) |
| Animação na web | `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`, `gsap-react`, `gsap-performance`, `gsap-frameworks` | GreenSock | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) | MIT (a biblioteca GSAP tem licença própria, gratuita inclusive para uso comercial) |
| 3D na web | `threejs-fundamentals`, `-geometry`, `-materials`, `-lighting`, `-textures`, `-animation`, `-loaders`, `-shaders`, `-postprocessing`, `-interaction` | CloudAI-X | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) | MIT |
| Afiar um plano antes do código (entrevista implacável) | `grill-me` | Matt Pocock | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT |
| Revisão: triagem de achados de outro revisor (aceito, recusado ou adiado, com motivo conferível) virou um passo da nossa [`route`](skills/route/SKILL.md) (só a regra, com as nossas palavras) | `100x-judge` (do `100x-engineer-skill`) | DeadInternetStudios | [DeadInternetStudios/100x-engineer-skill](https://github.com/DeadInternetStudios/100x-engineer-skill) (commit `ebe7c04`) | MIT |
| Conferência do cabeçalho das skills em YAML estrito: inspirou o nosso [`conferir-skills.mjs`](ferramentas/conferir-skills.mjs) (código nosso) | `tests/check.mjs` do `inkworks-skill` | Moh4696 | [Moh4696/inkworks-skill](https://github.com/Moh4696/inkworks-skill) | MIT |
| Depurar: comando que fica vermelho antes de qualquer hipótese, repro mínimo e hipóteses ranqueadas viraram a nossa [`diagnostico-de-bug`](skills/diagnostico-de-bug/SKILL.md) (princípio e critérios reescritos com as nossas palavras; nada copiado) | `diagnosing-bugs` | Matt Pocock | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT (conferida no repositório original em 12/12/2026) |
| Pré-varredura sem IA de repositório de terceiro antes de adotar (usada pela linha de comando, versão fixada; plugin, MCP e GitHub Action ficam de fora) | `safe-anything` | erkamyaman | [erkamyaman/safe-anything](https://github.com/erkamyaman/safe-anything) | MIT |
| Duas regras de resposta enxuta (sem texto entre chamadas de rotina; retorno curto do subagente de busca), com as nossas palavras; o plugin não é instalado | `caveman` | Julius Brussee | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | Apache-2.0 |
| Reprodução 3 de 3 contra controle e usuários simulados impacientes (só a ideia) | `breken` | breken | [breken.ai](https://breken.ai) | serviço fechado: nada copiado |
| Conferência de página animada por rolagem: ideia do `scrollshot.mjs`, reescrita do zero no nosso [`conferir-390.mjs`](ferramentas/conferir-390.mjs) | `ai-studio-skill` | scrolltide | [scrolltide/ai-studio-skill](https://github.com/scrolltide/ai-studio-skill) | MIT (a parte da skill; a pasta `library/` tem outra licença) |
| Conferência dos arquivos de regra (caminho, link e `@include` que não existe): ideia do `ratchet lint` W103 e W105, reescrita do zero no nosso [`conferir-ponteiros.mjs`](ferramentas/conferir-ponteiros.mjs). O binário não é instalado nem copiado. Licença conferida em 05/12/2026 | `ratchet` | itsthecsguy | [itsthecsguy/ratchet](https://github.com/itsthecsguy/ratchet) | MIT |
| Conferência de tela: as ideias das regras `SLOP-MOB-002` (altura em `100vh`) e `SLOP-VIT-001` (imagem sem medida) da v3 e das checagens A-08, E-07 e E-09 da v4 (fonte de campo abaixo de 16 px, recurso que não carregou, erro de JavaScript na carga) viraram cinco avisos do nosso [`conferir-390.mjs`](ferramentas/conferir-390.mjs), com código nosso. Licença conferida em 05/12/2026 | `unprompted` | mocasus | [mocasus/unprompted](https://github.com/mocasus/unprompted) | MIT |
| Conferência de tela: a ideia de medir o deslocamento de layout (CLS) virou um aviso do nosso [`conferir-390.mjs`](ferramentas/conferir-390.mjs), com código nosso; a skill não é instalada nem copiada. Licença conferida em 22/12/2026 | `fix-layout-shift` | Emil Kowalski (emilkowalski) | [emilkowalski/skills](https://github.com/emilkowalski/skills) | MIT |
| Conferência de tela: a ideia da regra `low-contrast` virou o aviso de contraste baixo do nosso [`conferir-390.mjs`](ferramentas/conferir-390.mjs), medido com o fundo que o navegador pintou, com código nosso. Licença conferida em 26/12/2026 | `impeccable` | Paul Bakaus | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 |
| Ícones de interface: desenhar casando o traço do conjunto e verificar SVG (cor fixa, `id` repetível, tamanho de uso). Instalada do original, versão 0.2.0 (commit `da41f91`); nada copiado para cá. Licença conferida em 18/12/2026 | `icon-design` | Jaksenc | [Jaksenc/icon-design](https://github.com/Jaksenc/icon-design) | MIT |
| Banco de dados: a regra de teto de espera de trava em migration (acordo 14 do [padrão de engenharia](docs/05-padrao-de-engenharia.md)): só a ideia, com as nossas palavras. Licença conferida em 18/12/2026 | `engineering-database-optimizer` do `agency-agents` | msitarzewski | [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) | MIT |
| Reescrita medida: congelar as checagens antes, contagem de testes que não encolhe e medir o ganho (só o princípio, na linha de `untangle-codebase` do [padrão de engenharia](docs/05-padrao-de-engenharia.md)); a ferramenta não é instalada. Licença conferida em 18/12/2026 | `nanolize` | NVlabs | [NVlabs/nanolize](https://github.com/NVlabs/nanolize) | Apache-2.0 |
| Achar sem IA código sem uso e duplicado, em modo só leitura numa cópia (o scan, versão fixada; os modos que cortam sozinhos ficam de fora). Licença conferida em 18/12/2026 | `shrink-anything` | EL4CTEO | [EL4CTEO/shrink-anything](https://github.com/EL4CTEO/shrink-anything) | MIT |
| Teste de regra crítica provado com defeito planejado, retomada que roda de novo a última verificação e prompt medido nos mesmos casos (acordos 8, 15 e 16 do padrão de engenharia e o passo 3 da [`route`](skills/route/SKILL.md)); a ferramenta [`defeito-de-proposito.mjs`](ferramentas/defeito-de-proposito.mjs) é código nosso. Livro; licença conferida em 18/12/2026 | `prompt-and-agent-engineering` | O2eg | [O2eg/prompt-and-agent-engineering](https://github.com/O2eg/prompt-and-agent-engineering) | Apache-2.0 |
| Achar e instalar skills | `find-skills` e a CLI `npx skills` | Vercel | [vercel-labs/skills](https://github.com/vercel-labs/skills) | MIT |

**Passagem de sessão (handoff).** Usamos uma skill de compactação de contexto (`compactador-de-contexto`) cuja origem
não conseguimos confirmar: por isso ela não entra aqui. O equivalente aberto é o próprio `/compact` do Claude Code com
uma instrução de foco, ou o resumo de passagem descrito em [`docs/03-economia-de-cota.md`](docs/03-economia-de-cota.md).

## Ferramentas abertas

| Ferramenta | Licença | Uso aqui |
|---|---|---|
| [Claude Code](https://github.com/anthropics/claude-code) | termos da Anthropic | o agente onde tudo roda |
| [Codex CLI](https://github.com/openai/codex) | Apache-2.0 | executor da skill `route` |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli) | Apache-2.0 | segundo executor da skill `route` (sem cota do Codex ou a pedido) |
| [GitHub CLI](https://github.com/cli/cli) | MIT | publicar repositório, conferir alertas de segurança |
| [ripgrep](https://github.com/BurntSushi/ripgrep) | MIT / Unlicense | busca dos riscos 13 a 17 |
| [Node.js](https://nodejs.org) | MIT | testes e ferramentas deste repositório |

## Base da checagem de segurança

Os riscos 01 a 12 da skill [`checagem-de-seguranca`](skills/checagem-de-seguranca/SKILL.md) partem do guia "Vibe coding
com segurança" (KipperDev, set/2026). O texto da skill, as perguntas por stack, os riscos 13 a 17 e o varredor são
nossos. Os riscos 18 a 20, a porteira do achado, as âncoras de severidade, o verificador que tenta derrubar e as
referências por domínio vêm da `security-audit-skill` da Cloudflare (MIT), reescritos na nossa forma; as referências
entram sem alteração.

## O que é nosso (criado por nós)

| Peça | O que é |
|---|---|
| [`skills/route`](skills/route/SKILL.md) | o Claude planeja e revisa, o Codex executa |
| [`skills/checagem-de-seguranca`](skills/checagem-de-seguranca/SKILL.md) | 20 riscos + infra, com varredor sem IA e verificador que tenta derrubar cada achado |
| [`skills/execucao-enxuta`](skills/execucao-enxuta/SKILL.md) | código mínimo só na fase de execução, sem cortar escopo (adaptada do ponytail, MIT) |
| [`skills/checkpoint-de-raciocinio`](skills/checkpoint-de-raciocinio/SKILL.md) | transforma um "sempre/nunca" em regra permanente no lugar certo |
| [`ferramentas/trava.sh`](ferramentas/trava.sh) | um trabalho pesado por vez no PC, entre todas as sessões |
| [`ferramentas/conferir-390.mjs`](ferramentas/conferir-390.mjs) | conferência de tela sem IA e sem dependência: 390 e 1440 px, claro e escuro, e a rolagem inteira |
| [`ferramentas/conferir-ponteiros.mjs`](ferramentas/conferir-ponteiros.mjs) | acha arquivo de regra que aponta para algo que não existe (ideia do `ratchet lint`, código nosso) |
| [`docs/`](docs/) | o fluxo de ponta a ponta, o guia das habilidades, o padrão de engenharia, os erros que já cometemos |
| [spalla-senior-agente-economia-token](https://github.com/viniciuscamp0s/spalla-senior-agente-economia-token) | diagnóstico e correção de desperdício de cota (repositório próprio, MIT) |
| [webster-maestro-de-agentes](https://github.com/viniciuscamp0s/webster-maestro-de-agentes) | o Maestro: um agente só que divide, escolhe modelo, abre e acompanha as sessões (repositório próprio) |

Tudo o que é nosso: MIT, por Vinicius Campos ([@viniciuscamp0s_](https://www.instagram.com/viniciuscamp0s_/) no
Instagram). O padrão de engenharia ([`docs/05-padrao-de-engenharia.md`](docs/05-padrao-de-engenharia.md)) adota e
adapta acordos do vibe-coding-toolkit, com crédito ao autor.

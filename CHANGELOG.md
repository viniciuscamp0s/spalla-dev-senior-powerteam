# Changelog

## 1.1.0 (28/11/2026)

- `checagem-de-seguranca` passa de 17 para 20 riscos: **18** aprovação que não amarra a ação (hash dos argumentos
  normalizados, validade e uso único), **19** agente com poder demais ou memória envenenada, **20** cadeia de
  fornecimento e CI (`pull_request_target`, ação de terceiro sem SHA, `COPY . .` sem `.dockerignore`).
- Passo 3: **porteira do achado** (sem quem ataca, fronteira cruzada e alguém atingido, é melhoria, não falha),
  confirmado / precisa conferir / derrubado, e **severidade só no confirmado**, com âncoras de crítica a baixa.
- Varredura ampla: **verificador que tenta derrubar** cada achado confirmado (subagente novo, sem ver o raciocínio do
  primeiro), com prompt pronto em `referencias/prompt-varredura.md`.
- 8 referências por domínio da `security-audit-skill` da Cloudflare (MIT, commit `c1c8a8c`), copiadas sem alteração
  em `referencias/cloudflare-security-audit/`, com índice de quando ler cada uma. Crédito no `CREDITOS.md`.
- Varredor: sinais dos riscos 18 a 20 e passa a ler `.ps1` e `Dockerfile`/`Containerfile` sem extensão.

## 1.0.0 (25/11/2026)

- Primeira versão pública.
- Nossas skills: `route`, `execucao-enxuta` (adaptada do ponytail, só na fase de execução), `checagem-de-seguranca`
  (17 riscos + infra, com varredor), `checkpoint-de-raciocinio` (com o passo de achar o mecanismo antes de gravar).
- Analisados e decididos: ponytail (regras exclusivas viraram skill; plugin não), untangle-codebase (entra como
  diagnóstico), session-skill-audit (inspirou um passo; sem licença, não copiado), craft-anything (fica de fora).
- Ferramenta: `trava.sh` (um trabalho pesado por vez no computador) com testes.
- Documentos: fluxo de ponta a ponta, guia das habilidades por função, economia de cota (com o veredito sobre o
  ponytail), orquestrar sessões, padrão de engenharia com as 10 regras de observabilidade, erros que já cometemos.
- Créditos com autor, link e licença de cada skill e plugin de terceiros, conferidos nos repositórios originais.

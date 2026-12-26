# Padrão de engenharia

O que vale para todo sistema que construímos com IA. Base: o
[vibe-coding-toolkit](https://github.com/soumatheusgomes/vibe-coding-toolkit) de Matheus Gomes (MIT), adotado com as
divergências da seção 3 e com as 10 regras de observabilidade da seção 4, que acrescentamos.

## 1. Como usar o toolkit

| Momento | O que rodar no toolkit | Condição |
|---|---|---|
| Sistema novo | `docs/prompts/11-next-project-bootstrap.md` | Com as regras de observabilidade desde o primeiro commit |
| Melhorar sistema existente | `docs/prompts/12-existing-project-setup.md` | Um sistema por sessão, plano aprovado antes de executar |
| Arquivo grande demais | `docs/prompts/09-file-size-refactor.md` | Só no arquivo que a tarefa já está mexendo |
| Código emaranhado | skill `untangle-codebase` ([caldoai/skills](https://github.com/caldoai/skills)), só os passos de listar e redesenhar | O resultado vira plano aprovado, uma área por vez; nunca "consertar tudo até o fim" num sistema com usuário (acordo 5). Toda reescrita que sai do plano congela antes (roda a suíte no original e grava quantas checagens passam), não deixa a contagem encolher (menos testes rodando = não conferido, nunca verde) e mede o ganho (tamanho do código sem testes, antes e depois; reescrita que não reduz não entra). *(Princípio do [nanolize](https://github.com/NVlabs/nanolize), Apache-2.0.)* A lista de código sem uso e de duplicados sai antes, sem IA, do [shrink-anything](https://github.com/EL4CTEO/shrink-anything) (MIT) em modo só leitura, numa cópia da pasta; biblioteca carregada por `<script>`, cópia gerada e alias exportado o modelo confere antes de pôr no plano |
| Implementar um plano aprovado | skill [`execucao-enxuta`](../skills/execucao-enxuta/SKILL.md) | Só na execução, nunca no planejamento nem na revisão |
| Revisão de código | `docs/prompts/03-multi-agent-code-review.md` ou o plugin `code-review` | Ciclos proporcionais ao risco |
| Pedido vago | `docs/prompts/04-brainstorm-to-plan.md` ou `superpowers:brainstorming` | Antes de qualquer código |

**Use uma cópia fixada num commit, nunca o link do `main`:** o repositório muda todo dia e vários comandos usam
`@latest`. Ferramenta aberta entra com versão fixada.

## 2. Acordos (valem em todo sistema)

1. **Menor mudança completa.** Reutilizar o que existe; nada de abstração, opção ou dependência que ninguém pediu.
2. **Arquivo presente ≠ configurado ≠ testado.** "Pronto" diz qual dos três foi provado, com o comando que provou.
3. **Correção de bug vem com reprodução e teste de regressão** quando viável. Defeito só se afirma depois de
   reproduzir 3 de 3 vezes contra um controle que não falha, mudando **uma condição de cada vez** (nova tentativa,
   resposta perdida, relógio que pula, publicação no meio de um job, a mesma pessoa em duas abas). *(Princípio do
   [breken](https://breken.ai), serviço fechado: só a ideia.)*
4. **Validar fronteira em runtime** (Zod ou equivalente) em formulário, rota, webhook e resposta de API externa. Tipo
   TypeScript não é validação.
5. **Teto de 350 linhas por arquivo de código novo.** Legado não se refatora em massa: arquivo que a tarefa já mexe e
   passa do teto ganha divisão por responsabilidade quando for barato.
6. **Segredo nunca em log**, nem em mensagem montada à mão (a redação de campos do logger não limpa texto livre).
7. **Delegação com contrato:** cada subagente recebe objetivo, arquivos permitidos, aceite e checks; um escritor por
   arquivo; revisor só lê; o coordenador confere o diff antes de aceitar.
8. **Retomada confere o real** (git, arquivos, processos), nunca confia só no resumo da sessão anterior. Antes de
   escrever código novo, roda de novo a última verificação que tinha passado: se ela falha, o problema é da passagem ou
   do ambiente, não da mudança que vem. *(Livro [prompt-and-agent-engineering](https://github.com/O2eg/prompt-and-agent-engineering), Apache-2.0.)*
9. **Documento responsável muda junto** com comportamento, comando, schema ou fronteira, no mesmo commit.
10. **Todo domínio nasce com ícone de app:** apple-touch-icon de 180 px, manifest com nome e ícones (192 e 512),
    favicon e theme-color, para o atalho "Adicionar à Tela de Início" sair com a marca. O ícone é a logo oficial,
    colada por código; sistema com vários hosts tem teste que falha se um host ficar sem ícone.
11. **Senha mínima de 8 caracteres**, e nunca mais que isso como exigência: regra visível, botão de mostrar senha e
    entrada direta depois de criar. Exigência alta vira barreira e gente travada no primeiro acesso.
12. **Sistema com chance de abrir ao público tem o botão "ver como o cliente":** o administrador entra na visão de um
    cliente e enxerga exatamente o que ele enxerga, sem a senha dele, com a troca registrada e uma faixa visível.
13. **Toda tela nova nasce aberta a todo usuário da conta; a exceção é o dinheiro.** Restringir uma tela pede motivo
    escrito. Quando o dado sensível aparece dentro de uma tela de trabalho, restringe-se o bloco, não a tela inteira,
    e as ações e as regras do banco daquela tela abrem junto.
14. **Migration com teto de espera de trava.** Todo `ALTER TABLE` (inclusive `ADD COLUMN`, que pega um instante de trava
    exclusiva) em tabela com tráfego começa com `SET LOCAL lock_timeout = '3s'` na própria transação: sem o teto, ele fica
    na fila atrás de uma transação longa e trava toda consulta que chega depois, e o sistema parece fora do ar. Se estourar,
    a migration falha limpa e se roda de novo. Índice em tabela grande sai com `CREATE INDEX CONCURRENTLY`, fora de
    transação, só onde o executor de migration permite (alguns rodam cada arquivo numa transação); falhou, apaga o índice
    `INVALID` antes de repetir. *(Ideia do `engineering-database-optimizer` do
    [agency-agents](https://github.com/msitarzewski/agency-agents), MIT, reescrita.)*
15. **Teste de regra crítica se prova com defeito de propósito.** Dinheiro, permissão, envio a cliente e trava só contam
    como testados quando o teste falha com a regra quebrada: [`ferramentas/defeito-de-proposito.mjs`](../ferramentas/defeito-de-proposito.mjs)
    planta defeitos nas linhas mudadas e lista os que nenhum teste acusou (sem IA; passo 3 da [`route`](../skills/route/SKILL.md)).
    Prova real: uma suíte verde das regras de um agendador deixou passar 8 de 30 defeitos. *(Livro prompt-and-agent-engineering.)*
16. **Mudança de prompt de atendente se mede nos mesmos casos, antes e depois, contando à parte o que consertou e o que
    quebrou.** A média esconde a quebra: 15 consertados e 5 quebrados parece só "melhorou 10". Um erro crítico novo
    (preço inventado, promessa de vaga, dado de outra pessoa) barra a mudança mesmo com ganho no total, e todo caso real
    corrigido entra na lista de casos. O ensaio segue o teto de gasto do sistema. *(Mesmo livro.)*

## 3. Onde divergimos do toolkit (e por quê)

| O toolkit diz | Nós fazemos | Motivo |
|---|---|---|
| Drizzle + PostgreSQL | Mantemos o banco e o ORM que o sistema já usa; sistema novo decide no plano | O próprio toolkit proíbe migrar ORM como efeito do setup |
| ESLint com regras locais | Biome no pre-commit | Mesma função, mais rápido; o toolkit cobre Biome |
| Sem hook de pre-commit/pre-push | Trava de segredo + typecheck + lint no pre-commit, testes no pre-push | Segredo vazado é prioridade máxima; hook é trava técnica, não preferência |
| 3 a 8 ciclos de revisão após cada implementação | Proporcional ao risco, com o custo estimado: 1 em mudança comum, 3+ em dinheiro, auth, banco e dado pessoal | Orçamento de tokens |
| Plugins de "escreva menos" ([Caveman](https://github.com/JuliusBrussee/caveman), Ponytail) injetados em toda sessão | Não instalar os plugins. O que só o Ponytail tinha virou a skill `execucao-enxuta`, carregada só na execução (ver [`03-economia-de-cota.md`](03-economia-de-cota.md)). Do Caveman entraram só duas regras, nas nossas palavras: nenhum texto entre chamadas de ferramenta de rotina, e o formato curto de retorno do subagente de busca. A voz em fragmentos fica de fora: atrapalha o relatório final e mediu de 0% a 8,5% de economia em testes independentes (issues #733, #1323 e #1519 do repositório) | Gancho em toda sessão custa tokens também no planejamento e na revisão, onde "faça o mínimo" corta escopo; plugin de terceiro sem ganho medido sobre regra que já temos não entra |
| Nove documentos de projeto | Preservar o documento canônico que o projeto já tem; sistema novo usa os nove | Nunca criar fonte concorrente |
| `AGENTS.md` compartilhado + `CLAUDE.md` ponte | Adotado em sistema novo; nos existentes, quando o Codex passar a executar ali com frequência | O Codex lê `AGENTS.md`, não `CLAUDE.md` |

## 4. Observabilidade de produção: as 10 regras preventivas

Valem com ferramentas abertas: nenhuma plataforma paga de monitoramento é pré-requisito.

| # | Regra | Como cumprir | Mínimo aceitável |
|---|---|---|---|
| 1 | Toda requisição tem **request ID único** | Gerar no middleware (`crypto.randomUUID()`), devolver no header `x-request-id` e levar em todo log da requisição | Header + campo `requestId` no log de erro |
| 2 | Todo erro tem **stack trace e contexto** | Logger grava `err.stack`, escopo, `requestId` e IDs do objeto (nunca dado pessoal ou segredo) | Stack guardado, não só impresso |
| 3 | Todo log é **JSON estruturado** | Pino (com redação de segredo) ou o logger atual emitindo JSON | Uma linha JSON por evento, com `level`, `scope`, `requestId`, `msg` |
| 4 | Todo serviço tem **health check detalhado** | `/api/health` (vivo) + `/api/health/deep` (banco, filas, integrações, cada um com status e tempo) + `HEALTHCHECK` no Dockerfile | Deep devolve 503 quando uma dependência crítica cai |
| 5 | Todo acesso ao banco tem **log de query com tempo** | Opção de log do query builder ou wrapper no cliente; registrar só acima de um limiar (ex.: 300 ms) | Query lenta vira log com duração e nome da operação, nunca o valor dos parâmetros |
| 6 | Todo cache tem **contagem de hit/miss** | Contador no módulo de cache, exposto no deep health | Só onde já existe cache |
| 7 | Todo serviço tem **métricas de tempo, memória e CPU** | Duração por rota no log; `process.memoryUsage()` e `process.cpuUsage()` no deep health; `docker stats` no servidor | Memória e duração visíveis sem entrar no servidor |
| 8 | Todo fluxo crítico tem **teste de regressão** | Testes no pre-push; dinheiro, autenticação e mensagem a cliente sempre cobertos | Bug corrigido ganha o teste que teria pego ele |
| 9 | Todo sistema tem **alerta configurável de anomalia** | Canal de alertas com limite e silêncio em configuração | Nunca alerta por erro isolado |
| 10 | Todo deploy tem **monitoramento com rollback automático** | O script de deploy confere o deep health depois de subir e, se falhar após N tentativas, volta sozinho para a imagem anterior e avisa | Rollback sem humano; o manual fica como plano B |

**Proporção:** sistema de uma tela ou script interno cumpre 2, 3, 8 e 9; o resto entra quando houver usuário externo,
banco ou deploy próprio.

**Ordem de ataque num sistema que já existe (maior ganho por menor custo):** 10 (o script já guarda a imagem anterior,
falta executar a volta) → 1, 2 e 3 juntas no logger central (um arquivo muda, todo ponto que já chama o logger herda)
→ 9 → 5 e 7 no deep health → 6 só quando um cache for tocado.

## 5. Antes de dizer "pronto" em qualquer sistema

- Typecheck limpo, lint limpo, testes do que foi tocado verdes, build ok.
- **Tela conferida por comando:** `node ferramentas/conferir-390.mjs <url>` (com
  `--login <urlDoLogin> --email <email> --senha-env <VARIAVEL>` quando a tela pede entrada; a senha nunca vai por
  argumento) abre a tela no navegador sem janela (Chrome ou Edge; outro caminho com `--navegador`) a 390 e 1440 px,
  em claro e escuro, salva os 4 prints numa pasta e acusa, sem IA, rolagem horizontal, texto cortado, alvo de toque
  menor que 44 px (só no celular) e número partido (moeda separada do valor). Sai com código 1 se achar algo: corrija
  e rode de novo até zerar. Página animada por rolagem (landing com Lenis, GSAP ou cenas presas) leva `--rolagem`:
  11 paradas de 0 a 100% com print de cada uma, acusando cena travada, rolagem horizontal que só aparece no meio e
  fonte que falhou. Dois avisos aparecem no relatório sem reprovar: altura em `100vh` no celular (use `100dvh` ou
  `100svh`) e imagem sem `width`/`height` nem proporção reservada (a página pula ao carregar). Também avisa texto com contraste abaixo do WCAG AA, medido no fundo que o navegador pintou. Custo zero, cerca de 15 s por tela. Substitui a conferência de largura feita no olho.
- Mudança de comportamento visível percorrida **como quem usa, e não como quem construiu**: a pessoa com pressa que
  clica duas vezes, a que abre em duas abas, a que volta pelo botão do navegador, a que perde a conexão no meio
  (usuários simulados com intenção e pouca paciência, princípio do breken).
- Nenhuma das 10 regras piorou (log novo é JSON, erro novo leva stack, rota nova passa pelo request ID).
- Deploy só pelo script do sistema, conferido no deep health depois de subir.
- Fase da [`checagem-de-seguranca`](../skills/checagem-de-seguranca/SKILL.md).

## 6. Antes de instalar ou rodar ferramenta de terceiro

Vale para repositório, skill, plugin, MCP ou pacote novo, antes de qualquer decisão de adotar.

1. **Executar código de terceiro (teste, build, script) só isolado:** pasta de rascunho e ambiente vazio, sem herdar
   segredo nem a pasta pessoal:
   `env -i PATH="<pasta do node>:/usr/bin" HOME="<rascunho>" USERPROFILE="<rascunho>" TEMP="<rascunho>" TMP="<rascunho>" <comando>`.
   Numa medição nossa no Windows, o ambiente caiu de 103 para 8 variáveis e o código deixou de achar as credenciais do
   agente e o login do `gh`. **Limite:** isso não é isolamento do sistema operacional; caminho absoluto ainda alcança
   seus arquivos. Código que não foi lido inteiro não roda na sua máquina. Quando o teste pede rede fechada ou o código
   é grande demais para ler, rode em container descartável
   (`docker run --rm --network none --read-only --memory 1g --pids-limit 256 -v <cópia>:/w:ro`, escrita só num
   `--tmpfs`). Princípio do requisito de execução da
   [security-audit-skill](https://github.com/cloudflare/security-audit-skill) da Cloudflare (MIT).
2. **Pré-varredura sem IA, antes da leitura à mão e no ambiente vazio do item 1:**
   `npx -y safe-anything@1.2.1 <cópia> --offline --severity high --fail-on never`
   ([safe-anything](https://github.com/erkamyaman/safe-anything), MIT, Rust; conferimos o binário do pacote npm contra
   o `SHA256SUMS` da release; sem telemetria; `--offline` não usa rede). Em cerca de 3 s aponta `curl | sh` em hook e
   skill, Unicode invisível e texto de injeção em instrução de agente, MCP sem versão fixa ou com token em texto puro,
   `bypassPermissions` e segredo escrito. A 1.2.1 também lê `.env` e JSON de credencial esquecidos na pasta.
3. **Achado é pista para a leitura, nunca veredito.** Rodada nas nossas próprias skills e ferramentas, deu 60 achados;
   os 13 graves, conferidos um a um, eram todos falsos (fixture de teste, leitura de arquivo de ambiente, texto de
   exemplo, identificador já validado). Por isso ela não entra como portão das nossas implementações nem no
   pre-commit.
4. **Depois, o checklist:** licença, manutenção, rede, chaves, execução de código, hooks, permissões, telemetria e
   versão fixada. Sem licença, entra só o princípio, reescrito, com crédito de inspiração.


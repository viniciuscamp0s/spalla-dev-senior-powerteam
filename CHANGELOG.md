# Changelog

## 1.9.0 (26/12/2026)

- [`conferir-390`](ferramentas/conferir-390.mjs): novo aviso **contraste baixo**. Todo texto abaixo do WCAG AA (4,5:1; 3:1 em
  texto grande, a partir de 24 px, ou 18,66 px em negrito) sai no relatório com a razão medida, as duas cores, um trecho e
  quantos textos têm o mesmo par. Vale em todas as larguras e temas e não reprova a página. Texto à espera da animação de
  entrada (opacidade 0) conta como visível.
- **Erro corrigido → regra:** um detector estático de contraste acusava "branco sobre branco" em 18 textos de cada página
  conferida, todos alarme falso. Aqui o fundo é o que o navegador pintou, e quando não dá para saber o que está atrás do texto
  (imagem, gradiente, camada por cima, pseudo-elemento, transparência) não há aviso: alarme falso ensina a ignorar o relatório.
- Ideia da regra `low-contrast` do [impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0), com código nosso.

## 1.8.0 (22/12/2026)

- [`conferir-390`](ferramentas/conferir-390.mjs): novo aviso **deslocamento de layout** (CLS), medido no navegador real em
  todas as larguras e temas. Passou de 0,1, o relatório diz o valor e o elemento que mais se moveu; não reprova a
  página. Deslocamento causado por ação de quem usa não conta, e o que acontece antes da primeira pintura também não.
  Ideia da skill `fix-layout-shift` de emilkowalski/skills (MIT), com código nosso.

## 1.7.0 (18/12/2026)

- [`route`](skills/route/SKILL.md) 2.1: **o Gemini CLI vira segundo executor** (`/route gemini "<tarefa>"`, ou sozinho
  quando o Codex está sem cota ou duas frentes de código rodam juntas), sempre em `--approval-mode auto_edit` (nunca
  `--yolo`: sem comando de terminal) e só com chave de API ou licença empresarial. Novo 2.1-A: "workspace routing
  discovery timed out" é rede, não cota. O plano passa a trazer, por regra crítica, o defeito que o teste tem de pegar.
- Nova ferramenta [`defeito-de-proposito.mjs`](ferramentas/defeito-de-proposito.mjs) e passo 3 da `route`: **teste verde
  não prova nada sozinho**, então ela planta defeitos nas linhas mudadas (`>` por `>=`, `&&` por `||`, `return true` por
  `false`), roda a suíte a cada um e lista os que ninguém acusou. Sem IA; a suíte precisa começar verde e o arquivo
  volta byte a byte (`--copiar` para pasta que algo sincroniza sozinha). Uma suíte verde de regras de agendador deixou
  passar 8 de 30 defeitos.
- [`conferir-390`](ferramentas/conferir-390.mjs): três avisos novos que não reprovam, **campo com fonte abaixo de
  16 px no celular** (o iPhone dá zoom ao tocar), **recurso que não carregou** e **erro de JavaScript na carga**.
- [Padrão de engenharia](docs/05-padrao-de-engenharia.md): acordo 14 (**migration com `lock_timeout`** de 3 s e índice
  com `CONCURRENTLY`), 15 (teste de regra crítica provado com defeito de propósito), 16 (mudança de prompt de
  atendente medida nos mesmos casos, contando à parte o que consertou e o que quebrou); acordo 8 (retomada roda de novo
  a última verificação antes de código novo); linha do código emaranhado com as 3 regras de reescrita medida e o scan
  sem IA de código sem uso.
- [`analise-de-inovacao`](skills/analise-de-inovacao/SKILL.md): o detector compara o hash do commit, nunca a frase
  inteira (dava 404 e reabria item sem mudança).
- Guia: `icon-design` (de terceiro, não copiada). Créditos novos em [`CREDITOS.md`](CREDITOS.md).

## 1.6.0 (12/12/2026)

- Nova skill [`diagnostico-de-bug`](skills/diagnostico-de-bug/SKILL.md), para carregar junto da
  `superpowers:systematic-debugging` em bug difícil, intermitente ou lentidão: **o comando que fica vermelho antes de
  qualquer hipótese** (pega este bug, determinístico, rápido, roda sozinho, já rodado uma vez), repro mínimo cortando
  um elemento por vez, **3 a 5 hipóteses ranqueadas com previsão**, log temporário com prefixo único (limpeza vira
  `grep`), teste de regressão só no ponto certo (sem ele, isso é o achado) e a hipótese confirmada na mensagem do
  commit. Princípio da `diagnosing-bugs` de Matt Pocock (MIT), reescrito; crédito em `CREDITOS.md`.
- Nova skill [`analise-de-inovacao`](skills/analise-de-inovacao/SKILL.md): o método de 10 passos para avaliar
  repositório ou ferramenta nova (a pergunta certa, mapa capacidade por capacidade, segurança e licença, veredito com
  motivo escrito) e as regras do **detector diário sem IA** (lançamento novo, commits no núcleo no máximo 1 vez a cada
  7 dias, salto de estrelas, reanálise vencida, teto por lote, texto de terceiro como dado).
- Não entrou: o script do detector (`radar-inovacao.mjs`), porque ele depende da fila e do agendador internos da nossa
  máquina; as regras que ele aplica estão inteiras na skill, para quem quiser escrever o seu.

## 1.5.0 (05/12/2026)

- Nova ferramenta [`conferir-ponteiros.mjs`](ferramentas/conferir-ponteiros.mjs), com testes: acha **arquivo de regra
  que aponta para algo que não existe** (caminho entre crases, link e `@include` em `CLAUDE.md`, `AGENTS.md`,
  `MAESTRO/*.md` e `SKILL.md`), sem IA e sem dependência. Ignora molde, bloco de código, linha condicional ou que
  manda criar, e estado gerado na execução; vê caminho com espaço em pasta etiquetada (`[APP] Meu Projeto/...`); no
  pre-commit entra como aviso. Ideia do `ratchet lint` (itsthecsguy/ratchet, MIT), reescrita do zero.
- [`conferir-390.mjs`](ferramentas/conferir-390.mjs): dois **avisos** novos, que aparecem no relatório e não reprovam
  a página: altura em `100vh` no celular (a barra do navegador come o fim da tela; use `100dvh` ou `100svh`) e imagem
  sem medida reservada (a página pula ao carregar; imagem com altura fixa pelo CSS não é acusada). Ideia das regras
  `SLOP-MOB-002` e `SLOP-VIT-001` do `unprompted` (mocasus/unprompted, MIT), reescritas.
- [`conferir-skills.mjs`](ferramentas/conferir-skills.mjs): sem argumento, confere **todo `SKILL.md` do git**, inclusive
  os de pastas de projeto. Erro corrigido: olhava só a pasta principal e deixou 4 skills com o cabeçalho quebrado.

## 1.4.0 (04/12/2026)

- [`trava.sh`](ferramentas/trava.sh) refeita, com as decisões em [`trava-regras.mjs`](ferramentas/trava-regras.mjs) e
  testes: **fila por ordem de chegada com prioridade**, **segunda vaga quando a memória comporta** (pico medido por
  comando, margem de 1,5 GB, proteção contra quem espera demais), hora de chegada guardada por 75 min para quem esgota a
  espera, registro de cada pedido e relatório de espera (`trava-regras.mjs relatorio`).
- Para quem já usava: mesmo comando de antes e uma vaga só por padrão; a segunda se libera com `~/.travas/vagas`.
- Erros corrigidos: reserva que segurava a vez e depois jogava para o fim da fila; quem terminava soltava a vaga de
  outro; troca do script com sessões rodando; no Git Bash, pasta com colchete no nome fazia o Node não achar as regras
  e a trava caía calada no modo mínimo.

## 1.3.0 (03/12/2026)

- Nova ferramenta [`ferramentas/conferir-390.mjs`](ferramentas/conferir-390.mjs), com teste: abre a tela a 390 e
  1440 px, em claro e escuro, e acusa sem IA rolagem horizontal, texto cortado, alvo de toque abaixo de 44 px e número
  partido; `--rolagem` confere a página animada de 0 a 100%. Erro corrigido: `--rolagem 4` recusava o número (barra
  invertida perdida na expressão).
- Padrão de engenharia, seção 6 nova: **antes de instalar ou rodar ferramenta de terceiro** (ambiente vazio ou
  container descartável; pré-varredura sem IA com `safe-anything` fixado; achado é pista, nunca veredito).
- Acordo 3: defeito só se afirma depois de reproduzir 3 de 3 vezes contra um controle, mudando uma condição por vez.
- "Antes de dizer pronto": tela conferida por comando e percorrida como quem usa.
- Caveman: o plugin continua de fora; entraram só duas regras de resposta enxuta.
- Erros que já cometemos: seção "Ferramentas de terceiros".

## 1.2.0 (01/12/2026)

- `route`, passo 3: **triagem dos achados de outro revisor** (`/code-review`, plugin de segurança, juiz de outro modelo)
  antes da próxima rodada: cada um vira aceito, recusado ou adiado, com motivo conferível (arquivo e linha, teste,
  regra). Bloqueador nunca é adiado; recusou mais da metade, relê o diff antes de aprovar. Ideia do `100x-judge`
  (DeadInternetStudios/100x-engineer-skill, MIT), crédito no `CREDITOS.md`.
- Nova ferramenta `ferramentas/conferir-skills.mjs`: confere o cabeçalho de todo `SKILL.md` em YAML estrito (valor
  sem aspas com `palavra: palavra` ou ` #`, aspas sem fechar, caractere especial no início) e a descrição até 1024
  caracteres. Agente de parser estrito (Codex, Cursor, Gemini, upload no claude.ai) pula a skill quebrada em silêncio.
  Ideia do `tests/check.mjs` do inkworks-skill (Moh4696, MIT). Entrou nos testes (`npm test`).
- Erro corrigido: a descrição da `checkpoint-de-raciocinio` tinha `palavra: palavra` sem aspas e quebrava o YAML
  estrito; agora vai entre aspas duplas.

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

---
name: diagnostico-de-bug
description: Carregar junto com a superpowers:systematic-debugging em bug difícil, falha intermitente ou lentidão, quando o erro não se explica na primeira leitura. Acrescenta o que ela não tem - comando que fica vermelho antes de qualquer hipótese, repro mínimo, 3 a 5 hipóteses ranqueadas, log temporário marcado e limpeza. Não serve para bug óbvio de uma linha.
license: MIT
---

# Diagnóstico de bug: o que a systematic-debugging não cobre

> A ordem das fases continua a da `superpowers:systematic-debugging` (causa antes de conserto, teste que falha antes
> do conserto). Esta skill acrescenta só o que lá falta. Princípio e critérios reescritos, com as nossas palavras, da
> skill `diagnosing-bugs` de Matt Pocock ([mattpocock/skills](https://github.com/mattpocock/skills), MIT).

## 1. Antes de qualquer hipótese: o comando que fica vermelho

Ler código para montar teoria antes desse comando existir é o erro que esta skill impede. A fase 1 só fecha quando
existe **um comando** (teste, `curl`, script, roteiro de navegador), **já rodado pelo menos uma vez** com a saída
mostrada, que:

- **pega este bug**: passa pelo caminho real do defeito e confere o sintoma exato relatado, não "rodou sem erro";
- **é determinístico**: mesmo veredito a cada rodada (hora fixada, semente fixa, rede congelada quando der);
- **é rápido**: segundos, não minutos;
- **roda sem ninguém**: a sessão roda sozinha.

Formas de montar, nesta ordem: teste que falha no ponto que alcança o bug · `curl` contra o servidor local · comando
com entrada fixa comparado a uma saída boa conhecida · navegador sem tela que confere tela, console e rede · repetir
um registro real capturado (requisição, carga, log de webhook ou de automação) isolado · arnês descartável com só a
peça suspeita · laço com mil entradas aleatórias · `git bisect run` entre a versão boa e a ruim · mesma entrada na
versão velha e na nova, com diff.

**Falha intermitente:** a meta não é repro limpo, é **taxa de reprodução alta**. Repetir o gatilho 100 vezes, em
paralelo, com carga e janelas de tempo mais estreitas, até a taxa permitir depurar (50% dá; 1% não).

**Sem como montar o comando:** dizer isso por escrito, com o que foi tentado. Acesso, ambiente e instrumentação
temporária são trabalho da sessão, não pergunta ao dono do projeto; só ação destrutiva em dado real pede o sim dele.

## 2. Repro mínimo

Com o comando vermelho, cortar entrada, chamador, configuração, dado e passo **um de cada vez**, rodando o comando a
cada corte, até que tirar qualquer elemento que sobrou deixe o comando verde. O mínimo encolhe as hipóteses e vira o
teste de regressão.

## 3. De 3 a 5 hipóteses ranqueadas, antes de testar qualquer uma

Uma hipótese só ancora na primeira ideia plausível. Cada uma diz o que prevê: *"se X é a causa, mudar Y faz o bug
sumir / mudar Z piora"*. Hipótese sem previsão sai. A lista ranqueada fica escrita na sessão; não vira pergunta ao dono.

## 4. Instrumentar

Cada sonda testa a previsão de uma hipótese, uma variável por vez. Nada de "logar tudo e procurar".

**Todo log temporário leva um prefixo único**, por exemplo `[DEBUG-a4f2]`: a limpeza vira um `grep`. Log sem marca
sobrevive; log marcado morre.

**Lentidão:** log costuma enganar. Primeiro a medida de base (tempo da rota, plano da consulta, `performance.now()`),
depois a bisseção. Medir antes, consertar depois.

**Segredo:** o comando lê a credencial do ambiente, nunca a escreve; saída mostrada leva só as linhas com o sinal,
sem cabeçalho de autenticação.

## 5. Teste de regressão no ponto certo

O teste nasce antes do conserto só se existe um ponto que reproduz o padrão real do bug como ele acontece na chamada.
Ponto raso demais (um chamador quando o bug pede dois, unitário que não refaz a cadeia) dá falsa confiança. **Sem
ponto certo, isso é o achado**: registrar que a arquitetura impede travar o bug. Se o vermelho foi forçado mexendo em
código ou fixture, conferir por `diff` contra a cópia limpa que a mudança entrou.

## 6. Limpeza antes de dizer pronto

- O comando da fase 1, no cenário original (não o mínimo), não reproduz mais.
- O teste de regressão passa, ou a falta de ponto certo está escrita.
- `grep` do prefixo `[DEBUG-` volta vazio.
- Arnês e protótipo descartáveis apagados.
- **A hipótese que se confirmou vai na mensagem do commit**, para quem depurar depois.

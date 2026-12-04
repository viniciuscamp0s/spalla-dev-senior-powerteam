#!/usr/bin/env bash
# TRAVA DE TRABALHO PESADO: fila única de build, testes e publicação entre todas as sessões de IA abertas no computador,
# com vaga medida pela memória.
#
# POR QUÊ
#   Cinco sessões rodando a bateria de testes ao mesmo tempo num PC de 16 GB derrubam umas às outras o dia inteiro. Com
#   a trava, o trabalho pesado entra numa fila; o resto (ler, escrever, planejar) segue em paralelo, sem esperar. E uma
#   vaga só, sem ordem, fica lenta com muitas sessões: medimos 21 frentes em ~28 h, espera média de 157 min e 91 saídas
#   por tempo esgotado. Daí a fila por chegada, a prioridade e a segunda vaga quando a memória comporta.
#
# USO
#   bash ferramentas/trava.sh <nome> <comando...>
#   ex.: bash ferramentas/trava.sh pesada npm run build
#        bash ferramentas/trava.sh pesada npm test
#        bash ferramentas/trava.sh deploy-app bash scripts/deploy.sh
#
# NOMES SUGERIDOS
#   pesada        build, suíte inteira de testes, npm ci, render. É o único nome com segunda vaga
#   deploy-<app>  publicação de um sistema (uma vaga, fila por chegada e prioridade)
#
# REGRAS
#   - A vaga é uma pasta criada de uma vez (mkdir é atômico): $TRAVA_PASTA/<nome>.lock (padrão: ~/.travas).
#   - VAGA POR MEMÓRIA (só "pesada"): sem ninguém dentro, o primeiro da fila entra. Com alguém dentro, entra mais um só se
#     a memória livre agora, menos 1,5 GB de margem e menos o pico de quem entrou há menos de 3 min, comporta o PICO
#     MEDIDO do comando novo, até o máximo de vagas da máquina: TRAVA_VAGAS_MAX ou o número escrito em
#     $TRAVA_PASTA/vagas (vale para todas as sessões). Sem nenhum dos dois, 1. Num PC de 16 GB usamos 2.
#     Quem não cabe deixa passar quem cabe, salvo se tem prioridade ou espera há mais de 20 min (aí ninguém o ultrapassa).
#   - PICO MEDIDO: durante cada comando a queda da memória livre é amostrada a cada 2 s; os 5 últimos picos por
#     repositório e comando ficam em picos.json, e as rodadas que correram sozinhas valem mais. Nunca medido: 4,5 GB.
#   - FILA POR CHEGADA, PRIORIDADE NA FRENTE (TRAVA_PRIORIDADE=1: use quando há uma pessoa esperando o resultado).
#   - TETO DE 45 MIN POR CHAMADA (TRAVA_ESPERA_TETO_MIN): o cache do Claude dura 1 h, e sessão que espera mais que isso
#     reescreve o contexto inteiro na cota. Quem passa sai com 75 e a HORA DE CHEGADA FICA GUARDADA POR 75 MIN
#     (TRAVA_GUARDA_S): a mesma frente (TRAVA_QUEM, padrão o nome da pasta) que chama de novo volta no lugar antigo.
#     Enquanto ela não volta, a vaga não fica parada esperando por ela (erro corrigido: a reserva segurava a vez e,
#     vencida, jogava a frente para o fim da fila).
#   - Espera padrão de 8 min por chamada (TRAVA_ESPERA_MIN), para caber no limite de 10 min da ferramenta de terminal.
#   - Trava de processo morto, ou com mais de TRAVA_VELHA_MIN minutos (padrão 120), é desfeita.
#   - O código de saída é o do comando. 75: esperou o teto sem vaga. 76: TRAVA_SO_SE_COUBER=1 e não coube na hora.
#   - Ao sair, só apaga a vaga se ela ainda for deste processo (erro corrigido: quem terminava soltava a de outro).
#   - TRAVA_CHEGADA=<segundos desde 1970>: um lote de etapas passa a hora em que começou, para a segunda etapa não ir
#     para o fim da fila.
#   - Cada pedido, entrada, saída e tempo esgotado vira uma linha em <nome>.log.jsonl. Medida da fila:
#     node ferramentas/trava-regras.mjs relatorio
#   - Sem Node, vale a regra mínima: uma vaga, fila por chegada.
# (O script inteiro vai entre chaves: o bash lê o bloco todo antes de rodar, e trocar o arquivo não quebra quem está dentro.)
{
set -u
nome="${1:?uso: trava.sh <nome> <comando...>}"; shift
[ "$#" -gt 0 ] || { echo "trava.sh: falta o comando" >&2; exit 2; }
case "$nome" in *[!a-z0-9-]*) echo "trava.sh: nome só com a-z, 0-9 e -" >&2; exit 2;; esac

# no Git Bash, pwd -W dá o caminho do Windows: o Node não acha o arquivo quando a pasta tem colchete no nome
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && { pwd -W 2>/dev/null || pwd; })"
REGRAS="${TRAVA_REGRAS:-$AQUI/trava-regras.mjs}"
PASTA="${TRAVA_PASTA:-$HOME/.travas}"
mkdir -p "$PASTA"
ESPERA="$PASTA/$nome.espera"
mkdir -p "$ESPERA"
MINHA="$ESPERA/$$"
ESPERA_S="${TRAVA_ESPERA_S:-$(( ${TRAVA_ESPERA_MIN:-8} * 60 ))}"
TETO_ESPERA_S=$(( ${TRAVA_ESPERA_TETO_MIN:-45} * 60 ))
if [ "$ESPERA_S" -gt "$TETO_ESPERA_S" ]; then
  echo "trava.sh: espera limitada a $(( TETO_ESPERA_S / 60 )) min por chamada (o cache da sessão dura 1 h). Se não der, a hora de chegada fica guardada para a próxima chamada." >&2
  ESPERA_S="$TETO_ESPERA_S"
fi
GUARDA_S="${TRAVA_GUARDA_S:-4500}"
LUGAR="$PASTA/$nome.lugar"
VELHA_S=$(( ${TRAVA_VELHA_MIN:-120} * 60 ))
quem="${TRAVA_QUEM:-$(basename "$PWD")}"
chave_q="${quem//[^A-Za-z0-9._-]/_}"
RESERVA="$ESPERA/r-$chave_q"
INTERVALO_S="${TRAVA_INTERVALO_S:-15}"
TRAVA=""

usa_node=0; command -v node >/dev/null 2>&1 && [ -f "$REGRAS" ] && usa_node=1
regras() { node "$REGRAS" "$@" 2>/dev/null; }
logar() { [ "$usa_node" = 1 ] && regras log --pasta "$PASTA" "nome=$nome" "quem=$quem" "pid=$$" "$@" >/dev/null; return 0; }

# chave do comando (repositório + comando), pico medido e prioridade, de uma vez
chave=""; pico=4500; prio=0
[ "${TRAVA_PRIORIDADE:-0}" = 1 ] && prio=1
if [ "$usa_node" = 1 ]; then
  info="$(regras info --pasta "$PASTA" -- "$@")"
  chave="$(printf '%s\n' "$info" | sed -n 's/^chave=//p')"
  p="$(printf '%s\n' "$info" | sed -n 's/^pico=//p')"; case "$p" in ''|*[!0-9]*) ;; *) pico="$p";; esac
fi

vagas_existentes() { local d; for d in "$PASTA/$nome.lock" "$PASTA/$nome".[0-9]*.lock; do [ -d "$d" ] && echo "$d"; done; }

desfazer_se_velha() {
  local v pid desde agora
  agora="$(date +%s)"
  while IFS= read -r v; do
    [ -n "$v" ] || continue
    pid="$(sed -n 's/^pid=//p' "$v/dono" 2>/dev/null)"
    desde="$(sed -n 's/^desde=//p' "$v/dono" 2>/dev/null)"
    # kill -0 às vezes falha uma vez no Git Bash com o processo vivo; só desfaz se falhar de novo 1 s depois
    if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null && sleep 1 && [ "$(sed -n 's/^pid=//p' "$v/dono" 2>/dev/null)" = "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
      echo "trava.sh: '$(basename "$v")' era de um processo que já morreu ($pid); desfeita" >&2
      rm -rf "$v"
    elif [ -n "$desde" ] && [ $(( agora - desde )) -gt "$VELHA_S" ]; then
      echo "trava.sh: '$(basename "$v")' passou de ${TRAVA_VELHA_MIN:-120} min; desfeita" >&2
      rm -rf "$v"
    fi
  done < <(vagas_existentes)
}

registrar() {
  printf 'quem=%s\nprioridade=%s\npid=%s\ndesde=%s\nvisto=%s\npico=%s\n' "$quem" "$1" "$$" "$chegada" "$(date +%s)" "$pico" > "$MINHA.tmp" && mv -f "$MINHA.tmp" "$MINHA"
}

# Tira da espera quem morreu (processo que não existe mais ou sem sinal há 2 min); reserva vence com GUARDA_S.
limpar_esperas() {
  local f p v agora lim
  agora="$(date +%s)"
  for f in "$ESPERA"/*; do
    [ -f "$f" ] || continue
    case "$f" in *.tmp) continue;; esac
    p="$(sed -n 's/^pid=//p' "$f" 2>/dev/null)"
    v="$(sed -n 's/^visto=//p' "$f" 2>/dev/null)"
    lim=120; case "$f" in */r-*) lim="$GUARDA_S";; esac
    if { [ -n "$p" ] && ! kill -0 "$p" 2>/dev/null; } || { [ -n "$v" ] && [ $(( agora - v )) -gt "$lim" ]; }; then
      rm -f "$f"
    fi
  done
}

# Reserva sem Node: 0 (verdadeiro) quando há outro esperando na frente (prioridade maior, ou a mesma e chegado antes;
# empate: o pid menor). Reservas (r-*) não seguram a vez: só guardam a hora de chegada de quem volta.
alguem_na_frente() {
  local f p d o
  for f in "$ESPERA"/*; do
    [ -f "$f" ] || continue
    [ "$f" = "$MINHA" ] && continue
    case "$f" in *.tmp|*/r-*) continue;; esac
    p="$(sed -n 's/^prioridade=//p' "$f" 2>/dev/null)"; p="${p:-0}"
    [ "$p" -gt "$1" ] 2>/dev/null && return 0
    [ "$p" = "$1" ] || continue
    d="$(sed -n 's/^desde=//p' "$f" 2>/dev/null)"
    o="$(sed -n 's/^pid=//p' "$f" 2>/dev/null)"
    [ -n "$d" ] || continue
    [ "$d" -lt "$chegada" ] 2>/dev/null && return 0
    [ "$d" = "$chegada" ] && [ -n "$o" ] && [ "$o" -lt "$$" ] 2>/dev/null && return 0
  done
  return 1
}

# Tenta pegar uma vaga. Com Node: a decisão por memória e fila (trava-regras.mjs decidir) e o mkdir atômico de uma vaga
# livre. Sem Node (ou se a decisão falhar): a regra antiga, uma vaga só.
motivo=""; livre=""
tentar_vaga() {
  local d max k dir
  if [ "$usa_node" = 1 ]; then
    d="$(regras decidir --pasta "$PASTA" --nome "$nome" --eu "$$" ${TRAVA_VAGAS_MAX:+--max "$TRAVA_VAGAS_MAX"} ${TRAVA_LIVRE_MB:+--livre "$TRAVA_LIVRE_MB"})"
    if printf '%s\n' "$d" | grep -q '^vaga='; then
      motivo="$(printf '%s\n' "$d" | sed -n 's/^motivo=//p')"
      livre="$(printf '%s\n' "$d" | sed -n 's/^livre=//p')"
      max="$(printf '%s\n' "$d" | sed -n 's/^max=//p')"; case "$max" in ''|*[!0-9]*) max=1;; esac
      printf '%s\n' "$d" | grep -q '^vaga=sim' || return 1
      for k in $(seq 1 "$max"); do
        if [ "$k" = 1 ]; then dir="$PASTA/$nome.lock"; else dir="$PASTA/$nome.$k.lock"; fi
        if mkdir "$dir" 2>/dev/null; then TRAVA="$dir"; vaga="$k"; return 0; fi
      done
      return 1
    fi
  fi
  if ! alguem_na_frente "$prio" && mkdir "$PASTA/$nome.lock" 2>/dev/null; then TRAVA="$PASTA/$nome.lock"; vaga=1; return 0; fi
  return 1
}

inicio="$(date +%s)"
# a hora de chegada (a ordem da fila): a guardada pela chamada anterior da mesma frente, se foi há até GUARDA_S
chegada="$inicio"
# TRAVA_CHEGADA: a hora em que um lote começou (o lote passa a mesma às suas etapas, para a segunda não ir para o fim da fila); vale se não for do futuro nem de mais de 3 h atrás
case "${TRAVA_CHEGADA:-x}" in *[!0-9]*) ;; *) [ "$TRAVA_CHEGADA" -le "$inicio" ] && [ $(( inicio - TRAVA_CHEGADA )) -le 10800 ] && chegada="$TRAVA_CHEGADA";; esac
if [ -f "$LUGAR/$chave_q" ]; then
  read -r guardada guardadaEm < "$LUGAR/$chave_q" 2>/dev/null || true
  case "${guardada:-x}${guardadaEm:-x}" in *[!0-9]*) ;; *) [ $(( inicio - guardadaEm )) -le "$GUARDA_S" ] && chegada="$guardada";; esac
fi
{ [ -e "$RESERVA" ] || [ -e "$LUGAR/$chave_q" ]; } && rm -f "$RESERVA" "$LUGAR/$chave_q"
trap 'rm -f "$MINHA" "$MINHA.tmp"' EXIT INT TERM
logar ev=pediu "chegada=$chegada" "pico=$pico" "prioridade=$prio" "chave=$chave"
avisado=0; vaga=0
while :; do
  registrar "$prio"
  limpar_esperas
  tentar_vaga && break
  desfazer_se_velha
  # vaga velha acabou de ser desfeita: tenta de novo antes de olhar o relógio
  [ -n "$(vagas_existentes)" ] || continue
  if [ "${TRAVA_SO_SE_COUBER:-0}" = 1 ]; then
    echo "trava.sh: '$nome' sem vaga agora nesta máquina ($motivo)" >&2
    logar ev=nao-coube "motivo=$motivo"
    exit 76
  fi
  agora_s="$(date +%s)"
  if [ $(( agora_s - inicio )) -ge "$ESPERA_S" ]; then
    mkdir -p "$LUGAR"
    printf '%s %s\n' "$chegada" "$agora_s" > "$LUGAR/$chave_q"
    printf 'quem=%s\nprioridade=%s\npid=\ndesde=%s\nvisto=%s\n' "$quem" "$prio" "$chegada" "$agora_s" > "$RESERVA"
    donos="$(vagas_existentes | while IFS= read -r v; do tr '\n' ' ' < "$v/dono" 2>/dev/null; echo; done)"
    echo "trava.sh: '$nome' ocupada por: $donos. Sua hora de chegada fica guardada por $(( GUARDA_S / 60 )) min: rode o mesmo comando de novo." >&2
    logar ev=esgotou "esperaS=$(( agora_s - chegada ))"
    exit 75
  fi
  if [ "$avisado" -eq 0 ]; then
    echo "trava.sh: esperando '$nome' (${motivo:-ocupada})" >&2
    avisado=1
  fi
  sleep "$INTERVALO_S"
done
rm -f "$MINHA" "$MINHA.tmp" "$RESERVA" "$LUGAR/$chave_q"

entrou="$(date +%s)"
{
  echo "pid=$$"
  echo "desde=$entrou"
  echo "quem=$quem"
  echo "pico=$pico"
  echo "vaga=$vaga"
  echo "comando=$*"
} > "$TRAVA/dono"
[ "$vaga" -gt 1 ] && echo "trava.sh: '$nome' vaga $vaga ($motivo)" >&2
logar ev=entrou "vaga=$vaga" "esperaS=$(( entrou - chegada ))" "livre=${livre:-0}" "chave=$chave"

# medida do pico: amostra a memória livre enquanto o comando roda (só conta para o histórico se rodou sozinho)
MED="$PASTA/medida-$$"; FIM="$PASTA/medida-$$.fim"
sozinho=1; [ "$(vagas_existentes | wc -l)" -gt 1 ] && sozinho=0
medidor=""
if [ "$usa_node" = 1 ] && [ "$nome" = pesada ]; then node "$REGRAS" medir "$MED" "$FIM" >/dev/null 2>&1 & medidor=$!; fi

# Só apaga a vaga se ela ainda for deste processo.
soltar() {
  : > "$FIM" 2>/dev/null
  if [ "$(sed -n 's/^pid=//p' "$TRAVA/dono" 2>/dev/null)" = "$$" ]; then rm -rf "$TRAVA"; fi
}
trap soltar EXIT INT TERM
export TRAVA_VAGA="$vaga"

"$@"
codigo=$?
fim_s="$(date +%s)"
[ "$(vagas_existentes | wc -l)" -gt 1 ] && sozinho=0
soltar
trap - EXIT INT TERM
if [ -n "$medidor" ]; then
  for _ in 1 2 3 4 5 6; do [ -s "$MED" ] && break; sleep 1; done
  [ -s "$MED" ] && [ $(( fim_s - entrou )) -ge "${TRAVA_MEDIR_MIN_S:-20}" ] && regras registrar --pasta "$PASTA" --chave "$chave" --medida "$MED" --duracao "$(( fim_s - entrou ))" --sozinho "$sozinho" >/dev/null
  pico_medido="$(sed -n 's/^pico=//p' "$MED" 2>/dev/null)"
  rm -f "$MED" "$FIM"
fi
logar ev=saiu "vaga=$vaga" "codigo=$codigo" "durS=$(( fim_s - entrou ))" "picoMedido=${pico_medido:-0}" "sozinho=$sozinho" "chave=$chave"
exit "$codigo"
}

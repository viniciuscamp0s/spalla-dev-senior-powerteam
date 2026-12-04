#!/usr/bin/env node
// REGRAS DA TRAVA PESADA: casa única das decisões que o trava.sh consulta.
//   1. VAGA POR MEMÓRIA (decidirVaga): sem ninguém dentro, o primeiro da fila entra, sem conferir memória. Com alguém
//      dentro, entra mais um só se a memória livre, menos a margem e menos o pico de quem acabou de entrar (ainda
//      subindo), comporta o pico medido do comando novo, até o máximo de vagas. Na ordem da fila; quem não cabe deixa
//      passar quem cabe, salvo se espera há mais de ANTI_FOME_S ou tem prioridade.
//   2. PICO POR COMANDO (chaveDoComando, picoEstimado, registrarPico): os 5 últimos por repositório e comando, em
//      picos.json. Sem histórico, PICO_PADRAO_MB (conservador de propósito).
//
// LINHA DE COMANDO (saída em linhas chave=valor, para o bash ler com sed)
//   node trava-regras.mjs info [--pasta P] -- <comando...>                         → chave, pico
//   node trava-regras.mjs decidir --pasta P --nome N --eu <pid> [--max K] [--livre MB]  → vaga=sim|espera, motivo
//   node trava-regras.mjs medir <arquivo-saida> <arquivo-fim>                       → amostra a memória livre
//   node trava-regras.mjs registrar --pasta P --chave K --medida F --duracao S --sozinho 0|1
//   node trava-regras.mjs log --pasta P <campo=valor ...>                           → uma linha em <nome>.log.jsonl
//   node trava-regras.mjs relatorio [--desde ISO] [--ate ISO] [--nome N]            → espera e frentes por hora (24 h)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PASTA_PADRAO = process.env.TRAVA_PASTA || path.join(os.homedir(), '.travas');

export const MARGEM_MB = 1500;          // folga mínima que sobra depois de somar o pico novo
export const PICO_PADRAO_MB = 4500;     // comando nunca medido
export const RAMPA_S = 180;             // quem entrou há menos disso ainda não chegou ao pico: o pico dele é descontado inteiro
export const ANTI_FOME_S = 20 * 60;     // o primeiro da fila esperando há mais disso não é ultrapassado por quem cabe
export const PICOS_GUARDADOS = 5;

// ---------- 1. vaga por memória ----------
// fila: quem espera, cada um { pid, chegada (s), prioridade 0|1, pico (MB) }; ocupadas: { desde (s), pico (MB) } de cada vaga
// tomada; eu: pid de quem pergunta. Devolve { vaga: true|false, motivo }.
export function ordemDaFila(fila) {
  return [...fila].sort((a, b) => (b.prioridade - a.prioridade) || (a.chegada - b.chegada) || (a.pid - b.pid));
}

export function decidirVaga({ fila, ocupadas, eu, vagasMax, livreMB, agora, margemMB = MARGEM_MB }) {
  const ordem = ordemDaFila(fila);
  const pos = ordem.findIndex((f) => String(f.pid) === String(eu));
  if (pos < 0) return { vaga: false, motivo: 'fora da fila' };
  if (ocupadas.length === 0) {
    return pos === 0 ? { vaga: true, motivo: 'vaga livre e primeiro da fila' } : { vaga: false, motivo: `posição ${pos + 1} na fila` };
  }
  if (ocupadas.length >= vagasMax) return { vaga: false, motivo: `${ocupadas.length} de ${vagasMax} vagas ocupadas` };
  if (!Number.isFinite(livreMB)) return { vaga: false, motivo: 'memória livre não medida: uma vaga só' };
  const subindo = ocupadas.filter((o) => agora - o.desde < RAMPA_S).reduce((s, o) => s + (o.pico || PICO_PADRAO_MB), 0);
  const folga = livreMB - margemMB - subindo;
  for (let i = 0; i < ordem.length; i++) {
    const f = ordem[i];
    const cabe = (f.pico || PICO_PADRAO_MB) <= folga;
    if (cabe) {
      return String(f.pid) === String(eu)
        ? { vaga: true, motivo: `segunda vaga: pico ${f.pico} MB cabe na folga de ${Math.round(folga)} MB` }
        : { vaga: false, motivo: `a vez é de ${f.quem || f.pid}, que cabe na folga` };
    }
    // quem não cabe só é ultrapassado se não tem prioridade e não espera há muito
    if (f.prioridade > 0 || agora - f.chegada > ANTI_FOME_S) {
      return { vaga: false, motivo: `${f.quem || f.pid} está na frente e não cabe agora (folga ${Math.round(folga)} MB)` };
    }
  }
  return { vaga: false, motivo: `ninguém cabe na folga de ${Math.round(folga)} MB` };
}

// Máximo de vagas da "pesada": o número do arquivo <pasta>/vagas, ou 1.
export function vagasMaxDaPasta(pasta) {
  try {
    const n = Number(fs.readFileSync(path.join(pasta, 'vagas'), 'utf8').trim());
    if (Number.isInteger(n) && n >= 1) return n;
  } catch {}
  return 1;
}

// ---------- 2. pico por comando ----------
// Repositório (pasta da cópia principal, também para worktree) + comando com caminhos reduzidos ao nome do arquivo.
export function chaveDoComando(repo, argv) {
  // arquivos de código passados ao comando (vitest related a.tsx b.ts) não entram: o pico é do comando, não do diff
  const semArquivos = argv.join(' ').includes('vitest') ? argv.filter((x) => !/\.(tsx?|jsx?|mjs|cjs|css)$/.test(x)) : argv;
  const cmd = semArquivos.map((a) => (/[\\/]/.test(a) ? path.basename(a.replaceAll('\\', '/')) : a)).join(' ').replace(/\s+/g, ' ').trim().slice(0, 90);
  return `${repo}|${cmd}`;
}

export function repoDaPasta(pasta) {
  try {
    const comum = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: pasta, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim();
    return path.basename(path.dirname(comum));
  } catch { return path.basename(pasta); }
}

export function picoEstimado(picos, chave) {
  const r = picos?.[chave];
  if (!r?.medidas?.length) return PICO_PADRAO_MB;
  const sozinhas = r.medidas.filter((m) => m.sozinho);
  const base = sozinhas.length ? sozinhas : r.medidas;
  return Math.max(...base.map((m) => m.mb));
}

export function registrarPico(picos, chave, { mb, segundos, sozinho, em = new Date().toISOString() }) {
  const r = picos[chave] || { medidas: [] };
  r.medidas = [...r.medidas, { mb: Math.max(0, Math.round(mb)), s: Math.round(segundos), sozinho: Boolean(sozinho), em }].slice(-PICOS_GUARDADOS);
  return { ...picos, [chave]: r };
}

// ---------- a medida: espera média e frentes atendidas por hora, do registro travas/<nome>.log.jsonl ----------
// Atendida = entrou numa vaga. Frentes por hora = atendidas / horas da janela com alguém pedindo (sem contar hora vazia).
export function relatorioDaFila(linhas, desdeMs, ateMs) {
  const dentro = linhas.filter((l) => { const t = Date.parse(l.em); return t >= desdeMs && t <= ateMs; });
  const atendidas = dentro.filter((l) => l.ev === 'entrou');
  const esperas = atendidas.map((l) => Number(l.esperaS) || 0);
  const horas = new Set(dentro.filter((l) => l.ev === 'pediu').map((l) => l.em.slice(0, 13)));
  const media = esperas.length ? Math.round(esperas.reduce((s, x) => s + x, 0) / esperas.length / 60) : 0;
  const ordenadas = [...esperas].sort((x, y) => x - y);
  return {
    atendidas: atendidas.length,
    esperaMediaMin: media,
    esperaMedianaMin: ordenadas.length ? Math.round(ordenadas[ordenadas.length >> 1] / 60) : 0,
    frentesPorHora: horas.size ? Math.round((atendidas.length / horas.size) * 100) / 100 : 0,
    horasComPedido: horas.size,
    segundaVaga: dentro.filter((l) => l.ev === 'entrou' && l.vaga > 1).length,
    esgotaram: dentro.filter((l) => l.ev === 'esgotou').length,
  };
}

// ---------- leitura das esperas e das vagas (o formato que o trava.sh grava) ----------
const campo = (texto, k) => (texto.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1] ?? '';
export function lerFila(dirEspera) {
  let nomes = [];
  try { nomes = fs.readdirSync(dirEspera); } catch {}
  return nomes.filter((n) => /^\d+$/.test(n)).map((n) => {
    try {
      const t = fs.readFileSync(path.join(dirEspera, n), 'utf8');
      return { pid: n, quem: campo(t, 'quem'), chegada: Number(campo(t, 'desde')) || 0, prioridade: Number(campo(t, 'prioridade')) || 0, pico: Number(campo(t, 'pico')) || PICO_PADRAO_MB };
    } catch { return null; }
  }).filter(Boolean);
}
export function lerOcupadas(pasta, nome) {
  let nomes = [];
  try { nomes = fs.readdirSync(pasta); } catch {}
  const re = new RegExp(`^${nome}(\\.\\d+)?\\.lock$`);
  return nomes.filter((n) => re.test(n)).map((n) => {
    let t = '';
    try { t = fs.readFileSync(path.join(pasta, n, 'dono'), 'utf8'); } catch {}
    return { vaga: n, desde: Number(campo(t, 'desde')) || Math.floor(Date.now() / 1000), pico: Number(campo(t, 'pico')) || PICO_PADRAO_MB };
  });
}

function lerJson(f, padrao) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } }
function gravarJson(f, obj) { const t = `${f}.tmp-${process.pid}`; fs.writeFileSync(t, `${JSON.stringify(obj, null, 1)}\n`); fs.renameSync(t, f); }

// ---------- linha de comando ----------
function args(lista) {
  const o = { _: [] };
  for (let i = 0; i < lista.length; i++) {
    if (lista[i] === '--') { o.resto = lista.slice(i + 1); break; }
    if (lista[i].startsWith('--')) { o[lista[i].slice(2)] = lista[i + 1]; i++; } else o._.push(lista[i]);
  }
  return o;
}

async function principal(argv) {
  const [sub, ...rest] = argv;
  const a = args(rest);
  const pasta = a.pasta || PASTA_PADRAO;
  if (sub === 'info') {
    const chave = process.env.TRAVA_CHAVE || chaveDoComando(repoDaPasta(process.cwd()), a.resto || []);
    console.log(`chave=${chave}\npico=${picoEstimado(lerJson(path.join(pasta, 'picos.json'), {}), chave)}`);
    return 0;
  }
  if (sub === 'decidir') {
    const nome = a.nome || 'pesada';
    const vagasMax = nome !== 'pesada' ? 1 : (Number(a.max) || vagasMaxDaPasta(pasta));
    const livreMB = a.livre ? Number(a.livre) : Math.round(os.freemem() / 1048576);
    const r = decidirVaga({ fila: lerFila(path.join(pasta, `${nome}.espera`)), ocupadas: lerOcupadas(pasta, nome), eu: a.eu, vagasMax, livreMB, agora: Math.floor(Date.now() / 1000) });
    console.log(`vaga=${r.vaga ? 'sim' : 'espera'}\nmax=${vagasMax}\nlivre=${livreMB}\nmotivo=${r.motivo}`);
    return 0;
  }
  if (sub === 'medir') {
    const [saida, fim] = a._;
    const base = Math.round(os.freemem() / 1048576);
    let min = base;
    const limite = Date.now() + 6 * 3600e3;
    while (!fs.existsSync(fim) && Date.now() < limite) {
      min = Math.min(min, Math.round(os.freemem() / 1048576));
      await new Promise((r) => setTimeout(r, 2000));
    }
    min = Math.min(min, Math.round(os.freemem() / 1048576));
    fs.writeFileSync(saida, `base=${base}\nmin=${min}\npico=${base - min}\n`);
    return 0;
  }
  if (sub === 'registrar') {
    const t = fs.readFileSync(a.medida, 'utf8');
    const mb = Number(campo(t, 'pico'));
    if (!Number.isFinite(mb)) return 1;
    const f = path.join(pasta, 'picos.json');
    gravarJson(f, registrarPico(lerJson(f, {}), String(a.chave), { mb, segundos: Number(a.duracao) || 0, sozinho: a.sozinho === '1' }));
    return 0;
  }
  if (sub === 'relatorio') {
    let linhas = [];
    try { linhas = fs.readFileSync(path.join(pasta, `${a.nome || 'pesada'}.log.jsonl`), 'utf8').trim().split(/\r?\n/).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch {}
    const r = relatorioDaFila(linhas, a.desde ? Date.parse(a.desde) : Date.now() - 24 * 3600e3, a.ate ? Date.parse(a.ate) : Date.now());
    console.log(JSON.stringify(r, null, 1));
    return 0;
  }
  if (sub === 'log') {
    const reg = { em: new Date().toISOString(), host: os.hostname().toUpperCase() };
    for (const kv of a._) { const i = kv.indexOf('='); if (i > 0) { const v = kv.slice(i + 1); reg[kv.slice(0, i)] = /^-?\d+$/.test(v) ? Number(v) : v; } }
    fs.mkdirSync(pasta, { recursive: true });
    fs.appendFileSync(path.join(pasta, `${reg.nome || 'pesada'}.log.jsonl`), `${JSON.stringify(reg)}\n`);
    return 0;
  }
  console.error('uso: trava-regras.mjs info|decidir|medir|registrar|log|relatorio');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await principal(process.argv.slice(2));
}

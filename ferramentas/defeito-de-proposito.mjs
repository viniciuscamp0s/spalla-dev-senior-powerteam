#!/usr/bin/env node
// DEFEITO DE PROPÓSITO: prova se o teste pega o erro, sem IA e sem gastar token.
// Quem escreveu o código também escreveu o teste, então teste verde não prova nada sozinho. Esta ferramenta planta
// defeitos pequenos (troca > por >=, && por ||, === por !==, return true por return false) nas linhas mudadas de um
// arquivo, roda a suíte a cada um e lista os defeitos que NENHUM teste acusou. Sobrevivente que muda comportamento é
// teste faltando; o de fronteira sem efeito se descarta com o motivo escrito.
// Uso: node ferramentas/defeito-de-proposito.mjs --arquivo <f> --teste "<comando>" [--base HEAD] [--max 30] [--copiar <pasta>] [--json]
//   --base   só planta nas linhas que mudaram desde essa referência do git (sem ele, no arquivo inteiro)
//   --copiar roda numa cópia temporária da pasta, nunca no lugar (use quando algo publica ou commita sozinho a pasta)
//   Sai 0 sem sobrevivente, 1 com sobrevivente, 2 erro de uso, suíte já vermelha ou recusa.
// Trava: se a raiz git tem o arquivo `.sem-defeito-no-lugar` (marque assim a pasta que algo sincroniza sozinho), a
// ferramenta recusa plantar no lugar e exige --copiar. A suíte precisa começar verde, e o arquivo é restaurado byte a byte.
// Ideia do livro prompt-and-agent-engineering (O2eg, Apache-2.0), reescrita do zero aqui; crédito no CREDITOS.md.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const TROCAS = new Map([['>=', '>'], ['<=', '<'], ['>', '>='], ['<', '<='], ['&&', '||'], ['||', '&&'], ['===', '!=='], ['!==', '==='], ['return true', 'return false'], ['return false', 'return true']]);

export function candidatos(texto, linhasPermitidas = null) {
  const fonte = String(texto); const linhas = fonte.split(/\r?\n/); const saida = [];
  let emBloco = false; let deslocamento = 0;
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]; const numero = i + 1;
    if (!emBloco && /^\s*(?:\/\/|\*)/.test(linha)) { deslocamento += linha.length + (fonte.slice(deslocamento + linha.length).startsWith('\r\n') ? 2 : 1); continue; }
    let visivel = '';
    for (let p = 0; p < linha.length;) {
      if (emBloco) {
        const fim = linha.indexOf('*/', p);
        if (fim < 0) { visivel += ' '.repeat(linha.length - p); break; }
        visivel += ' '.repeat(fim + 2 - p); p = fim + 2; emBloco = false;
      } else {
        const inicio = linha.indexOf('/*', p); const comentario = linha.indexOf(' // ', p);
        if (comentario >= 0 && (inicio < 0 || comentario < inicio)) { visivel += linha.slice(p, comentario); break; }
        if (inicio < 0) { visivel += linha.slice(p); break; }
        visivel += linha.slice(p, inicio) + '  '; p = inicio + 2; emBloco = true;
      }
    }
    if (!linhasPermitidas || linhasPermitidas.has(numero)) {
      const re = /\breturn (?:true|false)\b|!==|===|&&|\|\||>=|<=|>|</g;
      for (const m of visivel.matchAll(re)) {
        const antes = m[0];
        if (!antes.startsWith('return') && (visivel[m.index - 1] !== ' ' || visivel[m.index + antes.length] !== ' ')) continue;
        saida.push({ linha: numero, inicio: deslocamento + m.index, antes, depois: TROCAS.get(antes) });
      }
    }
    deslocamento += linha.length + (fonte.slice(deslocamento + linha.length).startsWith('\r\n') ? 2 : 1);
  }
  return saida;
}

export function linhasDoDiff(diff) {
  const linhas = new Set();
  for (const m of String(diff).matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const inicio = Number(m[1]); const quantidade = m[2] === undefined ? 1 : Number(m[2]);
    for (let i = 0; i < quantidade; i++) linhas.add(inicio + i);
  }
  return linhas;
}

export function amostrar(lista, max) {
  if (lista.length <= max) return [...lista];
  if (max === 1) return [lista[Math.floor((lista.length - 1) / 2)]];
  return Array.from({ length: max }, (_, i) => lista[Math.round(i * (lista.length - 1) / (max - 1))]);
}

function argumentos(argv) {
  const o = { max: 30, json: false };
  for (let i = 0; i < argv.length; i++) {
    const chave = argv[i];
    if (chave === '--json') o.json = true;
    else if (['--arquivo', '--teste', '--base', '--copiar', '--max'].includes(chave) && argv[i + 1] !== undefined) o[chave.slice(2)] = argv[++i];
    else throw new Error(`argumento inválido: ${chave}`);
  }
  o.max = Number(o.max);
  if (!o.arquivo || !o.teste || !Number.isInteger(o.max) || o.max < 1) throw new Error('uso: node defeito-de-proposito.mjs --arquivo <f> --teste "<comando>" [--base <ref>] [--max 30] [--copiar <pasta>] [--json]');
  return o;
}

const git = (onde, args) => spawnSync('git', ['-C', onde, ...args], { encoding: 'utf8' });
function raizGit(arquivo) {
  const r = git(dirname(arquivo), ['rev-parse', '--show-toplevel']);
  return r.status === 0 ? r.stdout.trim() : null;
}
function linhasMudadas(arquivo, base) {
  if (!base) return null;
  const raiz = raizGit(arquivo);
  if (!raiz) throw new Error('--base exige que o arquivo esteja em um repositório git');
  const rel = relative(realpathSync.native(raiz), realpathSync.native(arquivo)).replaceAll('\\', '/');
  if (git(raiz, ['ls-files', '--error-unmatch', '--', rel]).status !== 0) return null;
  const d = git(raiz, ['diff', '-U0', base, '--', rel]);
  if (d.status !== 0) throw new Error(`não foi possível comparar com ${base}: ${d.stderr.trim()}`);
  return linhasDoDiff(d.stdout);
}
export function rodar(comando, cwd, timeout) {
  return new Promise((resolve) => {
    const filho = spawn(comando, { cwd, shell: true, stdio: 'ignore', detached: process.platform !== 'win32' });
    let terminou = false;
    const concluir = (status) => { if (!terminou) { terminou = true; clearTimeout(relogio); resolve({ status }); } };
    const relogio = timeout === undefined ? undefined : setTimeout(() => {
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(filho.pid), '/T', '/F'], { stdio: 'ignore' });
      else { try { process.kill(-filho.pid, 'SIGKILL'); } catch {} }
      concluir(null);
    }, timeout);
    filho.once('error', () => concluir(null));
    filho.once('close', (codigo) => concluir(codigo));
  });
}

async function principal() {
  let o;
  try { o = argumentos(process.argv.slice(2)); } catch (e) { console.error(e.message); return 2; }
  const arquivoReal = resolve(o.arquivo);
  if (!existsSync(arquivoReal)) { console.error(`arquivo não encontrado: ${o.arquivo}`); return 2; }
  const raiz = raizGit(arquivoReal);
  if (!o.copiar && raiz && existsSync(join(raiz, '.sem-defeito-no-lugar'))) { console.error('recusado: esta pasta é sincronizada sozinha e poderia publicar o defeito; use --copiar'); return 2; }
  let temporario = null; let alvo = arquivoReal; let cwd = process.cwd();
  try {
    if (o.copiar) {
      const pasta = resolve(o.copiar); const rel = relative(pasta, arquivoReal);
      if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('--arquivo precisa estar dentro de --copiar');
      temporario = mkdtempSync(join(tmpdir(), 'defeito-de-proposito-')); cwd = join(temporario, 'copia');
      cpSync(pasta, cwd, { recursive: true, filter: (p) => !['.git', 'node_modules'].includes(basename(p)) }); alvo = join(cwd, rel);
    }
    const original = readFileSync(alvo, 'utf8');
    const limpar = () => { if (existsSync(alvo)) writeFileSync(alvo, original); if (temporario) rmSync(temporario, { recursive: true, force: true }); };
    const sinal = () => { limpar(); process.exit(130); };
    process.once('SIGINT', sinal); process.once('SIGTERM', sinal);
    try {
      const inicio = Date.now(); const primeira = await rodar(o.teste, cwd); const duracao = Date.now() - inicio;
      if (primeira.status !== 0) { console.error('a suíte já está vermelha'); return 2; }
      const todos = candidatos(original, linhasMudadas(arquivoReal, o.base)); const escolhidos = amostrar(todos, o.max); const sobreviventes = [];
      for (const c of escolhidos) {
        writeFileSync(alvo, original.slice(0, c.inicio) + c.depois + original.slice(c.inicio + c.antes.length));
        const r = await rodar(o.teste, cwd, Math.max(10_000, duracao * 5)); writeFileSync(alvo, original);
        if (r.status === 0) sobreviventes.push({ arquivo: o.arquivo, linha: c.linha, antes: c.antes, depois: c.depois });
      }
      const resultado = { arquivo: o.arquivo, plantados: escolhidos.length, pegos: escolhidos.length - sobreviventes.length, sobreviveram: sobreviventes.length, candidatos: todos.length, sobreviventes };
      if (o.json) console.log(JSON.stringify(resultado));
      else { for (const s of sobreviventes) console.log(`${s.arquivo}:${s.linha}  ${s.antes} => ${s.depois}`); console.log(`${resultado.plantados} plantados, ${resultado.pegos} pegos, ${resultado.sobreviveram} sobreviveram (de ${resultado.candidatos} candidatos)`); }
      return sobreviventes.length ? 1 : 0;
    } finally { process.removeListener('SIGINT', sinal); process.removeListener('SIGTERM', sinal); limpar(); }
  } catch (e) { console.error(e.message); if (temporario) rmSync(temporario, { recursive: true, force: true }); return 2; }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await principal();

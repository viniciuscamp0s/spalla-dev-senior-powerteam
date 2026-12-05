#!/usr/bin/env node
// Confere os ponteiros dos arquivos de regra (CLAUDE.md, AGENTS.md, MAESTRO/*.md, SKILL.md): todo caminho entre
// crases, link de Markdown e @include tem que apontar para algo que existe. Sem IA e sem dependência, cerca de 1 s.
// Por quê: apontar para um arquivo é assumir que a regra está lá. O arquivo se move, o ponteiro fica, e o agente
// segue sem a regra sem avisar ninguém. Ideia do `ratchet lint` (W103 e W105) de github.com/itsthecsguy/ratchet
// (MIT), reescrita do zero aqui; crédito no CREDITOS.md. A nossa vê caminho com espaço quando a pasta começa com
// etiqueta entre colchetes ("[APP] Meu Projeto/docs/guia.md") e para com erro se o git faltar, em vez de calar.
// Regras para não gritar à toa:
//   - link e @include faltando sempre contam; caminho entre crases só conta se a pasta-mãe dele existe (senão é
//     caminho de outro repositório);
//   - base de resolução: a pasta do arquivo, a pasta da skill, a pasta do projeto e a raiz do repositório;
//   - fora: bloco de código, comentário HTML, cabeçalho YAML, endereço web, caminho absoluto, molde (AAAA, <x>, *,
//     nome-da-skill, NN, ...) e linha condicional ("se existir", "if exists", "verificar se") ou que manda criar;
//   - estado gerado na execução (.jsonl, .cache/, .state/, tmp/) fica fora: ajuste GERADO para a sua pasta;
//   - existe no disco conta como existe (pasta fora do git não é erro).
// Uso: node ferramentas/conferir-ponteiros.mjs [arquivo ...]
//      (sem argumento: todos os arquivos de regra do git do repositório onde o comando roda)
//      --json  saída em JSON.  Sai 1 se achar ponteiro morto.
// No pre-commit, rode só nos arquivos de regra que entram no commit e como AVISO (não bloqueie o commit).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const EXT = /\.(md|mjs|cjs|js|ts|tsx|jsx|py|json|jsonl|sh|ps1|ya?ml|txt|html|css|sql|toml|env\.example)$/i;
const MOLDE = /AAAA|MM-DD|[<>*{}$]|nome-d[ao]-|\.\.\.|\.\.N|\bNN\b|XXX|<slug>|\bslug\b|exemplo|example/i;
const CONDICIONAL = /se existir|caso exista|quando existir|se houver|verificar se|confira se|\bif\b.{0,160}?\bexists?\b|if present|when present|optional/i;
// Linha que manda criar o arquivo (preencher, gerar, gravar) fala do destino, não aponta para algo que já devia existir.
const CRIACAO = /preench|\bcri(a|ar|e)\b|\bgera(r)?\b|\bgrav(a|ar|e)\b|\bsalv(a|ar|e)\b|\bcreate|\bwrite\b|\bgenerate/i;
// Estado que nasce na execução (log .jsonl, cache, temporário) não é ponteiro morto.
const GERADO = /\.jsonl$|(^|\/)(\.cache|\.state|tmp)\//;

// Candidatos de uma linha: { alvo, tipo: 'crase' | 'link' | 'include', col }
export function candidatosDaLinha(linha) {
  const out = [];
  const inc = linha.match(/^@(\S+)/);
  if (inc && /[/.]/.test(inc[1]) && !inc[1].startsWith('@')) out.push({ alvo: inc[1], tipo: 'include', col: 1 });
  for (const m of linha.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    let alvo = m[1].replace(/#.*$/, '');
    try { alvo = decodeURIComponent(alvo); } catch { /* fica como está */ }
    if (!alvo || /^[a-z][\w+.-]*:/i.test(alvo) || alvo.startsWith('#')) continue;
    out.push({ alvo, tipo: 'link', col: m.index + 1 });
  }
  for (const m of linha.matchAll(/`([^`\n]+)`/g)) {
    const span = m[1].trim();
    for (const alvo of caminhosDoTrecho(span)) out.push({ alvo, tipo: 'crase', col: m.index + 1 });
  }
  return out;
}

function caminhosDoTrecho(span) {
  if (/:\/\//.test(span)) return [];
  // "[APP] Meu Projeto/pasta/arquivo.md" (caminho com espaço): o trecho inteiro, até a extensão ou a barra final.
  const comEspaco = span.match(/^(\[[^\]\/]+\] [^`]+?(?:\.[A-Za-z0-9]{1,5}|\/))(?=$|[\s:,;)])/);
  if (comEspaco) return [comEspaco[1]];
  return span.split(/\s+/)
    .map((t) => t.replace(/^["'(]+|["'),;.]+$/g, '').replace(/:\d+(?:-\d+)?$/, ''))
    .filter((t) => t.includes('/') && (EXT.test(t) || t.endsWith('/')) && /^[\w.\[\]@-]/.test(t));
}

function descartar(alvo) {
  return MOLDE.test(alvo) || GERADO.test(alvo) || alvo.startsWith('/') || alvo.startsWith('~') || /^[A-Za-z]:[\\/]/.test(alvo)
    || /^\.?\/?(node_modules|\.git)\//.test(alvo);
}

function bases(arquivo, raiz) {
  const out = [path.dirname(arquivo)];
  let d = path.dirname(arquivo);
  while (d.startsWith(raiz) && d !== raiz) {
    if (fs.existsSync(path.join(d, 'SKILL.md'))) out.push(d);
    if (/^\[[^\]]+\] /.test(path.basename(d)) || ['.git', '.claude', 'AGENTS.md', 'CLAUDE.md'].some((m) => fs.existsSync(path.join(d, m)))) out.push(d);
    d = path.dirname(d);
  }
  out.push(raiz);
  return [...new Set(out)];
}

export function conferirArquivo(arquivo, raiz, existe = fs.existsSync) {
  const texto = fs.readFileSync(arquivo, 'utf8');
  const linhas = texto.split(/\r?\n/);
  const achados = [];
  let cerca = false;
  let comentario = false;
  let inicio = 0;
  if (linhas[0] === '---') { const fim = linhas.indexOf('---', 1); if (fim > 0) inicio = fim + 1; }
  const bs = bases(arquivo, raiz);
  for (let i = inicio; i < linhas.length; i++) {
    let linha = linhas[i];
    if (/^\s*(>\s*)?(```|~~~)/.test(linha)) { cerca = !cerca; continue; }
    if (cerca) continue;
    if (comentario) { if (linha.includes('-->')) { comentario = false; linha = linha.split('-->').pop(); } else continue; }
    linha = linha.replace(/<!--.*?-->/g, '');
    if (linha.includes('<!--')) { comentario = true; linha = linha.split('<!--')[0]; }
    if (CONDICIONAL.test(linha)) continue;
    const cria = CRIACAO.test(linha);
    for (const c of candidatosDaLinha(linha)) {
      if (descartar(c.alvo) || (cria && c.tipo === 'crase')) continue;
      const limpo = c.alvo.replace(/\/+$/, '');
      if (bs.some((b) => existe(path.join(b, limpo)))) continue;
      if (c.tipo === 'crase' && !bs.some((b) => existe(path.join(b, path.dirname(limpo))) && path.dirname(limpo) !== '.')) continue;
      achados.push({ arquivo: path.relative(raiz, arquivo).replace(/\\/g, '/'), linha: i + 1, tipo: c.tipo, alvo: c.alvo });
    }
  }
  return achados;
}

export function arquivosDeRegra(raiz) {
  const saida = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z', '--', ':(glob)**/CLAUDE.md', ':(glob)**/AGENTS.md', ':(glob)MAESTRO/*.md', ':(glob)**/SKILL.md'], { cwd: raiz, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return saida.split('\0').filter(Boolean).filter((f) => !/(^|\/)(node_modules|vendor)\//.test(f)).map((f) => path.join(raiz, f));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // A raiz é a do repositório onde o comando roda, para a ferramenta servir a qualquer projeto.
  const raiz = path.resolve(execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim());
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const lista = args.filter((a) => a !== '--json');
  const arquivos = lista.length ? lista.map((a) => path.resolve(a)) : arquivosDeRegra(raiz);
  const achados = arquivos.filter((a) => fs.existsSync(a)).flatMap((a) => conferirArquivo(a, raiz));
  if (json) console.log(JSON.stringify({ arquivos: arquivos.length, achados }, null, 1));
  else {
    for (const a of achados) console.error(`${a.arquivo}:${a.linha} — ${a.tipo === 'crase' ? '' : a.tipo + ' '}\`${a.alvo}\` não existe`);
    console.error(`${arquivos.length} arquivos de regra, ${achados.length} ponteiro(s) morto(s).`);
  }
  if (achados.length) process.exit(1);
}

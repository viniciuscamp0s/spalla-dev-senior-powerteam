#!/usr/bin/env node
// Confere o cabeçalho (frontmatter) dos SKILL.md: YAML estrito e descrição até 1024 caracteres.
// Por quê: valor sem aspas com "palavra: palavra" ou " #" quebra o YAML estrito, e agente de parser estrito
// (Codex, Cursor, Gemini, upload de skill no claude.ai) pula a skill em silêncio, sem erro nenhum.
// Ideia do tests/check.mjs do inkworks-skill (github.com/Moh4696/inkworks-skill, MIT). Sem IA e sem dependência.
// Uso: node ferramentas/conferir-skills.mjs [arquivo SKILL.md ...]   (sem argumento: todo SKILL.md do git deste repositório)
// Sai 1 se algum falhar. Ligue no seu pre-commit com só os SKILL.md que entram no commit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const LIMITE = 1024;

export function conferirCabecalho(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return ['sem cabeçalho --- no topo'];
  const erros = [];
  const chaves = {};
  const linhas = m[1].split(/\r?\n/);
  for (let i = 0; i < linhas.length; i++) {
    const k = linhas[i].match(/^([A-Za-z][\w-]*):(?:\s(.*))?$/);
    if (!k) continue; // linha de lista ou continuação: fora do escopo
    const [, chave, bruto = ''] = k;
    const v = bruto.trim();
    chaves[chave] = v;
    if (/^[>|][+-]?$/.test(v)) { // bloco: junta as linhas recuadas (> dobra com espaço, | mantém a quebra)
      const corpo = [];
      while (i + 1 < linhas.length && (/^\s+\S/.test(linhas[i + 1]) || linhas[i + 1].trim() === '')) corpo.push(linhas[++i].trim());
      chaves[chave] = corpo.join(v.startsWith('>') ? ' ' : '\n').trim();
      continue;
    }
    if (v === '') continue;
    if (v.startsWith('"')) {
      try { const s = JSON.parse(v); if (chave === 'description') chaves[chave] = s; } catch { erros.push(`${chave}: aspas duplas sem fechar ou com escape inválido`); }
      continue;
    }
    if (v.startsWith("'")) {
      if (!/^'(?:[^']|'')*'$/.test(v)) erros.push(`${chave}: aspas simples sem fechar`);
      else if (chave === 'description') chaves[chave] = v.slice(1, -1).replace(/''/g, "'");
      continue;
    }
    if (/^[[{&*!%@`]/.test(v)) erros.push(`${chave}: começa com caractere especial do YAML (${v[0]}); ponha entre aspas`);
    if (/:\s/.test(v)) erros.push(`${chave}: tem "palavra: palavra" sem aspas (quebra o YAML estrito); ponha o valor entre aspas duplas`);
    if (/\s#/.test(v)) erros.push(`${chave}: tem " #" sem aspas (vira comentário); ponha entre aspas`);
  }
  if (!chaves.name) erros.push('falta name');
  if (!chaves.description) erros.push('falta description');
  else if (chaves.description.length > LIMITE) erros.push(`description com ${chaves.description.length} caracteres (limite ${LIMITE})`);
  return erros;
}

function todas(raiz) {
  const out = [];
  const andar = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) andar(p);
      else if (e.name === 'SKILL.md') out.push(p);
    }
  };
  andar(raiz);
  return out;
}

function todasDoGit(raiz) {
  try {
    const s = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z', '--', ':(glob)**/SKILL.md'], { cwd: raiz, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    return s.split('\0').filter(Boolean).filter((f) => !/(^|\/)(node_modules|_wt-[^/]+)\//.test(f)).map((f) => path.join(raiz, f));
  } catch { return todas(path.join(raiz, 'skills')); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  // Sem argumento: todo SKILL.md do git, inclusive os de pastas de projeto (".claude/skills" e ".agents/skills"
  // aninhadas). Olhar só a pasta principal deixou 4 skills de projeto com o cabeçalho quebrado sem ninguém ver.
  const arquivos = process.argv.slice(2).length ? process.argv.slice(2) : todasDoGit(raiz);
  let ruins = 0;
  for (const a of arquivos) {
    if (!fs.existsSync(a)) continue; // apagado no commit
    const erros = conferirCabecalho(fs.readFileSync(a, 'utf8'));
    if (erros.length) { ruins++; console.error(`${a}\n  - ${erros.join('\n  - ')}`); }
  }
  if (ruins) { console.error(`\n${ruins} SKILL.md com cabeçalho inválido (regra em ferramentas/conferir-skills.mjs).`); process.exit(1); }
}

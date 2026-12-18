import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { amostrar, candidatos, linhasDoDiff, rodar } from './defeito-de-proposito.mjs';

const SCRIPT = fileURLToPath(new URL('./defeito-de-proposito.mjs', import.meta.url));
const comando = 'node teste.mjs';
const temporaria = () => mkdtempSync(join(tmpdir(), 'teste-defeito-'));

function projeto({ fraco = false, vermelho = false } = {}) {
  const pasta = temporaria();
  writeFileSync(join(pasta, 'alvo.mjs'), 'export const maior = (a, b) => a > b;\n');
  writeFileSync(join(pasta, 'teste.mjs'), `import assert from 'node:assert/strict';\nimport { maior } from './alvo.mjs';\nassert.equal(maior(2, 1), ${vermelho ? 'false' : 'true'});\n${fraco ? '' : 'assert.equal(maior(1, 1), false);\n'}`);
  return pasta;
}

function cli(pasta, extras = []) {
  return spawnSync(process.execPath, [SCRIPT, '--arquivo', join(pasta, 'alvo.mjs'), '--teste', comando, ...extras], { cwd: pasta, encoding: 'utf8' });
}

function git(pasta, ...args) {
  const r = spawnSync('git', ['-C', pasta, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

test('funções puras encontram somente código permitido e fazem amostra espalhada', () => {
  const texto = ['const a = x >= y && z < w; // q > r', '// x < y', 'const seta = (x) => x;', '/* a > b // ainda é bloco', ' * c < d */', 'return true;'].join('\n');
  assert.deepEqual(candidatos(texto).map(({ linha, antes, depois }) => [linha, antes, depois]), [
    [1, '>=', '>'], [1, '&&', '||'], [1, '<', '<='], [6, 'return true', 'return false'],
  ]);
  assert.deepEqual([...linhasDoDiff('@@ -1,2 +4,3 @@\n@@ -8 +10 @@\n@@ -12 +14,0 @@')], [4, 5, 6, 10]);
  assert.deepEqual(amostrar([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), [1, 5, 9]);
});

test('comando em laço infinito com timeout curto volta com status null', async () => {
  const r = await rodar(`"${process.execPath}" -e "while(true){}"`, process.cwd(), 100);
  assert.equal(r.status, null);
});

test('teste bom pega o defeito na cópia e mantém o original byte a byte', () => {
  const pasta = projeto(); const antes = readFileSync(join(pasta, 'alvo.mjs'));
  try {
    const r = cli(pasta, ['--copiar', pasta]);
    assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /1 plantados, 1 pegos, 0 sobreviveram/);
    assert.deepEqual(readFileSync(join(pasta, 'alvo.mjs')), antes);
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('teste fraco deixa sobrevivente e o arquivo testado é restaurado', () => {
  const pasta = projeto({ fraco: true }); const antes = readFileSync(join(pasta, 'alvo.mjs'));
  try {
    const r = cli(pasta);
    assert.equal(r.status, 1, r.stderr); assert.match(r.stdout, /alvo\.mjs:1  > => >=/);
    assert.deepEqual(readFileSync(join(pasta, 'alvo.mjs')), antes);
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('suíte que já está vermelha sai 2', () => {
  const pasta = projeto({ vermelho: true });
  try { const r = cli(pasta); assert.equal(r.status, 2); assert.match(r.stderr, /a suíte já está vermelha/); }
  finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('recusa rodar no lugar quando a raiz git tem a marca .sem-defeito-no-lugar', () => {
  const pasta = projeto();
  try { writeFileSync(join(pasta, '.sem-defeito-no-lugar'), ''); git(pasta, 'init'); const r = cli(pasta); assert.equal(r.status, 2); assert.match(r.stderr, /recusado.*--copiar/); }
  finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('--base planta somente na linha mudada', () => {
  const pasta = temporaria();
  try {
    git(pasta, 'init'); git(pasta, 'config', 'user.email', 'teste@example.com'); git(pasta, 'config', 'user.name', 'Teste');
    writeFileSync(join(pasta, 'alvo.mjs'), 'export const antiga = (a, b) => a > b;\nexport const nova = (a, b) => a >= b;\n');
    writeFileSync(join(pasta, 'teste.mjs'), "import assert from 'node:assert/strict';\nimport { antiga, nova } from './alvo.mjs';\nassert.equal(antiga(1, 1), false);\nassert.equal(nova(1, 1), false);\n");
    git(pasta, 'add', 'alvo.mjs'); git(pasta, 'commit', '-m', 'base');
    writeFileSync(join(pasta, 'alvo.mjs'), 'export const antiga = (a, b) => a > b;\nexport const nova = (a, b) => a > b;\n');
    const r = cli(pasta, ['--base', 'HEAD', '--copiar', pasta, '--json']);
    assert.equal(r.status, 0, r.stderr); const resultado = JSON.parse(r.stdout);
    assert.deepEqual({ plantados: resultado.plantados, candidatos: resultado.candidatos, pegos: resultado.pegos }, { plantados: 1, candidatos: 1, pegos: 1 });
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

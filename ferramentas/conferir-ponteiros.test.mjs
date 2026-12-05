// Teste do conferidor de ponteiros (ferramentas/conferir-ponteiros.mjs). Rodar: node --test ferramentas/conferir-ponteiros.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { candidatosDaLinha, conferirArquivo } from './conferir-ponteiros.mjs';

function arvore(arquivos) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ponteiros-'));
  for (const [rel, txt] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(raiz, rel)), { recursive: true });
    fs.writeFileSync(path.join(raiz, rel), txt);
  }
  return raiz;
}

test('caminho com espaço "[OS] ..." vira um candidato só (com etiqueta entre colchetes)', () => {
  const c = candidatosDaLinha('Casa: `[APP] Meu Projeto/engenharia/padrao.md`, seção 2.');
  assert.deepEqual(c.map((x) => x.alvo), ['[APP] Meu Projeto/engenharia/padrao.md']);
});

test('comando entre crases: só o token que é caminho, sem o :linha', () => {
  const c = candidatosDaLinha('Rode `node ferramentas/x.mjs --check` e veja `lib/a.ts:12`.');
  assert.deepEqual(c.map((x) => x.alvo), ['ferramentas/x.mjs', 'lib/a.ts']);
});

test('link e @include contam; endereço web e âncora não', () => {
  const c = candidatosDaLinha('[a](docs/a.md#x) [b](https://x.dev/b.md) [c](#topo)');
  assert.deepEqual(c.map((x) => [x.tipo, x.alvo]), [['link', 'docs/a.md']]);
  assert.deepEqual(candidatosDaLinha('@MAESTRO/regra.md').map((x) => x.tipo), ['include']);
});

test('acha o morto e respeita o que existe, o molde, o condicional, a criação e o bloco de código', () => {
  const raiz = arvore({
    'MAESTRO/existe.md': '#',
    'tools/ok.mjs': '',
    '[APP] Proj/marca/logo.png': '',
    'CLAUDE.md': [
      '@MAESTRO/existe.md',
      '@MAESTRO/sumiu.md',
      'Rode `node tools/ok.mjs` e `node tools/fantasma.mjs`.',
      'Veja [guia](MAESTRO/nao.md) e `[APP] Proj/marca/guia.md`.',
      'Molde: `tools/AAAA-MM-DD.md` e `tools/<slug>.mjs`.',
      'Se existir, leia `tools/opcional.md`.',
      'Preencher `tools/novo.md` com o briefing.',
      'Outro repositório: `lib/crm/x.ts`.',
      '```',
      '`tools/no-bloco.mjs`',
      '```',
      '<!-- `tools/comentario.mjs` -->',
    ].join('\n'),
  });
  const achados = conferirArquivo(path.join(raiz, 'CLAUDE.md'), raiz).map((a) => `${a.linha} ${a.alvo}`);
  assert.deepEqual(achados, ['2 MAESTRO/sumiu.md', '3 tools/fantasma.mjs', '4 MAESTRO/nao.md', '4 [APP] Proj/marca/guia.md']);
});

test('skill resolve pela própria pasta e pela raiz do projeto (pasta com .claude/)', () => {
  const raiz = arvore({
    'kit/.claude/skills/s/SKILL.md': '---\nname: s\ndescription: d\n---\nLeia `references/r.md` e `marca/marca.json`.\n',
    'kit/.claude/skills/s/references/r.md': '',
    'kit/marca/marca.json': '{}',
  });
  assert.deepEqual(conferirArquivo(path.join(raiz, 'kit/.claude/skills/s/SKILL.md'), raiz), []);
});

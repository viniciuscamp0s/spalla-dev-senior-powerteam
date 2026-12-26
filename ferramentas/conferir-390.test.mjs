// Teste da conferência a 390 px (ferramentas/conferir-390.mjs): decisão pura, argumentos e uma volta real no Edge.
// Rodar: node --test ferramentas/conferir-390.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { achados, achadosRolagem, conferir, lerArgumentos } from './conferir-390.mjs';

const limpa = { innerWidth: 390, docScrollWidth: 390, bodyScrollWidth: 390, cortados: [], vazando: [], alvos: [], numeros: [] };
const tipos = (l) => l.map((a) => a.tipo);

test('achados: rolagem horizontal, alvo, número e texto cortado', () => {
  assert.deepEqual(achados(limpa, { largura: 390 }), []);
  assert.deepEqual(tipos(achados({ ...limpa, docScrollWidth: 600 }, { largura: 390 })), ['rolagem-horizontal']);
  const pequeno = { ...limpa, alvos: [{ seletor: 'a', texto: 'x', largura: 40, altura: 40 }] };
  assert.deepEqual(tipos(achados(pequeno, { largura: 390 })), ['alvo-pequeno']);
  assert.deepEqual(achados(pequeno, { largura: 1440 }), []);
  assert.deepEqual(achados({ ...limpa, alvos: [{ seletor: 'a', texto: 'x', largura: 44, altura: 44 }] }, { largura: 390 }), []);
  assert.deepEqual(tipos(achados({ ...limpa, numeros: [{ seletor: 'span', trecho: 'R$ 1', linhas: 2 }] }, { largura: 390 })), ['numero-partido']);
  assert.deepEqual(tipos(achados({ ...limpa, cortados: [{ seletor: 'p', texto: 't', scrollWidth: 500, clientWidth: 300, overflowX: 'hidden' }] }, { largura: 390 })), ['texto-cortado']);
  assert.deepEqual(tipos(achados({ ...limpa, vazando: [{ seletor: 'p', texto: 't', direita: 600 }] }, { largura: 390 })), ['texto-cortado']);
});

test('avisos (não reprovam): 100vh só no celular e imagem sem medida em toda largura', () => {
  const m = { ...limpa, vh: [{ seletor: '.hero' }], semMedida: [{ seletor: 'img', src: 'foto.jpg' }] };
  const l390 = achados(m, { largura: 390 });
  assert.deepEqual(tipos(l390), ['altura-100vh', 'imagem-sem-medida']);
  assert.ok(l390.every((a) => a.gravidade === 'aviso'));
  assert.deepEqual(tipos(achados(m, { largura: 1440 })), ['imagem-sem-medida']);
});

test('avisos (não reprovam): fonte pequena só no celular, recurso e JavaScript em toda largura', () => {
  const m = {
    ...limpa,
    vh: [{ seletor: '.hero' }],
    semMedida: [{ seletor: 'img', src: 'foto.jpg' }],
    camposPequenos: [{ seletor: 'input', tamanho: 12 }],
    recursosFalhos: [{ url: 'https://exemplo.com/sumiu.png', motivo: 'status 404', tipo: 'image' }],
    errosJs: ['Error: falha-proposital'],
  };
  const l390 = achados(m, { largura: 390 });
  assert.deepEqual(tipos(l390), ['altura-100vh', 'imagem-sem-medida', 'campo-fonte-pequena', 'recurso-falhou', 'erro-javascript']);
  assert.ok(l390.every((a) => a.gravidade === 'aviso'));
  assert.deepEqual(tipos(achados(m, { largura: 1440 })), ['imagem-sem-medida', 'recurso-falhou', 'erro-javascript']);
  assert.deepEqual(achados(limpa, { largura: 390 }), []);
});

test('aviso deslocamento-layout: só acima de 0,1, em toda largura, e nunca reprova', () => {
  const d = { cls: 0.24, elementos: [{ seletor: 'main.conteudo', valor: 0.24 }] };
  for (const largura of [390, 1440]) {
    const l = achados({ ...limpa, deslocamento: d }, { largura });
    assert.deepEqual(tipos(l), ['deslocamento-layout']);
    assert.equal(l[0].gravidade, 'aviso');
    assert.equal(l[0].onde, 'main.conteudo');
    assert.match(l[0].detalhe, /CLS 0\.24/);
  }
  assert.equal(achados({ ...limpa, deslocamento: { cls: 0.24, elementos: [] } }, { largura: 390 })[0].onde, 'documento');
  assert.deepEqual(achados({ ...limpa, deslocamento: { cls: 0.1, elementos: [] } }, { largura: 390 }), []);
  assert.deepEqual(achados({ ...limpa, deslocamento: { cls: null, elementos: [] } }, { largura: 390 }), []);
});

test('aviso contraste-baixo: diz a razão, as cores e quantos textos, e nunca reprova', () => {
  const contraste = [{ razao: 3.7, minimo: 4.5, cor: 'rgb(169, 112, 26)', fundo: 'rgb(247, 243, 236)', texto: 'Como é diferente', textos: 4 }];
  const l = achados({ ...limpa, contraste }, { largura: 390 });
  assert.deepEqual(l, [{ tipo: 'contraste-baixo', gravidade: 'aviso', detalhe: 'contraste 3.7 (mínimo 4.5): rgb(169, 112, 26) sobre rgb(247, 243, 236), em 4 texto(s)', onde: 'Como é diferente', total: 1 }]);
});

test('achados: no máximo 15 por tipo, com o total', () => {
  const alvos = Array.from({ length: 20 }, (_, i) => ({ seletor: `a${i}`, texto: '', largura: 10, altura: 10 }));
  const r = achados({ ...limpa, alvos }, { largura: 390 });
  assert.equal(r.length, 15);
  assert.equal(r[0].total, 20);
});

test('lerArgumentos: url, cookies, senha por variável e esquemas recusados', () => {
  const a = lerArgumentos(['https://exemplo.com/x', '--cookie', 'a=1', '--cookie', 'b=2=3', '--senha-env', 'MINHA', '--login', 'https://exemplo.com/l', '--email', 'pessoa@example.com', '--saida', 'pasta', '--espera', '200']);
  assert.equal(a.url, 'https://exemplo.com/x');
  assert.deepEqual(a.cookies, [{ nome: 'a', valor: '1' }, { nome: 'b', valor: '2=3' }]);
  assert.equal(a.senhaEnv, 'MINHA');
  assert.equal(a.saida, 'pasta');
  assert.equal(a.espera, 200);
  assert.throws(() => lerArgumentos(['file:///c:/x.html']), /http/);
  assert.throws(() => lerArgumentos(['javascript:alert(1)']), /http/);
  assert.throws(() => lerArgumentos(['https://exemplo.com', '--senha', 'abc']), /--senha-env/);
  assert.throws(() => lerArgumentos(['https://exemplo.com', '--login', 'https://exemplo.com/l']), /--email/);
  assert.equal(lerArgumentos(['--help']).ajuda, true);
});

test('achadosRolagem: cena travada, rolagem horizontal no meio, fonte e rolagem parada', () => {
  const p = (pct, scrollY, hash, extra = {}) => ({ pct, scrollY, hash, innerWidth: 390, docScrollWidth: 390, fontesComErro: [], ...extra });
  assert.deepEqual(achadosRolagem([p(0, 0, 'a'), p(50, 900, 'b'), p(100, 1800, 'c')]), []);
  const r = achadosRolagem([p(0, 0, 'a'), p(50, 900, 'a'), p(100, 1800, 'c', { docScrollWidth: 520, fontesComErro: ['Inter'] })]);
  assert.deepEqual(tipos(r), ['cena-travada', 'rolagem-horizontal-no-meio', 'fonte-falhou']);
  assert.match(r[0].detalhe, /0% a 50%/);
  assert.deepEqual(tipos(achadosRolagem([p(0, 0, 'a'), p(50, 0, 'a'), p(100, 0, 'a')])), ['rolagem-nao-andou']);
  assert.deepEqual(achadosRolagem([p(0, 0, 'a', { docScrollWidth: 520 })]), [], 'só no topo: já é a rolagem-horizontal da medição parada');
});

test('lerArgumentos: --rolagem com e sem número', () => {
  assert.equal(lerArgumentos(['https://exemplo.com']).rolagem, 0);
  assert.equal(lerArgumentos(['https://exemplo.com', '--rolagem']).rolagem, 10);
  assert.equal(lerArgumentos(['https://exemplo.com', '--rolagem', '4', '--espera', '100']).rolagem, 4);
  assert.throws(() => lerArgumentos(['https://exemplo.com', '--rolagem', '1']), /2 a 40/);
});

const NAVEGADOR = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((c) => fs.existsSync(c));

const IMG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="red"/></svg>')}`;
const CABECA = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font:16px sans-serif}</style></head><body>';
const RUIM = `${CABECA}<div style="width:600px;background:#eee">Largura fixa de seiscentos pixels</div><a href="#" style="display:block;width:20px;height:20px;background:#00f"></a><span style="display:inline-block;width:40px">R$ 1.234,56</span><style>.hero{height:100vh;background:#ddd}.fixa{height:30px}</style><div class="hero">Hero</div><img class="solta" src="${IMG}"><img class="fixa" src="${IMG}"></body></html>`;
const ALTA = (corpo) => `${CABECA}${corpo}${Array.from({ length: 8 }, (_, i) => `<section style="height:600px;background:hsl(${i * 40},60%,60%)"><h2>Seção ${i + 1}</h2></section>`).join('')}</body></html>`;
const BOA = `${CABECA}<h1>Tela limpa</h1><button style="width:120px;height:48px">Entrar</button></body></html>`;
// Texto que enche a janela nas duas larguras e uma faixa de 400 px que entra no topo 900 ms depois (já pintada: deslocamento antes da primeira pintura não conta): CLS bem acima de 0,1.
const PULA = `${CABECA}<p style="font-size:24px">${'Texto da página que será empurrado. '.repeat(100)}</p><script>setTimeout(() => { const d = document.createElement('div'); d.style.height = '400px'; document.body.prepend(d); }, 900)</script></body></html>`;
const QUEBRADA = `${CABECA}<input style="font-size:12px;width:200px;height:48px"><img src="/sumiu.png" width="10" height="10" alt=""><script>throw new Error('falha-proposital')</script></body></html>`;
// Três textos ruins (dois do mesmo par) e, em seguida, tudo o que NÃO pode virar aviso.
const CONTRASTE = `${CABECA}<p style="color:#a9701a;background:#f7f3ec;font-size:12px">ruim um</p><p style="color:#a9701a;background:#f7f3ec;font-size:12px;opacity:0">ruim dois</p><p style="color:#fff;background:#35cc74;font-size:30px">ruim grande</p>
<p style="color:#a9701a;background:#f7f3ec;font-size:30px">grande passa</p><p style="color:#111">preto passa</p>
<div style="background:linear-gradient(#111,#222)"><p style="color:#fff">sobre gradiente</p></div>
<div style="position:relative"><div style="position:absolute;inset:0;background:#111"></div><p style="position:relative;color:#fff">sobre camada</p></div>
<div style="background:rgba(0,0,0,.8)"><p style="color:#fff">sobre transparência</p></div>
<p aria-hidden="true" style="color:#eee">enfeite</p></body></html>`;

test('ponta a ponta no navegador real', { timeout: 120_000 }, async (t) => {
  if (!NAVEGADOR) return t.skip('sem Edge nem Chrome');
  const servidor = http.createServer((req, res) => {
    if (req.url.startsWith('/sumiu.png')) { res.writeHead(404); res.end(); return; }
    if (req.url.startsWith('/favicon.ico')) { res.writeHead(204); res.end(); return; }
    res.setHeader('content-type', 'text/html; charset=utf-8');
    if (req.url.startsWith('/travada')) res.end(ALTA('<div style="position:fixed;inset:0;background:#111;z-index:9"></div>'));
    else if (req.url.startsWith('/rola')) res.end(ALTA(''));
    else if (req.url.startsWith('/quebrada')) res.end(QUEBRADA);
    else if (req.url.startsWith('/pula')) res.end(PULA);
    else if (req.url.startsWith('/contraste')) res.end(CONTRASTE);
    else res.end(req.url.startsWith('/ok') ? BOA : RUIM);
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'c390-teste-'));
    const ruim = await conferir({ url: `${base}/`, saida, espera: 200 });
    const por = (l, tema) => ruim.relatorio.rodadas.find((r) => r.largura === l && r.tema === tema);
    for (const tema of ['claro', 'escuro']) {
      const t390 = tipos(por(390, tema).achados);
      for (const tipo of ['rolagem-horizontal', 'texto-cortado', 'alvo-pequeno', 'numero-partido']) assert.ok(t390.includes(tipo), `${tipo} a 390 ${tema}: ${t390}`);
      assert.ok(!tipos(por(1440, tema).achados).includes('alvo-pequeno'));
      // Avisos: o hero em 100vh só no celular; das duas imagens, só a que o CSS não reserva altura.
      const avisos = (l) => por(l, tema).achados.filter((a) => a.gravidade === 'aviso');
      assert.deepEqual(avisos(390).map((a) => `${a.tipo} ${a.onde.split(':')[0]}`), ['altura-100vh .hero', 'imagem-sem-medida img.solta']);
      assert.deepEqual(avisos(1440).map((a) => a.tipo), ['imagem-sem-medida']);
    }
    for (const f of ['390-claro', '390-escuro', '1440-claro', '1440-escuro']) assert.ok(fs.existsSync(path.join(saida, `${f}.png`)), f);
    assert.ok(!/senha/i.test(fs.readFileSync(path.join(saida, 'relatorio.json'), 'utf8')));
    const ok = await conferir({ url: `${base}/ok`, saida: fs.mkdtempSync(path.join(os.tmpdir(), 'c390-teste-')), espera: 200 });
    assert.equal(ok.totalAchados, 0, JSON.stringify(ok.relatorio.rodadas.map((r) => r.achados)));
    assert.ok(ok.relatorio.rodadas.every((r) => r.achados.length === 0), JSON.stringify(ok.relatorio.rodadas.map((r) => r.achados)));
    const quebrada = await conferir({ url: `${base}/quebrada`, saida: fs.mkdtempSync(path.join(os.tmpdir(), 'c390-teste-')), espera: 200 });
    for (const rodada of quebrada.relatorio.rodadas) {
      const avisos = rodada.achados.filter((a) => a.gravidade === 'aviso');
      const tiposAvisos = tipos(avisos);
      if (rodada.largura === 390) assert.ok(tiposAvisos.includes('campo-fonte-pequena'), `${rodada.tema}: ${tiposAvisos}`);
      else assert.ok(!tiposAvisos.includes('campo-fonte-pequena'), `${rodada.tema}: ${tiposAvisos}`);
      const recurso = avisos.find((a) => a.tipo === 'recurso-falhou');
      assert.match(recurso?.detalhe ?? '', /status 404.*sumiu\.png/);
      assert.match(avisos.find((a) => a.tipo === 'erro-javascript')?.detalhe ?? '', /falha-proposital/);
    }
    assert.equal(quebrada.totalAchados, 0, JSON.stringify(quebrada.relatorio.rodadas.map((r) => r.achados)));
    const travada = await conferir({ url: `${base}/travada`, saida: fs.mkdtempSync(path.join(os.tmpdir(), 'c390-teste-')), espera: 200, rolagem: 3 });
    for (const r of travada.relatorio.rodadas) assert.ok(tipos(r.achados).includes('cena-travada'), `${r.largura} ${r.tema}: ${tipos(r.achados)}`);
    const rola = await conferir({ url: `${base}/rola`, saida: fs.mkdtempSync(path.join(os.tmpdir(), 'c390-teste-')), espera: 200, rolagem: 3 });
    assert.equal(rola.totalAchados, 0, JSON.stringify(rola.relatorio.rodadas.map((r) => r.achados)));
    assert.equal(rola.relatorio.rodadas[0].paradas.length, 4);
    const pula = await conferir({ url: `${base}/pula`, saida: fs.mkdtempSync(path.join(os.tmpdir(), 'c390-teste-')), espera: 2000 });
    for (const r of pula.relatorio.rodadas) assert.ok(tipos(r.achados).includes('deslocamento-layout'), `${r.largura} ${r.tema}: ${tipos(r.achados)}`);
    assert.equal(pula.totalAchados, 0, JSON.stringify(pula.relatorio.rodadas.map((r) => r.achados)));
    const cont = await conferir({ url: `${base}/contraste`, saida, espera: 200 });
    for (const r of cont.relatorio.rodadas) {
      const c = r.achados.filter((a) => a.tipo === 'contraste-baixo').map((a) => `${a.onde}|${a.detalhe}`);
      assert.deepEqual(c, ['ruim grande|contraste 2 (mínimo 3): rgb(255, 255, 255) sobre rgb(53, 204, 116), em 1 texto(s)', 'ruim um|contraste 3.7 (mínimo 4.5): rgb(169, 112, 26) sobre rgb(247, 243, 236), em 2 texto(s)']);
    }
  } finally {
    servidor.close();
  }
});

// CONFERÊNCIA DE TELA A 390 PX — sem IA e sem dependência (02/12/2026). Dirige o Microsoft Edge (ou o Chrome) pelo
// Chrome DevTools Protocol, com o WebSocket global do Node, e mede a tela em 4 rodadas: 390 e 1440 de largura,
// claro e escuro. Acusa rolagem horizontal, texto cortado, alvo de toque abaixo de 44 px (só no celular) e número
// partido em duas linhas. Por quê: a conferência a 390 px
// feita à mão gastava respostas da sessão e deixava defeito passar.
// Uso: node ferramentas/conferir-390.mjs <url> [--login <urlDoLogin> --email <email> --senha-env <VARIAVEL>]
//        [--cookie nome=valor]... [--saida <pasta>] [--espera <ms>] [--navegador <exe>]
// Saída: <saida>/relatorio.json, um PNG por rodada e um resumo no terminal. Exit 0 sem achado, 1 com achado, 2 erro.
// A senha só vem por variável de ambiente (--senha-env) e nunca é impressa nem gravada. Teste: ferramentas/conferir-390.test.mjs
// --rolagem [n]: página animada por rolagem (LP com GSAP/ScrollTrigger, Lenis, scroll-world)
// é conferida também em n+1 paradas de 0 a 100% da altura (padrão 10, ou seja 11 paradas), com um print por parada:
// acusa cena travada (a rolagem andou e a tela ficou idêntica: cena fixada que não anima, preloader que não sai),
// rolagem horizontal que só aparece no meio da página e fonte que falhou ao carregar. Ideia do scrollshot.mjs do
// scrolltide/ai-studio-skill (MIT), reescrita do zero aqui; crédito no CREDITOS.md.
// Avisos: campo com fonte abaixo de 16 px no celular, recurso que não carregou e
// erro de JavaScript na carga. Ideia das checagens A-08, E-07 e E-09 do unprompted v4 (mocasus/unprompted, MIT), reescrita aqui.
// Aviso de deslocamento de layout medido (CLS > 0,1), que não reprova. Ideia da skill fix-layout-shift de
// emilkowalski/skills (MIT), reescrita aqui; crédito no CREDITOS.md.
// Aviso de contraste do texto abaixo do WCAG AA, medido com o fundo que o navegador pintou. Fundo que não dá para saber
// (imagem, gradiente, transparência) não vira aviso: um detector estático, que lê só o código, acusava "branco sobre branco"
// em 18 textos de cada página conferida, todos alarme falso. Ideia da regra low-contrast do impeccable (pbakaus/impeccable,
// Apache-2.0), reescrita aqui; crédito no CREDITOS.md.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const NAVEGADORES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
const LIMITE_POR_TIPO = 15;
const RODADAS = [
  { largura: 390, altura: 844, mobile: true, fator: 2 },
  { largura: 1440, altura: 900, mobile: false, fator: 1 },
];
const TEMAS = ['claro', 'escuro'];

export const USO = `Uso: node ferramentas/conferir-390.mjs <url> [--login <urlDoLogin> --email <email> --senha-env <VARIAVEL>]
       [--cookie nome=valor]... [--saida <pasta>] [--espera <ms>] [--navegador <exe>] [--rolagem [paradas]]
Mede a tela a 390 e 1440 px, em claro e escuro: rolagem horizontal, texto cortado, alvo de toque < 44 px (celular) e número partido.
A senha só vem por variável de ambiente (--senha-env). --rolagem confere também de 0 a 100% da rolagem (padrão 10 intervalos): cena travada, rolagem horizontal no meio e fonte que falhou.
Avisos: fonte pequena em campo no celular, recurso que não carregou, erro de JavaScript na carga, deslocamento de layout (CLS acima de 0,1) e contraste de texto abaixo do WCAG AA.
Exit 0 sem achado, 1 com achado, 2 erro de uso ou de ambiente.`;

export function lerArgumentos(argv) {
  const a = { url: null, login: null, email: null, senhaEnv: null, cookies: [], saida: null, espera: 1500, navegador: null, rolagem: 0, ajuda: false };
  const valor = (i, nome) => {
    if (i + 1 >= argv.length) throw new Error(`${nome} pede um valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--help' || x === '-h') a.ajuda = true;
    else if (x === '--senha' || x.startsWith('--senha=')) throw new Error('senha direta no argumento não é aceita: use --senha-env <NOME_DA_VARIAVEL>');
    else if (x === '--login') a.login = valor(i++, x);
    else if (x === '--email') a.email = valor(i++, x);
    else if (x === '--senha-env') a.senhaEnv = valor(i++, x);
    else if (x === '--saida') a.saida = valor(i++, x);
    else if (x === '--navegador') a.navegador = valor(i++, x);
    else if (x === '--rolagem') {
      const prox = argv[i + 1];
      if (prox !== undefined && /^\d+$/.test(prox)) { a.rolagem = Number(prox); i++; } else a.rolagem = 10;
      if (a.rolagem < 2 || a.rolagem > 40) throw new Error('--rolagem pede de 2 a 40 intervalos');
    }
    else if (x === '--espera') {
      a.espera = Number(valor(i++, x));
      if (!Number.isFinite(a.espera) || a.espera < 0) throw new Error('--espera pede um número de milissegundos');
    } else if (x === '--cookie') {
      const c = valor(i++, x);
      const p = c.indexOf('=');
      if (p < 1) throw new Error('--cookie pede nome=valor');
      a.cookies.push({ nome: c.slice(0, p), valor: c.slice(p + 1) });
    } else if (x.startsWith('--')) throw new Error(`opção desconhecida: ${x}`);
    else if (!a.url) a.url = x;
    else throw new Error(`argumento a mais: ${x}`);
  }
  if (a.ajuda) return a;
  if (!a.url) throw new Error('falta a url');
  for (const [nome, u] of [['url', a.url], ['--login', a.login]]) {
    if (!u) continue;
    let p;
    try { p = new URL(u); } catch { throw new Error(`${nome} não é uma url válida`); }
    if (p.protocol !== 'http:' && p.protocol !== 'https:') throw new Error(`${nome}: só http: e https: são aceitos`);
  }
  if (a.login && (!a.email || !a.senhaEnv)) throw new Error('--login pede --email e --senha-env');
  return a;
}

// Roda dentro da página (serializada por toString): devolve só medidas brutas, sem decisão.
// larg = a largura emulada: no modo celular o navegador alarga o innerWidth até o conteúdo que estoura, então ele não serve de régua.
function medirNaPagina(larg) {
  const cs = (el) => getComputedStyle(el);
  const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${CSS.escape(el.id)}`;
    else {
      const c = [...el.classList].slice(0, 2);
      if (c.length) s += `.${c.map((x) => CSS.escape(x)).join('.')}`;
    }
    if (el.parentElement) s += `:nth-child(${[...el.parentElement.children].indexOf(el) + 1})`;
    return s.slice(0, 80);
  };
  const visivel = (el) => {
    const r = el.getBoundingClientRect();
    const c = cs(el);
    return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && c.opacity !== '0';
  };
  const textoProprio = (el) => norm([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
  const emRolagem = (el) => {
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const o = cs(p).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
    }
    return false;
  };
  const todos = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT', 'STYLE', 'NOSCRIPT', 'HEAD'].includes(el.tagName));
  const cortados = [];
  const vazando = [];
  for (const el of todos) {
    const t = textoProprio(el);
    if (!t || !visivel(el)) continue;
    const c = cs(el);
    if (c.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 2 && c.textOverflow !== 'ellipsis' && !emRolagem(el)) {
      cortados.push({ seletor: sel(el), texto: t.slice(0, 60), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, overflowX: c.overflowX });
    }
    const direita = el.getBoundingClientRect().right;
    if (direita > larg + 1 && !emRolagem(el)) vazando.push({ seletor: sel(el), texto: t.slice(0, 60), direita: Math.round(direita) });
  }
  const alvos = [];
  for (const el of document.querySelectorAll('a[href], button, input, select, textarea, [role=button], [onclick], summary')) {
    if (el.tagName === 'INPUT' && el.type === 'hidden') continue;
    if (!visivel(el)) continue;
    if (el.tagName === 'A' && cs(el).display === 'inline' && el.parentElement
      && [...el.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect();
    alvos.push({ seletor: sel(el), texto: norm(el.textContent || el.value || el.getAttribute('aria-label')).slice(0, 60), largura: Math.round(r.width), altura: Math.round(r.height) });
  }
  const numeros = [];
  const re = /R\$\s*\d[\d.,]*|\d[\d.,]*\s?(?:%|kWh|kW|kWp|mil|m²|km|h)?/g;
  const andador = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = andador.nextNode(); n; n = andador.nextNode()) {
    const pai = n.parentElement;
    if (!pai || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(pai.tagName) || !visivel(pai)) continue;
    for (const m of n.textContent.matchAll(re)) {
      const trecho = m[0].trim();
      if (trecho.length < 3) continue;
      const rg = document.createRange();
      rg.setStart(n, m.index);
      rg.setEnd(n, m.index + m[0].length);
      const tops = [...rg.getClientRects()].filter((r) => r.width > 0).map((r) => r.top);
      if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 4) numeros.push({ seletor: sel(pai), trecho: trecho.slice(0, 40), linhas: new Set(tops.map((t) => Math.round(t / 4))).size });
    }
  }
  // Avisos, que não reprovam a página (ideia das regras SLOP-MOB-002 e SLOP-VIT-001 do unprompted, github.com/mocasus/unprompted,
  // MIT, reescritas aqui): altura em 100vh corta o fim da tela no celular (a barra do navegador come a diferença;
  // o certo é 100dvh/100svh) e imagem sem medida reservada faz a página pular enquanto carrega.
  const vh = [];
  const andarRegras = (regras) => {
    for (const r of regras) {
      if (r.cssRules && !r.selectorText) { andarRegras(r.cssRules); continue; }
      if (!r.style || !r.selectorText) continue;
      if (!/(^|[^\w.])100vh\b/.test(`${r.style.height} ${r.style.minHeight}`)) continue;
      try { const el = document.querySelector(r.selectorText); if (el && visivel(el)) vh.push({ seletor: r.selectorText.slice(0, 80) }); } catch { /* seletor que o querySelector não aceita */ }
    }
  };
  for (const folha of document.styleSheets) { try { andarRegras(folha.cssRules); } catch { /* folha de outro domínio */ } }
  // A altura está reservada se uma cópia da imagem, sem o arquivo, já ocupa altura no mesmo lugar (CSS com height fixo).
  const reservada = (img) => {
    const c = img.cloneNode(false);
    c.removeAttribute('src'); c.removeAttribute('srcset'); c.alt = '';
    img.parentNode.insertBefore(c, img);
    const h = c.getBoundingClientRect().height;
    c.remove();
    return h >= 2;
  };
  const vistos = new Set();
  const semMedida = [...document.images].filter((img) => visivel(img) && !(img.getAttribute('width') && img.getAttribute('height'))
    && cs(img).aspectRatio === 'auto' && !reservada(img))
    .map((img) => ({ seletor: sel(img), src: String(img.currentSrc || img.src).split('/').pop().split('?')[0].slice(0, 60) }))
    .filter((i) => !vistos.has(i.src) && vistos.add(i.src));
  const camposPequenos = [];
  const tiposIgnorados = new Set(['hidden', 'checkbox', 'radio', 'range', 'color', 'file', 'submit', 'button', 'image', 'reset']);
  for (const el of document.querySelectorAll('input, textarea, select')) {
    if (!visivel(el) || (el.tagName === 'INPUT' && tiposIgnorados.has(el.type))) continue;
    const tamanho = parseFloat(cs(el).fontSize);
    if (tamanho < 16) camposPequenos.push({ seletor: sel(el), tamanho: Math.round(tamanho * 10) / 10 });
  }
  return {
    innerWidth: larg, docScrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth,
    cortados, vazando, alvos, numeros, vh, semMedida, camposPequenos,
  };
}

// Roda dentro da página (serializada por toString): soma o deslocamento de layout (CLS) que já aconteceu, sem decisão.
// Devolve Promise: o observador só entrega as entradas já ocorridas depois de um instante.
function medirDeslocamentoNaPagina() {
  if (!PerformanceObserver.supportedEntryTypes?.includes('layout-shift')) return Promise.resolve({ cls: null, elementos: [] });
  // sel é cópia da de medirNaPagina: a função é serializada sozinha e não enxerga o resto do arquivo.
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${CSS.escape(el.id)}`;
    else {
      const c = [...el.classList].slice(0, 2);
      if (c.length) s += `.${c.map((x) => CSS.escape(x)).join('.')}`;
    }
    if (el.parentElement) s += `:nth-child(${[...el.parentElement.children].indexOf(el) + 1})`;
    return s.slice(0, 80);
  };
  const arredondar = (n) => Math.round(n * 1000) / 1000;
  return new Promise((ok) => {
    const entradas = [];
    const obs = new PerformanceObserver((lista) => entradas.push(...lista.getEntries()));
    obs.observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => {
      obs.disconnect();
      const validas = entradas.filter((e) => !e.hadRecentInput);
      const por = new Map();
      for (const e of validas) {
        for (const s of e.sources ?? []) {
          if (!(s.node instanceof Element)) continue;
          const k = sel(s.node);
          por.set(k, (por.get(k) ?? 0) + e.value);
        }
      }
      ok({
        cls: arredondar(validas.reduce((n, e) => n + e.value, 0)),
        elementos: [...por].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([seletor, valor]) => ({ seletor, valor: arredondar(valor) })),
      });
    }, 300);
  });
}

// Roda dentro da página (serializada por toString): texto com contraste abaixo do WCAG AA, agrupado por par de cores.
function medirContrasteNaPagina() {
  const cor = (c) => {
    const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(c);
    return m && { rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] };
  };
  const luz = (c) => c.rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cruza = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  // null = não dá para saber o que está atrás do texto.
  const fundo = (el) => {
    const r = el.getBoundingClientRect();
    for (let p = el; p; p = p.parentElement) {
      const c = getComputedStyle(p);
      // Opacidade 0 é bloco à espera da animação de entrada: conta como visível.
      if ((+c.opacity > 0 && +c.opacity < 1) || c.backgroundImage !== 'none' || c.mixBlendMode !== 'normal') return null;
      if (['::before', '::after'].some((x) => { const s = getComputedStyle(p, x); return s.content !== 'none' && s.content !== 'normal' && s.position === 'absolute' && (s.backgroundImage !== 'none' || cor(s.backgroundColor)?.a !== 0); })) return null;
      if ([...p.children].some((f) => !f.contains(el) && ['absolute', 'fixed'].includes(getComputedStyle(f).position) && cruza(f.getBoundingClientRect(), r))) return null;
      if ([...p.querySelectorAll('img, video, canvas')].some((m) => cruza(m.getBoundingClientRect(), r))) return null;
      const f = cor(c.backgroundColor);
      if (!f || (f.a > 0 && f.a < 1)) return null;
      if (f.a === 1) return f;
      if (p !== el && ['absolute', 'fixed'].includes(c.position)) return null;
    }
    return { rgb: [255, 255, 255], a: 1 };
  };
  const pares = new Map();
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('[aria-hidden="true"], :disabled, script, style, noscript, svg')) continue;
    const texto = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    const c = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (!texto || c.visibility === 'hidden' || r.width < 2 || r.height < 2) continue;
    const frente = cor(c.color);
    const tras = frente?.a === 1 && fundo(el);
    if (!tras) continue;
    const [a, b] = [luz(frente), luz(tras)].sort((x, y) => y - x);
    const razao = (a + 0.05) / (b + 0.05);
    const px = parseFloat(c.fontSize);
    const minimo = px >= 24 || (px >= 18.66 && +c.fontWeight >= 700) ? 3 : 4.5;
    if (razao >= minimo) continue;
    const chave = `${frente.rgb} ${tras.rgb} ${minimo}`;
    const par = pares.get(chave) ?? { razao: Math.floor(razao * 10) / 10, minimo, cor: c.color, fundo: `rgb(${tras.rgb.join(', ')})`, texto: texto.slice(0, 40), textos: 0 };
    par.textos += 1;
    pares.set(chave, par);
  }
  return [...pares.values()].sort((x, y) => x.razao - y.razao);
}

// Decisão pura sobre a medição bruta (é a que o teste cobre).
export function achados(medicao, { largura }) {
  const lista = [];
  const limitar = (tipo, itens, detalhe, onde) => {
    for (const it of itens.slice(0, LIMITE_POR_TIPO)) lista.push({ tipo, gravidade: 'erro', detalhe: detalhe(it), onde: onde(it), total: itens.length });
  };
  const maior = Math.max(medicao.docScrollWidth ?? 0, medicao.bodyScrollWidth ?? 0);
  if (maior > medicao.innerWidth + 1) {
    lista.push({ tipo: 'rolagem-horizontal', gravidade: 'erro', detalhe: `a página tem ${maior} px de largura e a janela ${medicao.innerWidth} px`, onde: 'documento', total: 1 });
  }
  const cortes = [
    ...(medicao.cortados ?? []).map((c) => ({ onde: c.seletor, detalhe: `texto cortado (${c.scrollWidth} px em ${c.clientWidth} px): ${c.texto}` })),
    ...(medicao.vazando ?? []).map((v) => ({ onde: v.seletor, detalhe: `texto passa da borda direita (${v.direita} px): ${v.texto}` })),
  ];
  limitar('texto-cortado', cortes, (c) => c.detalhe, (c) => c.onde);
  if (largura <= 600) {
    const pequenos = (medicao.alvos ?? []).filter((a) => a.largura < 44 || a.altura < 44);
    limitar('alvo-pequeno', pequenos, (a) => `alvo de ${a.largura}x${a.altura} px (mínimo 44): ${a.texto}`, (a) => a.seletor);
  }
  limitar('numero-partido', medicao.numeros ?? [], (n) => `número em ${n.linhas} linhas: ${n.trecho}`, (n) => n.seletor);
  // Aviso: aparece no relatório, mas não reprova a página (não conta no código de saída).
  const avisar = (tipo, itens, detalhe, onde) => {
    for (const it of itens.slice(0, LIMITE_POR_TIPO)) lista.push({ tipo, gravidade: 'aviso', detalhe: detalhe(it), onde: onde(it), total: itens.length });
  };
  if (largura <= 600) avisar('altura-100vh', medicao.vh ?? [], () => 'altura em 100vh corta o fim da tela no celular; use 100dvh ou 100svh', (v) => v.seletor);
  avisar('imagem-sem-medida', medicao.semMedida ?? [], (i) => `imagem sem width/height nem aspect-ratio (a página pula ao carregar): ${i.src}`, (i) => i.seletor);
  if (largura <= 600) avisar('campo-fonte-pequena', medicao.camposPequenos ?? [], (c) => `campo com fonte de ${c.tamanho} px; abaixo de 16 o iPhone dá zoom ao tocar`, (c) => c.seletor);
  avisar('recurso-falhou', medicao.recursosFalhos ?? [], (r) => `recurso que não carregou (${r.motivo}): ${r.url}`, (r) => r.tipo);
  avisar('erro-javascript', medicao.errosJs ?? [], (m) => `erro de JavaScript não tratado: ${m}`, () => 'console');
  const d = medicao.deslocamento;
  avisar('deslocamento-layout', d?.cls > 0.1 ? [d] : [], (x) => `a página se desloca sozinha ao carregar (CLS ${x.cls}; acima de 0,1 o Google considera ruim)${x.elementos?.[0] ? `; mais deslocado: ${x.elementos[0].seletor}` : ''}`, (x) => x.elementos?.[0]?.seletor ?? 'documento');
  avisar('contraste-baixo', medicao.contraste ?? [], (c) => `contraste ${c.razao} (mínimo ${c.minimo}): ${c.cor} sobre ${c.fundo}, em ${c.textos} texto(s)`, (c) => c.texto);
  return lista;
}

// Decisão pura sobre as paradas de rolagem (cada uma: pct, scrollY, docScrollWidth, innerWidth, hash do print, fontesComErro).
export function achadosRolagem(paradas) {
  const lista = [];
  const travadas = [];
  for (let i = 1; i < paradas.length; i++) {
    const a = paradas[i - 1];
    const b = paradas[i];
    if (Math.abs(b.scrollY - a.scrollY) > 1 && b.hash === a.hash) travadas.push(`${a.pct}% a ${b.pct}%`);
  }
  if (travadas.length) lista.push({ tipo: 'cena-travada', gravidade: 'erro', detalhe: `a rolagem andou e a tela ficou idêntica (cena fixada que não anima, camada que não sai ou trecho vazio): ${travadas.join(', ')}`, onde: 'rolagem', total: travadas.length });
  const largas = paradas.filter((p) => p.docScrollWidth > p.innerWidth + 1);
  if (largas.length && largas.some((p) => p.pct > 0)) {
    lista.push({ tipo: 'rolagem-horizontal-no-meio', gravidade: 'erro', detalhe: `página mais larga que a janela em ${largas.map((p) => `${p.pct}% (${p.docScrollWidth} px)`).join(', ')}`, onde: 'rolagem', total: largas.length });
  }
  const fontes = [...new Set(paradas.flatMap((p) => p.fontesComErro ?? []))];
  if (fontes.length) lista.push({ tipo: 'fonte-falhou', gravidade: 'erro', detalhe: `fonte que não carregou: ${fontes.slice(0, LIMITE_POR_TIPO).join(', ')}`, onde: 'document.fonts', total: fontes.length });
  if (paradas.length > 1 && paradas.every((p) => Math.abs(p.scrollY - paradas[0].scrollY) <= 1)) {
    lista.push({ tipo: 'rolagem-nao-andou', gravidade: 'erro', detalhe: 'a página não rolou em nenhuma parada (altura igual à janela, ou a rolagem é controlada por outro elemento)', onde: 'rolagem', total: 1 });
  }
  return lista;
}

// Roda na página: rola até a fração k (com Lenis, quando a página usa) e devolve a posição real.
function rolarNaPagina(k) {
  document.documentElement.style.scrollBehavior = 'auto';
  const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const alvo = Math.round(max * k);
  if (window.lenis?.scrollTo) window.lenis.scrollTo(alvo, { immediate: true, force: true });
  else window.scrollTo(0, alvo);
  return true;
}
function medirParadaNaPagina(larg) {
  return {
    scrollY: Math.round(scrollY), innerWidth: larg,
    docScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    fontesComErro: document.fonts ? [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family.replace(/["']/g, '')) : [],
  };
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

function acharNavegador(explicito) {
  if (explicito) return fs.existsSync(explicito) ? explicito : null;
  return NAVEGADORES.find((c) => fs.existsSync(c)) ?? null;
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.prox = 1;
    this.pend = new Map();
    this.ouvintes = [];
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pend.has(m.id)) {
        const { ok, falha } = this.pend.get(m.id);
        this.pend.delete(m.id);
        if (m.error) falha(new Error(`${m.error.message}`.slice(0, 200)));
        else ok(m.result);
      } else if (m.method) for (const o of this.ouvintes) o(m);
    });
  }
  enviar(metodo, params = {}) {
    const id = this.prox++;
    return new Promise((ok, falha) => {
      this.pend.set(id, { ok, falha });
      this.ws.send(JSON.stringify({ id, method: metodo, params }));
    });
  }
  // espera um evento (ou o limite de tempo, sem erro) — arma antes de navegar
  esperarEvento(metodo, ms) {
    return new Promise((ok) => {
      const t = setTimeout(() => { this.ouvintes = this.ouvintes.filter((o) => o !== f); ok(false); }, ms);
      const f = (m) => { if (m.method === metodo) { clearTimeout(t); this.ouvintes = this.ouvintes.filter((o) => o !== f); ok(true); } };
      this.ouvintes.push(f);
    });
  }
  async avaliar(expressao) {
    const r = await this.enviar('Runtime.evaluate', { expression: expressao, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('erro ao avaliar na página');
    return r.result.value;
  }
}

async function abrirNavegador(exe, perfil) {
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore', windowsHide: true });
  let falhou = null;
  proc.on('error', (e) => { falhou = e; });
  const arq = path.join(perfil, 'DevToolsActivePort');
  let porta = null;
  for (let i = 0; i < 100 && !porta; i++) {
    if (falhou) throw new Error(`o navegador não abriu: ${falhou.message}`);
    try { porta = Number(fs.readFileSync(arq, 'utf8').split('\n')[0]) || null; } catch { /* ainda não gravou */ }
    if (!porta) await dormir(150);
  }
  if (!porta) throw new Error('o navegador não abriu a porta de controle em 15 s');
  let alvo = null;
  for (let i = 0; i < 40 && !alvo; i++) {
    try { alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((t) => t.type === 'page'); } catch { /* tenta de novo */ }
    if (!alvo) await dormir(150);
  }
  if (!alvo) throw new Error('o navegador não abriu nenhuma página');
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, falha) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => falha(new Error('não conectou ao navegador')), { once: true }); });
  return { proc, cdp: new Cdp(ws), ws };
}

async function navegar(cdp, url, espera) {
  const carregou = cdp.esperarEvento('Page.loadEventFired', 30_000);
  await cdp.enviar('Page.navigate', { url });
  if (!(await carregou)) throw new Error('a página não terminou de carregar em 30 s');
  await dormir(espera);
}

async function entrar(cdp, { login, email, senha }) {
  await navegar(cdp, login, 500);
  const foco = (seletores) => `(() => { for (const s of ${JSON.stringify(seletores)}) { const el = document.querySelector(s); if (el) { el.focus(); el.select?.(); return true; } } return false; })()`;
  if (!(await cdp.avaliar(foco(['input[type=email]', 'input[name=email]', 'input[type=text]'])))) throw new Error('não achei o campo de e-mail no login');
  await cdp.enviar('Input.insertText', { text: email });
  if (!(await cdp.avaliar(foco(['input[type=password]'])))) throw new Error('não achei o campo de senha no login');
  await cdp.enviar('Input.insertText', { text: senha });
  const antes = await cdp.avaliar('location.href');
  const clicou = await cdp.avaliar("(() => { const b = document.querySelector('button[type=submit]'); if (b) { b.click(); return true; } return false; })()");
  if (!clicou) {
    for (const tipo of ['keyDown', 'keyUp']) await cdp.enviar('Input.dispatchKeyEvent', { type: tipo, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: tipo === 'keyDown' ? '\r' : undefined });
  }
  for (let i = 0; i < 60; i++) {
    await dormir(250);
    try {
      if ((await cdp.avaliar('location.href')) !== antes && (await cdp.avaliar('document.readyState')) === 'complete') return;
    } catch { /* navegando */ }
  }
}

function semSegredo(u) {
  const p = new URL(u);
  p.username = '';
  p.password = '';
  p.search = '';
  p.hash = '';
  return p.toString();
}

export async function conferir({ url, login = null, email = null, senhaEnv = null, cookies = [], saida = null, espera = 1500, navegador = null, rolagem = 0, env = process.env }) {
  const exe = acharNavegador(navegador);
  if (!exe) throw new Error('não achei o Edge nem o Chrome (use --navegador <exe>)');
  const pasta = saida ?? path.join(os.tmpdir(), 'conferir-390', new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15));
  fs.mkdirSync(pasta, { recursive: true });
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'conferir-390-perfil-'));
  let aberto = null;
  try {
    aberto = await abrirNavegador(exe, perfil);
    const { cdp } = aberto;
    await cdp.enviar('Page.enable');
    await cdp.enviar('Network.enable');
    await cdp.enviar('Runtime.enable');
    for (const c of cookies) await cdp.enviar('Network.setCookie', { name: c.nome, value: c.valor, url });
    if (login) {
      const senha = env[senhaEnv];
      if (!senha) throw new Error(`a variável de ambiente ${senhaEnv} está vazia ou não existe`);
      await entrar(cdp, { login, email, senha });
    }
    let rec = [];
    let errs = [];
    const requisicoes = new Map();
    const registrarRecurso = (u, motivo, tipo) => {
      if (!u || u.startsWith('data:') || u.startsWith('blob:')) return;
      let limpa;
      try { limpa = semSegredo(u).slice(0, 120); } catch { return; }
      if (!rec.some((r) => r.url === limpa)) rec.push({ url: limpa, motivo, tipo: (tipo ?? 'outro').toLowerCase() });
    };
    cdp.ouvintes.push(({ method, params }) => {
      if (method === 'Network.requestWillBeSent') requisicoes.set(params.requestId, { url: params.request.url, tipo: params.type });
      else if (method === 'Network.responseReceived' && params.response.status >= 400) {
        registrarRecurso(params.response.url, `status ${params.response.status}`, params.type);
      } else if (method === 'Network.loadingFailed' && !params.canceled) {
        const req = requisicoes.get(params.requestId);
        registrarRecurso(req?.url, params.blockedReason ?? params.errorText, req?.tipo);
      } else if (method === 'Runtime.exceptionThrown') {
        const mensagem = String(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text).split(/\r?\n/, 1)[0].slice(0, 160);
        if (!errs.includes(mensagem)) errs.push(mensagem);
      }
    });
    const rodadas = [];
    for (const r of RODADAS) {
      for (const tema of TEMAS) {
        await cdp.enviar('Emulation.setDeviceMetricsOverride', { width: r.largura, height: r.altura, deviceScaleFactor: r.fator, mobile: r.mobile });
        await cdp.enviar('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema === 'claro' ? 'light' : 'dark' }] });
        rec = [];
        errs = [];
        await navegar(cdp, url, espera);
        const medicao = await cdp.avaliar(`(${medirNaPagina.toString()})(${r.largura})`);
        medicao.deslocamento = await cdp.avaliar(`(${medirDeslocamentoNaPagina.toString()})()`);
        medicao.contraste = await cdp.avaliar(`(${medirContrasteNaPagina.toString()})()`);
        medicao.recursosFalhos = [...rec];
        medicao.errosJs = [...errs];
        const png = (await cdp.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).data;
        const arquivo = path.join(pasta, `${r.largura}-${tema}.png`);
        fs.writeFileSync(arquivo, Buffer.from(png, 'base64'));
        const rodada = { largura: r.largura, tema, medicao, achados: achados(medicao, { largura: r.largura }), print: arquivo };
        if (rolagem) {
          await cdp.enviar('Emulation.setScrollbarsHidden', { hidden: true }); // a barra muda a cada parada e esconderia a cena travada
          const paradas = [];
          for (let i = 0; i <= rolagem; i++) {
            const pct = Math.round((i / rolagem) * 100);
            await cdp.avaliar(`(${rolarNaPagina.toString()})(${i / rolagem})`);
            await dormir(Math.max(400, Math.min(espera, 900)));
            const p = await cdp.avaliar(`(${medirParadaNaPagina.toString()})(${r.largura})`);
            const shot = Buffer.from((await cdp.enviar('Page.captureScreenshot', { format: 'png' })).data, 'base64');
            const arqParada = path.join(pasta, `${r.largura}-${tema}-rolagem-${String(pct).padStart(3, '0')}.png`);
            fs.writeFileSync(arqParada, shot);
            paradas.push({ pct, ...p, hash: crypto.createHash('sha1').update(shot).digest('hex'), print: arqParada });
          }
          await cdp.enviar('Emulation.setScrollbarsHidden', { hidden: false });
          rodada.paradas = paradas;
          rodada.achados.push(...achadosRolagem(paradas));
        }
        rodadas.push(rodada);
      }
    }
    const relatorio = { url: semSegredo(url), data: new Date().toISOString(), rodadas };
    fs.writeFileSync(path.join(pasta, 'relatorio.json'), JSON.stringify(relatorio, null, 2));
    return { relatorio, saida: pasta, totalAchados: rodadas.reduce((n, r) => n + r.achados.filter((a) => a.gravidade !== 'aviso').length, 0) };
  } finally {
    try { aberto?.ws.close(); } catch { /* já fechado */ }
    try { aberto?.proc.kill(); } catch { /* já saiu */ }
    await dormir(500);
    try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* o sistema ainda segura um arquivo */ }
  }
}

async function main() {
  let args;
  try { args = lerArgumentos(process.argv.slice(2)); } catch (e) { console.error(`${e.message}\n\n${USO}`); process.exit(2); }
  if (args.ajuda) { console.log(USO); return; }
  let r;
  try { r = await conferir(args); } catch (e) { console.error(`erro: ${e.message}`); process.exit(2); }
  for (const x of r.relatorio.rodadas) {
    const erros = x.achados.filter((a) => a.gravidade !== 'aviso');
    console.log(`${x.largura} ${x.tema}: ${erros.length} achados${erros.length < x.achados.length ? ` e ${x.achados.length - erros.length} aviso(s)` : ''}`);
    for (const a of x.achados.slice(0, 8)) console.log(`  [${a.tipo}${a.gravidade === 'aviso' ? ', aviso' : ''}] ${a.onde} — ${a.detalhe}`);
  }
  console.log(`Prints e relatório: ${r.saida}`);
  process.exit(r.totalAchados ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

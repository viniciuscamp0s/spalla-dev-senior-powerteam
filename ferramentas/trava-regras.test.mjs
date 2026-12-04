// Regras da trava pesada (trava-regras.mjs): vaga por memória, ordem da fila e pico por comando.
// Rodar: node --test ferramentas/trava-regras.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ANTI_FOME_S, MARGEM_MB, PICO_PADRAO_MB, chaveDoComando, decidirVaga, picoEstimado, registrarPico, vagasMaxDaPasta } from './trava-regras.mjs';

const agora = 1_000_000;
const f = (pid, chegada, pico, prioridade = 0) => ({ pid: String(pid), quem: `f${pid}`, chegada, pico, prioridade });

test('ninguém dentro: só o primeiro da fila entra, sem conferir memória', () => {
  const fila = [f(1, agora - 10, 9000), f(2, agora - 5, 500)];
  assert.equal(decidirVaga({ fila, ocupadas: [], eu: '1', vagasMax: 2, livreMB: 100, agora }).vaga, true);
  assert.equal(decidirVaga({ fila, ocupadas: [], eu: '2', vagasMax: 2, livreMB: 100, agora }).vaga, false);
});

test('alguém dentro: o próximo entra só se o pico cabe na folga (livre - margem - quem ainda sobe)', () => {
  const ocupadas = [{ desde: agora - 600, pico: 4000 }];
  const fila = [f(1, agora - 10, 3000)];
  assert.equal(decidirVaga({ fila, ocupadas, eu: '1', vagasMax: 2, livreMB: 3000 + MARGEM_MB, agora }).vaga, true);
  assert.equal(decidirVaga({ fila, ocupadas, eu: '1', vagasMax: 2, livreMB: 2999 + MARGEM_MB, agora }).vaga, false);
  // quem entrou há 1 min ainda não chegou ao pico: o pico dele sai da folga
  const subindo = [{ desde: agora - 60, pico: 4000 }];
  assert.equal(decidirVaga({ fila, ocupadas: subindo, eu: '1', vagasMax: 2, livreMB: 3000 + MARGEM_MB, agora }).vaga, false);
  assert.equal(decidirVaga({ fila, ocupadas: subindo, eu: '1', vagasMax: 2, livreMB: 7000 + MARGEM_MB, agora }).vaga, true);
});

test('nunca passa do teto de vagas, e sem memória medida fica numa vaga só', () => {
  const fila = [f(1, agora - 10, 100)];
  assert.equal(decidirVaga({ fila, ocupadas: [{ desde: 0, pico: 1 }, { desde: 0, pico: 1 }], eu: '1', vagasMax: 2, livreMB: 99999, agora }).vaga, false);
  assert.equal(decidirVaga({ fila, ocupadas: [{ desde: 0, pico: 1 }], eu: '1', vagasMax: 1, livreMB: 99999, agora }).vaga, false);
  assert.equal(decidirVaga({ fila, ocupadas: [{ desde: 0, pico: 1 }], eu: '1', vagasMax: 2, livreMB: NaN, agora }).vaga, false);
});

test('quem não cabe deixa passar quem cabe, salvo com prioridade ou esperando há mais de 20 min', () => {
  const ocupadas = [{ desde: agora - 600, pico: 4000 }];
  const livreMB = 2000 + MARGEM_MB;
  const grande = f(1, agora - 60, 6000);
  const pequeno = f(2, agora - 30, 1500);
  assert.equal(decidirVaga({ fila: [grande, pequeno], ocupadas, eu: '2', vagasMax: 2, livreMB, agora }).vaga, true);
  const grandeAntigo = f(1, agora - ANTI_FOME_S - 1, 6000);
  assert.equal(decidirVaga({ fila: [grandeAntigo, pequeno], ocupadas, eu: '2', vagasMax: 2, livreMB, agora }).vaga, false);
  const grandePrioritario = f(1, agora - 60, 6000, 1);
  assert.equal(decidirVaga({ fila: [grandePrioritario, pequeno], ocupadas, eu: '2', vagasMax: 2, livreMB, agora }).vaga, false);
});

test('a ordem da fila: prioridade, depois chegada, depois pid', () => {
  const fila = [f(5, agora - 100, 1), f(3, agora - 50, 1, 1), f(4, agora - 100, 1)];
  assert.equal(decidirVaga({ fila, ocupadas: [], eu: '3', vagasMax: 1, livreMB: 0, agora }).vaga, true);
  assert.equal(decidirVaga({ fila: fila.filter((x) => x.pid !== '3'), ocupadas: [], eu: '4', vagasMax: 1, livreMB: 0, agora }).vaga, true);
});

test('pico por comando: os 5 últimos, o maior das rodadas sozinhas; sem histórico, o padrão conservador', () => {
  const chave = chaveDoComando('meu-sistema', ['node', 'C:/x/scripts/suite-verde.mjs', 'app']);
  assert.equal(chave, 'meu-sistema|node suite-verde.mjs app');
  assert.equal(picoEstimado({}, chave), PICO_PADRAO_MB);
  assert.equal(chaveDoComando('r', ['npx', 'vitest', 'related', '--run', 'components/a.tsx', 'lib/b.ts']), 'r|npx vitest related --run');
  let h = {};
  h = registrarPico(h, chave, { mb: 3000, segundos: 600, sozinho: true });
  h = registrarPico(h, chave, { mb: 7000, segundos: 600, sozinho: false }); // com outra vaga junto: queda somada, não conta
  h = registrarPico(h, chave, { mb: 3500, segundos: 600, sozinho: true });
  assert.equal(picoEstimado(h, chave), 3500);
  for (let i = 0; i < 6; i++) h = registrarPico(h, chave, { mb: 1000 + i, segundos: 1, sozinho: true });
  assert.equal(h[chave].medidas.length, 5);
  assert.equal(picoEstimado(h, chave), 1005);
});

test('máximo de vagas: o número do arquivo vagas; sem arquivo ou inválido, 1', () => {
  const p = mkdtempSync(join(tmpdir(), 'vagas-'));
  assert.equal(vagasMaxDaPasta(p), 1);
  writeFileSync(join(p, 'vagas'), '2\n');
  assert.equal(vagasMaxDaPasta(p), 2);
  writeFileSync(join(p, 'vagas'), 'zero');
  assert.equal(vagasMaxDaPasta(p), 1);
});

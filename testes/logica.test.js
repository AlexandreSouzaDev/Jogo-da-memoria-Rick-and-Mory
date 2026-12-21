const test = require('node:test');
const assert = require('node:assert/strict');
const {
  Partida, DIFICULDADES, criarBaralho, embaralhar, melhorGrade, formatarTempo, entrarNoRanking,
} = require('../js/logica.js');

const solo = (baralho, dificuldade = 'facil') =>
  new Partida({ dificuldade, jogadores: ['Ana'], baralho });

test('o baralho tem a quantidade certa de cópias em cada dificuldade', () => {
  for (const config of Object.values(DIFICULDADES)) {
    const contagem = {};
    criarBaralho(config).forEach((p) => { contagem[p] = (contagem[p] || 0) + 1; });
    assert.equal(Object.keys(contagem).length, config.grupos);
    assert.ok(Object.values(contagem).every((n) => n === config.tamanho));
  }
});

test('embaralhar não mexe na lista original', () => {
  const lista = [1, 2, 3, 4];
  assert.deepEqual([...embaralhar(lista)].sort(), lista);
  assert.deepEqual(lista, [1, 2, 3, 4]);
});

test('acertos seguidos valem mais e o erro zera a sequência', () => {
  const p = solo(['rick', 'rick', 'morty', 'morty', 'beth', 'jerry']);
  p.virar(0);
  assert.equal(p.virar(1).ganho, 100);
  p.virar(2);
  assert.equal(p.virar(3).ganho, 150);
  p.virar(4);
  assert.equal(p.virar(5).tipo, 'erro');
  assert.equal(p.sequencia, 0);
  assert.equal(p.maiorSequencia, 2);
  assert.equal(p.pontos, 240);
  assert.equal(p.jogadas, 3);
});

test('clicar de novo na mesma carta ou numa já achada não conta', () => {
  const p = solo(['rick', 'rick', 'morty', 'morty']);
  p.virar(0);
  assert.equal(p.virar(0).tipo, 'ignorada');
  p.virar(1);
  assert.equal(p.virar(1).tipo, 'ignorada');
  assert.equal(p.jogadas, 1);
});

test('no difícil precisa achar as três', () => {
  const p = solo(['rick', 'rick', 'rick', 'morty'], 'dificil');
  assert.equal(p.virar(0).tipo, 'virada');
  assert.equal(p.virar(1).tipo, 'virada');
  assert.equal(p.virar(3).tipo, 'erro');
  p.virar(0);
  p.virar(1);
  assert.equal(p.virar(2).tipo, 'acerto');
});

test('com 2 jogadores, quem acerta joga de novo e quem erra passa a vez', () => {
  const p = new Partida({
    dificuldade: 'facil', jogadores: ['Ana', 'Bia'], baralho: ['rick', 'rick', 'morty', 'beth'],
  });
  p.virar(0);
  p.virar(1);
  assert.equal(p.vez, 0);
  p.virar(2);
  p.virar(3);
  assert.equal(p.vez, 1);
  assert.equal(p.vencedor(), 0);
});

test('empate não tem vencedor', () => {
  const p = new Partida({ dificuldade: 'facil', jogadores: ['Ana', 'Bia'] });
  assert.equal(p.vencedor(), null);
});

test('a partida termina no último par', () => {
  const p = solo();
  const lugares = {};
  p.cartas.forEach((c, i) => (lugares[c.personagem] ||= []).push(i));
  let ultimo;
  Object.values(lugares).flat().forEach((i) => { ultimo = p.virar(i); });
  assert.equal(ultimo.tipo, 'fim');
  assert.ok(p.terminou);
});

test('só dá para espiar uma vez e nunca com carta aberta', () => {
  const p = solo(['rick', 'rick', 'morty', 'morty']);
  p.virar(0);
  assert.equal(p.espiar(), false);
  p.virar(1);
  assert.equal(p.espiar(), true);
  assert.equal(p.pontos, 0);
  assert.equal(p.espiar(), false);
});

test('a grade nunca deixa linha incompleta', () => {
  for (const total of [12, 20, 24]) {
    for (const [l, a] of [[360, 560], [1100, 860], [800, 340], [700, 900]]) {
      const { colunas, larguraCarta } = melhorGrade(total, l, a, 10);
      assert.equal(total % colunas, 0);
      assert.ok(larguraCarta > 40);
    }
  }
});

test('tempo e ranking', () => {
  assert.equal(formatarTempo(65.9), '1:05');
  const cheio = [500, 400, 300, 200, 100].map((pontos) => ({ pontos, tempo: 30 }));
  assert.equal(entrarNoRanking(cheio, { pontos: 450, tempo: 20 }).posicao, 1);
  assert.equal(entrarNoRanking(cheio, { pontos: 50, tempo: 20 }).posicao, -1);
  assert.equal(entrarNoRanking(cheio, { pontos: 500, tempo: 20 }).posicao, 0);
});

// Regras do jogo, sem nada de tela. Assim dá para testar no Node.
(function (raiz) {
  const PERSONAGENS = {
    'beth': 'Beth',
    'jerry': 'Jerry',
    'jessica': 'Jessica',
    'morty': 'Morty',
    'pessoa-passaro': 'Pessoa-Pássaro',
    'pickle-rick': 'Pickle Rick',
    'rick': 'Rick',
    'summer': 'Summer',
    'meeseeks': 'Meeseeks',
    'scroopy': 'Scroopy',
  };

  // limite: segundos do modo contra o relógio e base do bônus de tempo
  const DIFICULDADES = {
    facil: { nome: 'Fácil', grupos: 6, tamanho: 2, limite: 45 },
    normal: { nome: 'Normal', grupos: 10, tamanho: 2, limite: 100 },
    dificil: { nome: 'Difícil', grupos: 8, tamanho: 3, limite: 180 },
  };

  const PONTOS = { acerto: 100, sequencia: 50, erro: 10, espiada: 100, segundo: 5 };

  // Fisher-Yates: todas as ordens têm a mesma chance
  function embaralhar(lista, sorteio = Math.random) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(sorteio() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  function criarBaralho({ grupos, tamanho }, sorteio) {
    const escolhidos = embaralhar(Object.keys(PERSONAGENS), sorteio).slice(0, grupos);
    return embaralhar(escolhidos.flatMap((p) => Array(tamanho).fill(p)), sorteio);
  }

  class Partida {
    constructor({ dificuldade, jogadores, baralho }) {
      this.config = DIFICULDADES[dificuldade];
      this.cartas = (baralho || criarBaralho(this.config))
        .map((personagem) => ({ personagem, aberta: false, achada: false }));
      this.jogadores = jogadores.map((nome) => ({ nome, grupos: 0 }));
      this.vez = 0;
      this.abertas = [];
      this.jogadas = 0;
      this.sequencia = 0;
      this.maiorSequencia = 0;
      this.pontos = 0;
      this.espiadas = 1;
    }

    get achados() {
      return this.jogadores.reduce((total, j) => total + j.grupos, 0);
    }

    get terminou() {
      return this.achados === this.config.grupos;
    }

    virar(indice) {
      const carta = this.cartas[indice];
      if (!carta || carta.aberta || carta.achada) return { tipo: 'ignorada' };

      carta.aberta = true;
      this.abertas.push(indice);
      const indices = [...this.abertas];
      const primeira = this.cartas[indices[0]];

      if (carta.personagem !== primeira.personagem) {
        this.jogadas++;
        this.sequencia = 0;
        this.pontos = Math.max(0, this.pontos - PONTOS.erro);
        indices.forEach((i) => { this.cartas[i].aberta = false; });
        this.abertas = [];
        this.vez = (this.vez + 1) % this.jogadores.length;
        return { tipo: 'erro', indices };
      }

      if (indices.length < this.config.tamanho) return { tipo: 'virada', indices };

      this.jogadas++;
      this.sequencia++;
      this.maiorSequencia = Math.max(this.maiorSequencia, this.sequencia);
      const ganho = PONTOS.acerto + PONTOS.sequencia * (this.sequencia - 1);
      this.pontos += ganho;
      this.jogadores[this.vez].grupos++;
      indices.forEach((i) => { this.cartas[i].achada = true; });
      this.abertas = [];
      return { tipo: this.terminou ? 'fim' : 'acerto', indices, ganho };
    }

    espiar() {
      if (this.espiadas === 0 || this.abertas.length > 0 || this.terminou) return false;
      this.espiadas--;
      this.pontos = Math.max(0, this.pontos - PONTOS.espiada);
      return true;
    }

    bonusDeTempo(segundos) {
      return Math.max(0, this.config.limite - Math.floor(segundos)) * PONTOS.segundo;
    }

    // Índice de quem ganhou, ou null se empatou
    vencedor() {
      const maior = Math.max(...this.jogadores.map((j) => j.grupos));
      const lideres = this.jogadores.filter((j) => j.grupos === maior);
      return lideres.length > 1 ? null : this.jogadores.indexOf(lideres[0]);
    }
  }

  // Escolhe quantas colunas deixam a carta maior sem sobrar buraco na última linha
  function melhorGrade(total, largura, altura, vao, proporcao = 4 / 5) {
    let melhor = { colunas: 1, larguraCarta: 0 };
    for (let colunas = 2; colunas <= total; colunas++) {
      if (total % colunas !== 0) continue;
      const linhas = total / colunas;
      const porLargura = (largura - vao * (colunas - 1)) / colunas;
      const porAltura = ((altura - vao * (linhas - 1)) / linhas) * proporcao;
      const larguraCarta = Math.floor(Math.min(porLargura, porAltura));
      if (larguraCarta > melhor.larguraCarta) melhor = { colunas, larguraCarta };
    }
    return melhor;
  }

  function formatarTempo(segundos) {
    const s = Math.max(0, Math.floor(segundos));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // Coloca o resultado na lista e devolve os 5 melhores e a posição (0 = primeiro, -1 = ficou de fora)
  function entrarNoRanking(lista, resultado) {
    const novo = [...lista, resultado]
      .sort((a, b) => b.pontos - a.pontos || a.tempo - b.tempo)
      .slice(0, 5);
    return { lista: novo, posicao: novo.indexOf(resultado) };
  }

  const api = {
    PERSONAGENS, DIFICULDADES, PONTOS, Partida,
    embaralhar, criarBaralho, melhorGrade, formatarTempo, entrarNoRanking,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else raiz.Logica = api;
})(typeof window !== 'undefined' ? window : globalThis);

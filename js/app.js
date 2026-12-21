const {
  PERSONAGENS, DIFICULDADES, Partida, melhorGrade, formatarTempo, entrarNoRanking,
} = Logica;

const $ = (id) => document.getElementById(id);
const form = $('config');
const tabuleiro = $('tabuleiro');

const TEMPO_DO_ERRO = 1000;
const TEMPO_DA_ESPIADA = 1600;

let opcoes = null;      // escolhas da tela inicial
let partida = null;     // regras (logica.js)
let cartas = [];        // botões na mesa
let colunas = 1;
let resultado = '';     // texto do "Copiar resultado"
let erroAberto = null;  // cartas erradas que ainda estão à mostra
let espiando = null;
let fimAgendado = null;

/* ---------- relógio ---------- */

const relogio = {
  acumulado: 0, desde: null, intervalo: null,
  get segundos() {
    return (this.acumulado + (this.desde === null ? 0 : performance.now() - this.desde)) / 1000;
  },
  get rodando() { return this.desde !== null; },
  comecar() {
    if (this.rodando) return;
    this.desde = performance.now();
    this.intervalo = setInterval(mostrarTempo, 200);
  },
  parar() {
    if (!this.rodando) return;
    this.acumulado += performance.now() - this.desde;
    this.desde = null;
    clearInterval(this.intervalo);
  },
  zerar() { this.parar(); this.acumulado = 0; },
};

function mostrarTempo() {
  const { limite } = partida.config;
  const contraRelogio = opcoes.modo === 'relogio';
  const restante = limite - relogio.segundos;
  $('tempo').textContent = formatarTempo(contraRelogio ? Math.ceil(restante) : relogio.segundos);
  if (!contraRelogio) return;
  $('barra').firstElementChild.style.transform = `scaleX(${Math.max(0, restante / limite)})`;
  $('partida').classList.toggle('acabando', restante <= 10);
  if (restante <= 0 && !partida.terminou) acabar(false);
}

/* ---------- telas ---------- */

function trocarTela(tela, preparar) {
  const mudar = () => {
    document.body.dataset.tela = tela;
    $('inicio').hidden = tela !== 'inicio';
    $('partida').hidden = tela !== 'partida';
    scrollTo(0, 0);
    preparar();
  };
  if (document.startViewTransition && !semMovimento()) {
    // se a janela mudar de tamanho no meio, o navegador só pula a animação
    document.startViewTransition(mudar).ready.catch(() => {});
  } else {
    mudar();
  }
}

function lerForm() {
  const dados = Object.fromEntries(new FormData(form));
  return { ...dados, nome1: dados.nome1.trim(), nome2: (dados.nome2 || '').trim() };
}

function atualizarInicio() {
  const { modo, dificuldade } = lerForm();
  const dupla = modo === 'dupla';
  $('campo-nome2').hidden = !dupla;
  $('nome2').required = dupla;
  $('limite').textContent = `${formatarTempo(DIFICULDADES[dificuldade].limite)} no total`;

  const recordes = dupla ? [] : Dados.ler(`recordes:${dificuldade}:${modo}`, []);
  $('lista-recordes').replaceChildren(...recordes.map((r, i) => {
    const linha = document.createElement('li');
    const partes = [['span', i + 1], ['span', r.nome], ['span', formatarTempo(r.tempo)], ['b', r.pontos]];
    linha.append(...partes.map(([tag, texto]) => Object.assign(document.createElement(tag), { textContent: texto })));
    return linha;
  }));
  $('sem-recordes').hidden = recordes.length > 0;
  $('sem-recordes').textContent = dupla
    ? 'Partidas em dupla não contam para os recordes.'
    : 'Ninguém terminou nessa combinação ainda. Jogue uma partida para abrir a lista.';
}

function atualizarSom() {
  document.querySelectorAll('[data-som]').forEach((botao) => {
    botao.textContent = Som.ligado ? 'Som ligado' : 'Som desligado';
    botao.setAttribute('aria-pressed', Som.ligado);
  });
}

/* ---------- partida ---------- */

function limparEsperas() {
  clearTimeout(erroAberto?.espera);
  clearTimeout(espiando);
  clearTimeout(fimAgendado);
  erroAberto = espiando = fimAgendado = null;
}

function novaPartida() {
  limparEsperas();
  relogio.zerar();
  const dupla = opcoes.modo === 'dupla';
  partida = new Partida({
    dificuldade: opcoes.dificuldade,
    jogadores: dupla ? [opcoes.nome1, opcoes.nome2] : [opcoes.nome1],
  });

  $('partida').classList.remove('acabando');
  $('numeros-solo').hidden = dupla;
  $('numeros-dupla').hidden = !dupla;
  $('barra').hidden = opcoes.modo !== 'relogio';
  $('rotulo-achados').textContent = partida.config.tamanho === 3 ? 'Trios' : 'Pares';
  $('titulo-partida').textContent = `Partida: ${partida.config.nome}`;

  cartas = partida.cartas.map((_, i) => criarCarta(i));
  tabuleiro.replaceChildren(...cartas);
  cartas[0].tabIndex = 0;
  ajustarGrade();
  mostrarTempo();
  mostrarPlacar();
}

function criarCarta(indice) {
  const carta = document.createElement('button');
  carta.type = 'button';
  carta.className = 'carta';
  carta.tabIndex = -1;
  carta.dataset.indice = indice;
  carta.style.setProperty('--i', indice);
  carta.innerHTML = `
    <span class="giro">
      <img class="face verso" src="img/back.webp" alt="" draggable="false">
      <img class="face frente" alt="" draggable="false">
    </span>`;
  descrever(carta, indice, false);
  return carta;
}

function descrever(carta, indice, visivel) {
  const { personagem, achada } = partida.cartas[indice];
  const estado = visivel ? PERSONAGENS[personagem] + (achada ? ', já encontrada' : '') : 'virada para baixo';
  carta.setAttribute('aria-label', `Carta ${indice + 1}: ${estado}`);
}

// A imagem só entra na página quando a carta abre, para ninguém colar pelo inspetor
function abrir(indice) {
  const carta = cartas[indice];
  carta.querySelector('.frente').src = `img/${partida.cartas[indice].personagem}.webp`;
  carta.classList.add('aberta');
  descrever(carta, indice, true);
}

function fechar(indice) {
  const carta = cartas[indice];
  carta.classList.remove('aberta', 'errou');
  descrever(carta, indice, false);
}

function fecharErro() {
  if (!erroAberto) return;
  clearTimeout(erroAberto.espera);
  erroAberto.indices.forEach(fechar);
  erroAberto = null;
}

function jogar(indice) {
  if (espiando || partida.terminou || fimAgendado) return;
  if (erroAberto?.indices.includes(indice)) return;
  fecharErro(); // não precisa esperar o erro fechar para continuar jogando

  const vezAntes = partida.vez;
  const jogada = partida.virar(indice);
  if (jogada.tipo === 'ignorada') return;

  relogio.comecar();
  abrir(indice);
  const nome = PERSONAGENS[partida.cartas[indice].personagem];

  if (jogada.tipo === 'virada') {
    Som.virar();
    avisar(nome);
  } else if (jogada.tipo === 'erro') {
    Som.erro();
    jogada.indices.forEach((i) => cartas[i].classList.add('errou'));
    erroAberto = { indices: jogada.indices, espera: setTimeout(fecharErro, TEMPO_DO_ERRO) };
    const passou = partida.vez !== vezAntes ? ` Vez de ${partida.jogadores[partida.vez].nome}.` : '';
    avisar(`${nome}. Não combina.${passou}`);
  } else {
    Som.acerto(partida.sequencia);
    jogada.indices.forEach((i) => {
      cartas[i].classList.remove('aberta');
      cartas[i].classList.add('achada');
      descrever(cartas[i], i, true);
      setTimeout(() => cartas[i]?.classList.add('acertou'), 380);
    });
    if (opcoes.modo !== 'dupla') mostrarGanho(cartas[indice], jogada.ganho);
    avisar(`${nome}. Acertou!`);
  }

  mostrarPlacar();
  if (jogada.tipo === 'fim') {
    relogio.parar();
    fimAgendado = setTimeout(() => acabar(true), 1100);
  }
}

function mostrarGanho(carta, ganho) {
  const etiqueta = Object.assign(document.createElement('span'), { className: 'ganho', textContent: `+${ganho}` });
  etiqueta.setAttribute('aria-hidden', 'true');
  carta.append(etiqueta);
  setTimeout(() => etiqueta.remove(), 900);
}

function mostrarNumero(id, valor) {
  const alvo = $(id);
  if (alvo.textContent === String(valor)) return;
  alvo.textContent = valor;
  alvo.classList.remove('bateu');
  void alvo.offsetWidth; // reinicia a animação
  alvo.classList.add('bateu');
}

function mostrarPlacar() {
  mostrarNumero('pontos', partida.pontos);
  mostrarNumero('jogadas', partida.jogadas);
  mostrarNumero('achados', `${partida.achados}/${partida.config.grupos}`);
  mostrarNumero('sequencia', partida.sequencia);
  partida.jogadores.forEach((jogador, i) => {
    const linha = $('numeros-dupla').children[i];
    linha.classList.toggle('na-vez', i === partida.vez);
    linha.firstElementChild.textContent = jogador.nome;
    linha.lastElementChild.textContent = jogador.grupos;
  });
  $('espiar').disabled = partida.espiadas === 0;
  $('espiar').title = 'Mostra todas as cartas por um instante. Uma vez por partida, custa 100 pontos.';
}

function espiar() {
  if (espiando || fimAgendado) return;
  fecharErro();
  if (!partida.espiar()) {
    avisar('Termine a jogada antes de espiar.');
    return;
  }
  relogio.comecar();
  const viradas = partida.cartas.map((c, i) => (c.achada ? -1 : i)).filter((i) => i >= 0);
  viradas.forEach(abrir);
  Som.virar();
  espiando = setTimeout(() => {
    viradas.forEach(fechar);
    espiando = null;
  }, TEMPO_DA_ESPIADA);
  mostrarPlacar();
}

function pausar() {
  if ($('pausa').open || $('fim').open || fimAgendado || !partida) return;
  relogio.parar();
  $('pausa').showModal();
}

function acabar(venceu) {
  limparEsperas();
  relogio.parar();
  const tempo = Math.floor(relogio.segundos);
  const { config, jogadores } = partida;
  const grupos = config.tamanho === 3 ? 'trios' : 'pares';
  let titulo;
  let texto;
  let resumo;

  if (opcoes.modo === 'dupla') {
    const vencedor = partida.vencedor();
    titulo = vencedor === null ? 'Deu empate' : `${jogadores[vencedor].nome} ganhou`;
    texto = `A partida durou ${formatarTempo(tempo)}.`;
    resumo = jogadores.map((j) => [j.nome, `${j.grupos} ${grupos}`]);
  } else if (venceu) {
    const pontos = partida.pontos + partida.bonusDeTempo(tempo);
    const chave = `recordes:${opcoes.dificuldade}:${opcoes.modo}`;
    const { lista, posicao } = entrarNoRanking(Dados.ler(chave, []), { nome: opcoes.nome1, pontos, tempo });
    Dados.salvar(chave, lista);
    titulo = posicao === 0 ? `Novo recorde, ${opcoes.nome1}` : `Mandou bem, ${opcoes.nome1}`;
    texto = posicao > 0 ? `Você ficou em ${posicao + 1}º lugar no ${config.nome}.` : `Você achou todos os ${grupos}.`;
    resumo = [
      ['Pontos', pontos], ['Tempo', formatarTempo(tempo)],
      ['Jogadas', partida.jogadas], ['Maior sequência', partida.maiorSequencia],
    ];
  } else {
    titulo = 'O tempo acabou';
    texto = `Faltou pouco: você achou ${partida.achados} de ${config.grupos} ${grupos}.`;
    if (partida.achados < config.grupos / 2) texto = `Você achou ${partida.achados} de ${config.grupos} ${grupos}.`;
    resumo = [['Pontos', partida.pontos], ['Jogadas', partida.jogadas]];
  }

  resultado = `Jogo da memória (${config.nome}): ${titulo}. ${resumo.map(([r, v]) => `${r}: ${v}`).join(', ')}.`;
  $('titulo-fim').textContent = titulo;
  $('texto-fim').textContent = texto;
  $('resumo-fim').replaceChildren(...resumo.map(([rotulo, valor]) => {
    const bloco = document.createElement('div');
    bloco.append(
      Object.assign(document.createElement('dt'), { textContent: rotulo }),
      Object.assign(document.createElement('dd'), { textContent: valor }),
    );
    return bloco;
  }));
  $('copiar').textContent = 'Copiar resultado';
  if ($('pausa').open) $('pausa').close();
  $('fim').showModal();
  if (venceu) { Som.vitoria(); soltarConfete(); } else Som.derrota();
}

function irParaInicio() {
  limparEsperas();
  relogio.zerar();
  trocarTela('inicio', () => { atualizarInicio(); $('nome1').focus({ preventScroll: true }); });
}

function avisar(texto) { $('aviso').textContent = texto; }

function ajustarGrade() {
  const mesa = $('mesa');
  if (!partida || !mesa.clientWidth) return;
  const vao = mesa.clientWidth < 500 ? 7 : 12;
  const grade = melhorGrade(cartas.length, mesa.clientWidth, mesa.clientHeight, vao);
  colunas = grade.colunas;
  tabuleiro.style.gap = `${vao}px`;
  tabuleiro.style.gridTemplateColumns = `repeat(${colunas}, ${Math.min(grade.larguraCarta, 230)}px)`;
}

/* ---------- eventos ---------- */

form.addEventListener('change', atualizarInicio);

form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  opcoes = lerForm();
  for (const id of opcoes.modo === 'dupla' ? ['nome1', 'nome2'] : ['nome1']) {
    if (!opcoes[id]) { $(id).value = ''; $(id).reportValidity(); return; }
  }
  Dados.salvar('escolhas', opcoes);
  trocarTela('partida', () => { novaPartida(); $('titulo-partida').focus({ preventScroll: true }); });
});

tabuleiro.addEventListener('click', ({ target }) => {
  const carta = target.closest('.carta');
  if (carta) jogar(Number(carta.dataset.indice));
});

tabuleiro.addEventListener('focusin', ({ target }) => {
  cartas.forEach((c) => { c.tabIndex = c === target ? 0 : -1; });
});

tabuleiro.addEventListener('keydown', (evento) => {
  const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colunas, ArrowUp: -colunas }[evento.key];
  if (!passo) return;
  evento.preventDefault();
  cartas[Number(document.activeElement.dataset.indice) + passo]?.focus();
});

$('pausar').addEventListener('click', pausar);
$('espiar').addEventListener('click', espiar);
$('reiniciar').addEventListener('click', novaPartida);
$('sair').addEventListener('click', irParaInicio);
$('continuar').addEventListener('click', () => $('pausa').close());
$('pausa').addEventListener('close', () => {
  const comecou = relogio.acumulado > 0;
  if (comecou && !partida.terminou && !$('fim').open) relogio.comecar();
});

$('de-novo').addEventListener('click', () => { $('fim').close('jogar'); novaPartida(); $('titulo-partida').focus({ preventScroll: true }); });
$('voltar').addEventListener('click', () => $('fim').close('inicio'));
$('fim').addEventListener('cancel', () => { $('fim').returnValue = 'inicio'; });
$('fim').addEventListener('close', () => { if ($('confete').popover) $('confete').hidePopover(); if ($('fim').returnValue !== 'jogar') irParaInicio(); });

$('copiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(resultado);
    $('copiar').textContent = 'Copiado';
  } catch {
    $('copiar').textContent = 'Não deu para copiar';
  }
});

document.querySelectorAll('[data-som]').forEach((botao) => botao.addEventListener('click', () => {
  Som.ligado = !Som.ligado;
  Dados.salvar('som', Som.ligado);
  atualizarSom();
  Som.virar();
}));

document.addEventListener('visibilitychange', () => { if (document.hidden && relogio.rodando) pausar(); });
new ResizeObserver(ajustarGrade).observe($('mesa'));

/* ---------- começo ---------- */

const salvas = Dados.ler('escolhas', {});
for (const [campo, valor] of Object.entries(salvas)) {
  if (form.elements[campo]) form.elements[campo].value = valor;
}
atualizarSom();
atualizarInicio();

// deixa as imagens prontas antes da primeira virada
addEventListener('load', () => {
  ['back', ...Object.keys(PERSONAGENS)].forEach((nome) => { new Image().src = `img/${nome}.webp`; });
});

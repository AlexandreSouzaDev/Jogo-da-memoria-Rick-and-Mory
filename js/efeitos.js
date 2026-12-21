// Sons feitos na hora com a Web Audio API, sem arquivo de áudio
const Som = {
  ligado: Dados.ler('som', true),
  contexto: null,

  nota(frequencia, inicio = 0, duracao = 0.12, tipo = 'triangle', volume = 0.12) {
    if (!this.ligado) return;
    this.contexto ||= new AudioContext();
    if (this.contexto.state === 'suspended') this.contexto.resume();
    const t = this.contexto.currentTime + inicio;
    const oscilador = this.contexto.createOscillator();
    const ganho = this.contexto.createGain();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(frequencia, t);
    ganho.gain.setValueAtTime(volume, t);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    oscilador.connect(ganho).connect(this.contexto.destination);
    oscilador.start(t);
    oscilador.stop(t + duracao);
  },

  virar() { this.nota(330, 0, 0.07); },
  // sobe de tom conforme a sequência de acertos
  acerto(sequencia) {
    const base = 440 * 2 ** (Math.min(sequencia - 1, 8) / 12);
    [1, 1.25, 1.5].forEach((n, i) => this.nota(base * n, i * 0.07, 0.18));
  },
  erro() { this.nota(170, 0.25, 0.16, 'square', 0.05); this.nota(130, 0.37, 0.2, 'square', 0.05); },
  vitoria() { [392, 494, 587, 784, 988].forEach((f, i) => this.nota(f, i * 0.11, 0.35)); },
  derrota() { [330, 277, 233, 175].forEach((f, i) => this.nota(f, i * 0.18, 0.35)); },
};

const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function soltarConfete() {
  if (semMovimento()) return;
  const tela = document.getElementById('confete');
  const ctx = tela.getContext('2d');
  const largura = tela.width = innerWidth;
  const altura = tela.height = innerHeight;
  const cores = ['#b2df28', '#00b5cc', '#f6d64a', '#ff8f5a', '#fbe9b0'];
  const papeis = Array.from({ length: 150 }, (_, i) => ({
    x: i % 2 ? 0 : largura, y: altura * 0.75,
    vx: (i % 2 ? 1 : -1) * (3 + Math.random() * largura / 95), vy: -8 - Math.random() * altura / 48,
    lado: 6 + Math.random() * 9, giro: Math.random() * 6, volta: Math.random() * 0.3 - 0.15,
    cor: cores[i % cores.length],
  }));
  // popover coloca o canvas por cima da janela aberta
  if (!tela.showPopover) return;
  tela.popover = 'manual';
  tela.showPopover();

  let anterior = performance.now();
  requestAnimationFrame(function quadro(agora) {
    const passo = Math.min((agora - anterior) / 16.7, 3);
    anterior = agora;
    ctx.clearRect(0, 0, largura, altura);
    let vivos = 0;
    for (const p of papeis) {
      p.vy += 0.38 * passo;
      p.vx *= 0.985 ** passo;
      p.x += p.vx * passo;
      p.y += p.vy * passo;
      p.giro += p.volta * passo;
      if (p.y < altura + 20) vivos++;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.giro);
      ctx.fillStyle = p.cor;
      ctx.fillRect(-p.lado / 2, -p.lado / 4, p.lado, p.lado / 2);
      ctx.restore();
    }
    if (vivos && tela.matches(':popover-open')) requestAnimationFrame(quadro);
    else if (tela.matches(':popover-open')) tela.hidePopover();
  });
}

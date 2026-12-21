// Guarda nome, som e recordes no navegador. Se o armazenamento estiver bloqueado, o jogo segue sem salvar.
const Dados = {
  ler(chave, padrao) {
    try {
      return JSON.parse(localStorage.getItem(`memoria:${chave}`)) ?? padrao;
    } catch {
      return padrao;
    }
  },
  salvar(chave, valor) {
    try {
      localStorage.setItem(`memoria:${chave}`, JSON.stringify(valor));
    } catch { /* sem armazenamento */ }
  },
};

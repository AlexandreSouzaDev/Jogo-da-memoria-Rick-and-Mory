# Jogo da memória: Rick and Morty

Jogo da memória feito com HTML, CSS e JavaScript puro, sem nenhuma dependência.

![Tela inicial](docs/inicio.webp)
![Partida em andamento](docs/partida.webp)

## O que tem

- Três dificuldades: 6 pares, 10 pares ou 8 trios
- Três modos: solo, contra o relógio e dupla no mesmo aparelho
- Pontos com bônus para acertos seguidos e para quem termina rápido
- Os 5 melhores resultados de cada combinação, salvos no navegador
- "Espiar", que mostra todas as cartas por um instante, uma vez por partida
- Pausa (automática quando você troca de aba) e sons gerados na hora pela Web Audio API
- Funciona no celular, só com o teclado e com leitor de tela

## Como rodar

Abra o `index.html` no navegador.

Para rodar os testes das regras (Node 22 ou mais novo):

```bash
npm test
```

## Pontuação

| Situação | Pontos |
| --- | --- |
| Acerto | 100, mais 50 para cada acerto seguido |
| Erro | -10 |
| Espiar | -100 |
| Cada segundo que sobrou do limite | 5 |

O limite é de 0:45 no Fácil, 1:40 no Normal e 3:00 no Difícil. No solo ele só conta para o bônus.

## Pastas

```
index.html
css/estilo.css
js/logica.js     regras do jogo, sem mexer na tela
js/dados.js      nome, som e recordes no localStorage
js/efeitos.js    sons e confete
js/app.js        telas, cartas e eventos
testes/          testes das regras
```

Projeto de fã, para estudo e sem fins comerciais. Os personagens e as imagens da série são dos seus donos.
A fonte Bricolage Grotesque usa a licença SIL OFL (`fonts/LICENSE.txt`).

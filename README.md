# Astra Legacy

**RPG de ação 2D em pixel art, jogável no navegador**, no computador e no celular.
Feito com **Phaser 4** e **TypeScript**, com história completa, sete chefes e
placar online com API própria.

### [▶ Jogue agora](https://samuelpeixoto121.github.io/proj_astra_legacy/)

![Batalha final contra Ignis, o Dragão das Sombras](docs/luta-ignis.gif)

> Ignis, o Dragão das Sombras, partiu a luz de Astra em fragmentos. Um viajante
> chega à Vila da Alvorada para recuperar um por um e devolver o céu ao reino.

[English summary](#english-summary)

## O jogo

- **História completa**: prólogo, seis capítulos e um final em cenas, com créditos
- **Oito áreas** com cenário, inimigos e perigos próprios (lama, gelo, lava, escuridão)
- **Sete chefes** com ataques avisados e brechas para contra-atacar; o último,
  Ignis, tem três fases
- **Combate**: mirar com o mouse, atacar, defender, rolar com invencibilidade e
  rebater projéteis
- **Progresso**: 10 níveis, equipamentos que mudam o visual do herói, 13 conquistas,
  salvamento automático e Novo Jogo+
- **Modo Arena**: os sete chefes em sequência, com cronômetro e **placar online**
- **Português e inglês**, texto grande e modo daltônico
- **Celular**: joystick virtual e botões na tela

| | |
|---|---|
| ![Colosso de Gelo derrubando estalactites](docs/luta-colosso.gif) | ![Volta para a Vila da Alvorada no final do jogo](docs/final-vila.gif) |
| **Colosso de Gelo**, chefe dos Picos Congelados | **O final**: a volta para casa ao amanhecer |
| ![Floresta Sussurrante](docs/floresta.jpg) | ![Pântano Sombrio](docs/pantano.jpg) |
| **Floresta Sussurrante** | **Pântano Sombrio** |
| ![Terras Vulcânicas](docs/vulcao.jpg) | ![Cidadela em Ruínas](docs/cidadela.jpg) |
| **Terras Vulcânicas** | **Cidadela em Ruínas** |
| ![Inventário](docs/inventario.jpg) | ![Controles de toque no celular](docs/celular.jpg) |
| **Equipamento** com atributos e raridades | **No celular**, com controles de toque |
| ![Ruínas do Santuário](docs/ruinas.jpg) | ![A vila depois do final](docs/mundo-em-paz.jpg) |
| **Ruínas do Santuário** | **Mundo em paz**: a vila depois do final |

## Controles

| Tecla | Ação |
|---|---|
| `W` `A` `S` `D` ou setas | Mover |
| Mouse esquerdo ou `J` | Mirar e atacar |
| Mouse direito | Defender |
| `Espaço` | Rolar |
| `Shift` | Correr |
| `Q` | Beber poção |
| `E` | Conversar e interagir |
| `Tab` | Equipamento |
| `Esc` | Menu |
| `L` / `M` | Idioma / som |

No celular, deite o aparelho: o joystick fica à esquerda e os botões, à direita.

## Tecnologias

| Parte | Ferramentas |
|---|---|
| Jogo | [Phaser 4](https://phaser.io/), [TypeScript](https://www.typescriptlang.org/) em modo `strict`, [Vite](https://vite.dev/) |
| Arte e som | Pixel art gerada por scripts em TypeScript; som e música pela Web Audio API |
| API do placar | Node.js, Express 5, Sequelize e MySQL ([detalhes](api/README.md)) |
| Testes | Vitest e Supertest |
| Publicação | GitHub Actions + GitHub Pages (jogo) e Render (API) |

A API publicada guarda o placar em memória e "dorme" sem uso: a primeira
chamada pode demorar, e os tempos voltam aos exemplos quando ela reinicia.

## Como rodar

Precisa do [Node.js](https://nodejs.org/) 22.18 ou mais recente e do Git.

```bash
git clone https://github.com/SamuelPeixoto121/proj_astra_legacy.git
cd proj_astra_legacy
npm install
npm run dev
```

Abra **http://localhost:5173**. O jogo funciona sem a API; só o placar online
fica desligado.

| Comando | O que faz |
|---|---|
| `npm run dev` | Jogo em modo de desenvolvimento |
| `npm run dev -- --host` | O mesmo, acessível pelo celular na mesma rede |
| `npm test` | Testes automatizados |
| `npm run build` | Verifica os tipos e gera a versão final em `dist/` |
| `npm run sprites` | Gera de novo as imagens em pixel art |
| `npm run balance` | Mostra a tabela de balanceamento dos chefes |

## Como o código está organizado

```
src/
├── config.ts      Números do jogo: vida, dano, velocidade, tempos
├── scenes/        Telas e áreas (AreaScene é a base de todas as áreas)
├── characters/    Herói, Ancião, inimigos e chefes
├── world/         Cenários, iluminação, clima e cenas do final
├── effects/       Efeitos visuais do combate
├── systems/       Regras: progresso, níveis, itens, Arena, placar, save
├── ui/            Menus, painéis e controles de toque
├── audio/         Efeitos sonoros e música gerados por código
└── i18n/          Textos em português e inglês

scripts/pixel-art/ Scripts que desenham os sprites e cenários
api/               API do placar online
```

### Decisões de projeto

- **Cena-base para as áreas.** `AreaScene` cuida do herói e coordena o resto.
  Cada área herda dela e descreve só o próprio cenário e chefe.
- **Partes independentes.** Diálogo, tela de derrota, checkpoints e inteligência
  dos inimigos são classes separadas, que recebem da cena só o que precisam.
- **Chefes como máquinas de estados.** Cada chefe alterna entre esperar, avisar,
  atacar e se recuperar, o que cria brechas claras para o jogador.
- **Balanceamento separado da lógica.** Os números ficam em `config.ts`, e um
  script calcula quantos golpes cada luta exige antes de testar jogando.
- **Arena sem duplicar código.** Ela reaproveita as próprias cenas dos chefes,
  sem mexer no save do jogador.
- **Save robusto.** O salvamento tem versão e é validado campo a campo: um save
  antigo ou corrompido não trava o jogo.
- **Placar que não derruba o jogo.** Se a API estiver fora do ar, o jogador vê
  um aviso e continua. A API valida tudo o que recebe.

## Autor

**Samuel Peixoto**, estudante de Ciência da Computação:
[github.com/SamuelPeixoto121](https://github.com/SamuelPeixoto121)

---

## English summary

**Astra Legacy** is a 2D pixel art action RPG that runs in the browser, on
desktop and mobile. It has a complete story (prologue, six chapters and an
ending told in scenes), eight areas, seven boss fights, leveling, equipment,
13 achievements, New Game+ and a boss rush Arena with an online leaderboard.

Built with **Phaser 4**, **TypeScript** (strict) and **Vite**. The leaderboard is
a separate **Node.js, Express and Sequelize** API. Sprites are generated by
TypeScript scripts, and all sound and music by the Web Audio API. Game rules and
the API are covered by automated tests (**Vitest**, **Supertest**), and GitHub
Actions publishes every push to `main`.

**[Play it in your browser](https://samuelpeixoto121.github.io/proj_astra_legacy/)**.
Press `L` in the game to switch to English.

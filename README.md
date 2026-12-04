# Astra Legacy

**RPG de ação 2D de fantasia sombria**, com visão de cima, feito com Phaser 4 e TypeScript.

### [▶ Jogue agora no navegador](https://samuelpeixoto121.github.io/proj_astra_legacy/)

API do placar online: [astra-legacy-api.onrender.com](https://astra-legacy-api.onrender.com/scores/top)
(Top 10 em JSON; detalhes em [`api/README.md`](api/README.md))

![Captura de tela do Astra Legacy](docs/screenshot.png)

> O mundo foi devastado por Ignis, o Dragão das Sombras, que destruiu o Fragmento
> Central de Astra. Você chega ao Vilarejo da Alvorada no momento em que uma
> corrupção antiga começa a consumir a Floresta Sussurrante.

A história está **completa**: prólogo, **seis capítulos** e um final com créditos.

- **Prólogo — A Floresta Sussurrante:** converse com o Ancião da Alvorada,
  derrote o Lobo Corrompido e enfrente Kael, o Senhor da Corrupção.
- **Capítulo 1 — O Primeiro Fragmento:** atravesse a barreira de corrupção até
  as Ruínas do Santuário, vença a Sentinela de Pedra e recupere o primeiro
  Fragmento Astral.
- **Capítulo 2 — O Segundo Fragmento:** atravesse o portal atrás do altar até o
  Pântano Sombrio, sobreviva aos Espíritos do Pântano e derrote a Feiticeira do
  Pântano para recuperar o segundo Fragmento Astral.
- **Capítulo 3 — O Terceiro Fragmento:** cruze o portal gelado até os Picos
  Congelados, escorregue pelo gelo em meio à nevasca, passe pelos Cavaleiros
  de Gelo e vença o Colosso de Gelo, um chefe de duas fases, para recuperar o
  terceiro Fragmento Astral.
- **Capítulo 4 — O Quarto Fragmento:** atravesse o portal de fogo até as Terras
  Vulcânicas, cruze os rios de lava rolando, cuidado com as Brasas Vivas que
  explodem, e derrote o Arauto de Ignis para recuperar o quarto Fragmento Astral.
- **Capítulo 5 — O Quinto Fragmento:** volte ao Ancião, que rompe o Selo Astral
  a oeste da vila, e atravesse o escuro Cemitério de Dragões acendendo tochas,
  enquanto a sombra de Ignis cruza o céu. Vença os Espectros e o Cavaleiro
  Dracônico num duelo para recuperar o quinto Fragmento Astral.
- **Capítulo 6 — O Dragão das Sombras:** o Ancião une os cinco fragmentos e abre
  o Portal Astral até a Cidadela em Ruínas, a antiga capital de Astra. Suba as
  ruas em chamas, entre no castelo e, no Salão do Tesouro, enfrente **Ignis**,
  que desce do céu pelo teto: uma batalha final em três fases. Depois, o
  Fragmento Central volta a brilhar e os créditos sobem.

## Capturas

| | |
|---|---|
| ![Cidadela em Ruínas com fogo nos escombros e inimigos](docs/citadel.png) | ![Ignis descendo do céu pelo teto do Salão do Tesouro](docs/ignis-descent.png) |
| **Cidadela em Ruínas:** a antiga capital de Astra ainda arde | **A descida de Ignis:** o dragão desce do céu pelo teto do Salão do Tesouro |
| ![Ignis voando e lançando bolas de fogo](docs/ignis-flight.png) | ![O Fragmento Central restaurado no Salão do Tesouro](docs/central-fragment.png) |
| **Segunda fase:** Ignis voa e faz chover bolas de fogo | **O final:** o Fragmento Central volta a brilhar |
| ![Cemitério de Dragões no escuro, com tochas acesas e Espectros](docs/graveyard-torches.png) | ![Espectros sólidos na luz de uma tocha](docs/spectres.png) |
| **Cemitério de Dragões:** o herói enxerga só perto de si e das tochas que acende | **Espectros:** intangíveis no escuro, só podem ser atingidos na luz das tochas |
| ![Cavaleiro Dracônico erguendo a espada enquanto a sombra de Ignis passa](docs/dragon-knight.png) | ![Terras Vulcânicas com rios de lava e o portal de fogo](docs/volcano-lava.png) |
| **Cavaleiro Dracônico:** um duelo, enquanto a sombra de Ignis cruza o céu | **Terras Vulcânicas:** rios de lava queimam quem pisa (rolar por cima é seguro) |
| ![Brasa Viva com o pavio aceso e o círculo da explosão](docs/ember.png) | ![Arauto de Ignis com uma coluna de fogo e poças queimando](docs/herald.png) |
| **Brasa Viva:** acende o pavio e explode; dá para apagá-la antes | **Arauto de Ignis:** colunas de fogo deixam poças que queimam |
| ![Picos Congelados com gelo, nevasca e Cavaleiros de Gelo](docs/peaks.png) | ![Colosso de Gelo soltando uma linha de espinhos](docs/boss-spikes.png) |
| **Picos Congelados:** gelo escorregadio, nevasca e Cavaleiros de Gelo | **Colosso de Gelo:** a linha de espinhos brota em direção ao herói |
| ![Espírito do Inverno lançando estilhaços em círculo](docs/boss-spirit.png) | ![Inventário com atributos, herói e mochila](docs/inventory.png) |
| **Segunda fase:** a armadura se parte e surge o Espírito do Inverno | **Inventário (Tab):** raridades, arrastar e soltar e comparação de atributos |

## Funcionalidades

- **Movimentação em 8 direções** com colisão no cenário e câmera que acompanha o herói
- **Combate corpo a corpo** com alcance e direção do golpe, efeitos de corte,
  impacto, números de dano e barras de vida. Cada golpe que acerta (menos o que
  derrota) **congela a ação por um instante** (*hit-stop*), o que dá peso aos golpes
- **Rolamento** (Shift) com invencibilidade: dá para rolar através da investida
  de Kael, para fora do golpe em área da Sentinela ou por dentro de projéteis
- **Inimigos com perseguição**: o Lobo Corrompido da missão e Aranhas Corrompidas
  espalhadas pelos mapas
- **Inimigos à distância**: Espíritos do Pântano flutuam por cima das árvores,
  mantêm distância e disparam projéteis com aviso. Os projéteis batem nas
  árvores e podem ser **rebatidos com a espada**
- **Inimigos com escudo**: os Cavaleiros de Gelo bloqueiam golpes de frente;
  é preciso atacar pelas costas ou logo depois do golpe deles, quando baixam
  a guarda
- **Inimigos que explodem**: as Brasas Vivas correm até o herói, acendem o
  pavio e explodem; dá para apagá-las antes ou usar a explosão contra os
  outros inimigos
- **Inimigos intangíveis**: no escuro, os Espectros são atravessados pelos
  golpes; é preciso atraí-los para a luz de uma tocha acesa
- **Escuridão e tochas**: no Cemitério de Dragões o herói enxerga só em volta
  de si e das tochas que acende; cada tocha acesa clareia um pouco o mapa
- **Sete chefes com estilos diferentes**: Kael faz **investidas** com aviso; a
  Sentinela de Pedra **golpeia o chão em área**; a Feiticeira do Pântano ataca
  de longe com **rajadas em leque**, **teleporta** quando o herói se aproxima,
  lança **marcas sombrias** no chão e fica furiosa com metade da vida; o
  **Colosso de Gelo tem duas fases**: solta linhas de espinhos de gelo e, com
  metade da vida, a armadura se parte e vira o Espírito do Inverno, rápido,
  que lança estilhaços em círculo e avança em linha reta; o **Arauto de
  Ignis** ergue **colunas de fogo** que deixam poças queimando (a arena vai
  ficando perigosa), explode em chamas quando o herói chega perto e invoca
  Brasas Vivas; o **Cavaleiro Dracônico** é um duelo: combo de três golpes
  com brecha no fim, **guarda que apara e contra-ataca** e salto até o herói
- **Batalha final contra Ignis** em três fases: no chão (garras, giro da
  cauda e **sopro de fogo em cone**), no ar (bolas de fogo e mergulhos, com
  brechas quando ele pousa) e furioso (o **chão se quebra** em fendas de fogo).
  Ele chega numa cena: desce do céu pelo buraco no teto do Salão do Tesouro
- **Final com cena e créditos**: o Fragmento Central se reconstrói, o desfecho
  é contado e os créditos sobem; depois dá para continuar explorando o mundo
  em paz
- **Terreno que interfere**: poças de lama no pântano deixam o herói mais
  lento; placas de gelo nos picos fazem o herói escorregar; rios de lava nas
  Terras Vulcânicas e fogo nos escombros da Cidadela queimam (rolar por cima é
  seguro)
- **Poções de cura** (Q): inimigos às vezes deixam cair uma, chefes sempre
  deixam; o herói carrega até 3, e tocar numa Pedra Astral recarrega todas
- **Equipamentos e inventário** (Tab): cada chefe deixa um item (Lâmina
  Corrompida, Armadura de Pedra, Amuleto do Pântano, Lâmina Glacial, Manto de
  Brasas, Coração de Dragão) que muda
  os atributos e as cores do herói. O inventário tem três colunas (atributos,
  herói com os espaços em volta e mochila em grade), **raridade por cor**,
  **arrastar e soltar** e comparação dos atributos antes de trocar. Também dá
  para lutar **no soco** (sem arma) ou **sem armadura**
- **Níveis e experiência**: inimigos e chefes dão XP (o número dourado "+8 XP"
  aparece onde caem). São 10 níveis, e cada um dá **mais vida e mais dano** e
  enche a vida do herói. A curva foi pensada para cerca de um nível por chefe,
  chegando ao nível máximo antes de Ignis. O HUD mostra o nível e uma barra de
  XP, e o inventário mostra quanto falta para o próximo nível
- **Novo Jogo+**: depois de derrotar Ignis, a tela inicial libera o Novo Jogo+.
  A história recomeça, mas o herói **mantém o nível e os itens**, e inimigos e
  chefes ficam com **50% mais vida e dano** a cada volta (NG+2, NG+3...). O HUD
  mostra em qual volta você está
- **Modo Arena**: depois de zerar o jogo, a tela inicial libera a Arena, com os
  **7 chefes em sequência**, cada um no seu cenário. Vencer um chefe recupera
  30% da vida e chama o próximo; perder encerra a tentativa. Um **cronômetro**
  conta só o tempo de luta, e a tela de resultado mostra o tempo, os chefes
  derrotados e o **recorde** (guardado no navegador). A Arena usa o nível e o
  equipamento do save, sempre na dificuldade normal, e não altera o save
- **Placar online da Arena**: no fim da tentativa dá para **enviar o tempo**
  com um nome e ver o **Top 10**, com o seu tempo em destaque. Uma API própria
  (Node.js + Express + Sequelize, pasta [`api/`](api/README.md)) valida e guarda
  os tempos. Se ela estiver fora do ar, o jogo avisa e a Arena segue normal.
  Na [demonstração publicada](https://astra-legacy-api.onrender.com/scores/top)
  (Render grátis) o placar fica em memória: ele volta a ter só 3 tempos de
  exemplo quando a API reinicia, e a primeira chamada depois de um tempo sem
  uso pode demorar (a API "dorme")
- **13 conquistas** (Primeiro Duelo, Intocável, Campeão da Arena, Espelho...): um
  aviso com som aparece ao desbloquear, e a lista fica na tela inicial e no
  menu de pausa. Elas valem para sempre, mesmo começando um jogo novo
- **Várias áreas** ligadas por passagens, com transição de tela e o nome da área
  aparecendo ao entrar
- **Tela inicial** com Continuar / Novo Jogo+ / Arena / Novo jogo (com
  confirmação antes de apagar o progresso) / Opções / Conquistas, céu noturno
  animado e navegação por teclado, mouse ou toque
- **Jogável no celular**: em telas de toque aparecem um **joystick virtual** e
  botões (Atacar, Rolar, Poção, Usar, Bolsa, Menu). O jogo ocupa a tela
  inteira, a página não rola nem dá zoom durante o jogo, e com o celular em pé
  um aviso pede para girar. Teclado e toque funcionam juntos: os botões somem
  ao usar o teclado e voltam no primeiro toque
- **Menu de pausa** (Esc): o jogo congela por completo, com Opções,
  Conquistas e volta à tela inicial
- **Acessibilidade** (painel **Opções**, na tela inicial e na pausa, junto com
  idioma e som): **texto grande** (25% maior em todo o jogo, com o HUD se
  reorganizando sozinho) e **modo daltônico**, em que os avisos de ataque
  deixam de depender do vermelho (ficam amarelos, com contorno branco e um
  anel de alvo) e a raridade dos itens também aparece por marcas (1 a 4
  losangos). As escolhas ficam guardadas no navegador
- **Sistema de missões** em etapas e **diálogos** que mudam conforme o progresso
- **Salvamento automático** e **checkpoints** (Pedras Astrais): ao ser derrotado,
  o jogador volta ao último checkpoint sem perder o progresso
- **Português e inglês**: todo o jogo e a página trocam de idioma na hora
- **Animações procedurais**: caminhada, golpe de espada e efeitos de dano
- **Herói com poses por direção**: frente, costas e perfil, montadas a partir
  de uma tabela de dados (a esquerda é o perfil espelhado)
- **Som e música gerados por código** (Web Audio API): efeitos de combate e
  música ambiente que muda por área, com tambores nas lutas contra chefes
- Todos os gráficos e sons são **criados por código**, sem imagens nem arquivos de áudio

## Controles

| Tecla | Ação |
|---|---|
| `W` `A` `S` `D` / setas | Mover |
| `J` | Atacar |
| `Shift` | Rolar (invencível durante o rolamento) |
| `Q` | Beber uma poção de cura |
| `Tab` | Inventário (equipar e tirar arma, armadura e amuleto; dá para arrastar) |
| `E` | Conversar / avançar diálogo |
| `L` | Trocar idioma (PT/EN) |
| `M` | Ligar/desligar o som |
| `Esc` | Menu de pausa (Continuar, Opções, Conquistas, Tela inicial) |
| `R` | Voltar ao último checkpoint (na tela de derrota) |
| `Enter` | Continuar explorando (na tela de vitória) |
| `N` | Começar um novo jogo (na tela de derrota) |

No celular ou tablet: arraste o dedo na metade esquerda da tela para andar
(o joystick aparece onde você tocar) e use os botões da direita. **Bolsa**
abre o inventário (feche no ✕) e **Menu** abre a pausa. Para testar no
computador: no Chrome, `F12` e depois `Ctrl+Shift+M` (modo celular).

## Como rodar

Pré-requisitos: [Node.js](https://nodejs.org/) 22.18 ou mais recente (o projeto
usa o 24) e Git.

```bash
git clone https://github.com/SamuelPeixoto121/proj_astra_legacy.git
cd proj_astra_legacy
npm install
npm run dev
```

Depois abra **http://localhost:5173** no navegador.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com recarregamento automático |
| `npm run typecheck` | Verifica os tipos do TypeScript |
| `npm run build` | Verifica os tipos e gera a versão de produção em `dist/` |
| `npm run preview` | Abre a versão de produção localmente |
| `npm test` | Roda os testes automatizados (Vitest) |
| `npm run test:watch` | Roda os testes de novo a cada alteração |
| `npm run balance` | Tabela de balanceamento dos chefes (1ª jogada e Novo Jogo+) |

O placar online da Arena usa a API da pasta `api/`. No `npm run dev` o jogo
procura a API em `http://localhost:3000`; para rodá-la, veja
[`api/README.md`](api/README.md). Sem a API, o jogo funciona normalmente e só
o placar fica indisponível.

A cada push na branch `main`, o GitHub Actions gera o build e publica o jogo
automaticamente no GitHub Pages (`.github/workflows/deploy.yml`). O endereço
da API publicada vem da variável `SCORES_API_URL` do repositório (Settings →
Secrets and variables → Actions → Variables).

## Tecnologias

- **[Phaser 4](https://phaser.io/)**: engine de jogos 2D (renderização, física Arcade, tweens)
- **[TypeScript](https://www.typescriptlang.org/)** em modo `strict`
- **[Vite](https://vite.dev/)**: servidor de desenvolvimento e build
- **[Vitest](https://vitest.dev/)**: testes automatizados
- **API do placar** ([`api/`](api/README.md)): **Node.js**, **Express 5**,
  **Sequelize** + **MySQL** (local) e testes com **Vitest + Supertest**;
  publicada no **Render** (lá, com o placar em memória)

## Arquitetura

```
src/
├── main.ts                    Configuração do Phaser e ponto de entrada
├── config.ts                  Balanceamento: vida, dano, velocidade, checkpoints
├── types.ts                   Tipos compartilhados
├── i18n/
│   ├── texts.ts               Todos os textos em PT e EN
│   └── page.ts                Tradução da página HTML ao redor do jogo
├── scenes/
│   ├── TitleScene.ts          Tela inicial: Continuar, Novo Jogo+, Arena, Novo jogo, Opções, Conquistas
│   ├── PauseScene.ts          Menu de pausa, aberto por cima da área
│   ├── EquipmentScene.ts      Inventário (Tab), aberto por cima da área
│   ├── AreaScene.ts           Cena-base: herói, HUD, diálogo, combate, checkpoints
│   ├── ForestScene.ts         Floresta Sussurrante (prólogo)
│   ├── RuinsScene.ts          Ruínas do Santuário (Capítulo 1)
│   ├── SwampScene.ts          Pântano Sombrio (Capítulo 2)
│   ├── PeaksScene.ts          Picos Congelados (Capítulo 3)
│   ├── VolcanoScene.ts        Terras Vulcânicas (Capítulo 4)
│   ├── GraveyardScene.ts      Cemitério de Dragões (Capítulo 5)
│   ├── CitadelScene.ts        Cidadela em Ruínas (Capítulo 6)
│   ├── HoardScene.ts          Salão do Tesouro: a batalha final contra Ignis
│   ├── ArenaResultScene.ts    Resultado da Arena (tempo, recorde, tentar de novo)
│   └── EndingScene.ts         Final: desfecho e créditos
├── characters/                Herói, Ancião, inimigos comuns e chefes
├── world/                     Cenários, geometria, escuridão, tochas, selo, portal e Fragmento Astral
├── effects/                   Efeitos visuais de combate
├── audio/                     Motor de áudio, efeitos sonoros e música gerados por código
├── ui/                        Menu, painéis (opções, conquistas, Top 10), campo de nome, aviso de conquista, ícones dos itens, controles de toque
├── utils/                     Formas auxiliares de desenho, direção do joystick, teclas de atalho
└── systems/
    ├── progress.ts            Progresso do jogador, compartilhado entre as áreas
    ├── preferences.ts         Preferências (idioma, tamanho do texto, modo daltônico) fora do save
    ├── enemies.ts             Tipos de inimigos descritos por dados
    ├── projectiles.ts         Projéteis (inimigos e chefes que atacam de longe)
    ├── bosses.ts              Partes comuns dos chefes
    ├── equipment.ts           Itens, raridades e atributos do herói
    ├── leveling.ts            Níveis: XP → nível, vida máxima e bônus de dano
    ├── difficulty.ts          Novo Jogo+: inimigos mais fortes a cada volta
    ├── achievements.ts        Conquistas, guardadas à parte do save
    ├── arena.ts               Modo Arena: ordem dos chefes, cura, cronômetro
    ├── arenaRecord.ts         Recorde da Arena, guardado à parte do save
    ├── leaderboard.ts         Placar online: envio do tempo e Top 10 (fala com a API)
    ├── saveGame.ts            Salvamento no navegador
    └── __tests__/             Testes automatizados (níveis, equipamento, Novo Jogo+, Arena, recorde, placar, preferências, controles)

api/                           API do placar (projeto à parte; ver api/README.md)
```

Algumas decisões do projeto:

- **Separação entre regras e aparência.** A cena cuida da lógica. Os personagens,
  o cenário e os efeitos ficam em módulos próprios que só desenham.
- **Textos centralizados.** Todo texto visível fica em `i18n/texts.ts`, com tipagem
  que obriga a ter as duas traduções. Trocar de idioma atualiza o jogo inteiro e,
  por meio de um evento, a página HTML, sem o jogo depender do HTML.
- **Balanceamento em um só lugar.** Vida, dano, velocidade e alcance ficam em
  `config.ts`, separados da lógica. O script `scripts/balance.mjs`
  (`npm run balance`) lê esses mesmos números e mostra, para cada chefe,
  quantos golpes o herói precisa para vencer e quantos aguenta, na primeira
  jogada e no Novo Jogo+. Assim dá para ver o efeito de um ajuste antes de jogar.
- **Save robusto.** O salvamento tem número de versão e é validado campo a campo
  ao carregar: um save corrompido ou antigo é ignorado em vez de travar o jogo.
- **Nível calculado, não guardado.** O save guarda só o XP total; o nível, a
  vida máxima e o bônus de dano são calculados a partir dele, então nunca ficam
  fora de sincronia. Saves feitos antes dos níveis recebem o XP correspondente
  ao ponto da história em que estão.
- **Testes automatizados.** As regras que não dependem da tela (níveis e XP,
  atributos do equipamento, dificuldade do Novo Jogo+, Arena e recorde, placar
  online, preferências e controles de toque) têm testes com Vitest em
  `src/systems/__tests__/` (`npm test`). Os valores esperados vêm do próprio
  `config.ts`, então um ajuste de balanceamento não quebra os testes, mas uma
  regra errada sim. A API tem os próprios testes (`npm test` dentro de `api/`).
- **Arena sem duplicar chefes.** O comportamento de cada chefe fica na cena da
  área dele. Em vez de copiar os 7 chefes para uma cena nova, a Arena abre a
  própria cena de cada chefe num "modo arena": coloca o progresso na etapa da
  história em que o chefe está vivo e o herói perto dele, sem inimigos comuns,
  itens nem XP. O salvamento fica desligado durante a Arena, e ao sair o
  progresso volta a ser o do save.
- **Recorde pronto para um placar.** O recorde da Arena é guardado como
  `{ tempo em ms, chefes derrotados, data }`: o mesmo formato que um placar
  online pode receber. A melhor tentativa é a que derrota mais chefes; com o
  mesmo número, a de menor tempo.
- **Placar online que nunca trava o jogo.** O módulo do placar não lança erro:
  API fora do ar, lenta ou com resposta estranha vira um aviso na tela. A API
  não confia no navegador (valida nome, tempo e chefes, limita o tamanho do
  JSON e só aceita o site do jogo via CORS). As rotas recebem o "repositório"
  de fora: MySQL no computador, memória na demonstração publicada e nos testes.
- **Conquistas fora do save.** Ficam guardadas à parte (como o idioma), então
  um jogo novo não as apaga e o formato do save não precisou mudar. Saves
  antigos recebem na hora as conquistas do que já foi feito.
- **Personagem = corpo físico + desenho.** Cada personagem tem um retângulo
  invisível com física e um desenho que o acompanha. A perseguição dos inimigos
  é uma função só, reaproveitada por todos eles e pelos chefes.
- **Inimigos orientados a dados.** Cada tipo de inimigo é um registro com
  atributos, cores, barra de vida e função de desenho (`systems/enemies.ts`).
  A cena trata todos da mesma forma: adicionar um inimigo novo não exige
  mudar a lógica de combate.
- **Cena-base para as áreas.** Herói, HUD, diálogo, combate, checkpoints e
  passagens ficam em `AreaScene`. Cada área herda dela e só descreve o próprio
  cenário, personagens e regras da missão.
- **Progresso separado das cenas.** O estado da missão fica em um módulo
  compartilhado (`systems/progress.ts`), que é o que vai para o save. Por isso
  trocar de área ou reiniciar não perde nada.
- **Chefes com estados.** Cada chefe funciona como uma máquina de estados. A
  Feiticeira, por exemplo: esperando → flutuando ⇄ conjurando / lançando marcas
  / teleportando → derrotada. Isso deixa o comportamento previsível e fácil de
  ajustar, e cria brechas claras para o jogador (ela não teleporta enquanto conjura).
- **Ataque à distância reaproveitável.** Inimigos e chefes usam o mesmo sistema
  de projéteis (`systems/projectiles.ts`); um inimigo novo que atira só precisa
  declarar os dados do tiro.

## Próximos passos

- [x] Animações do herói por direção
- [x] Novos inimigos e áreas
- [x] Capítulo 1: o primeiro Fragmento Astral
- [x] Capítulo 2: o segundo Fragmento Astral
- [x] Capítulo 3: o terceiro Fragmento Astral
- [x] Capítulo 4: o quarto Fragmento Astral
- [x] Capítulo 5: o quinto Fragmento Astral
- [x] Capítulo 6: a batalha final contra Ignis e o final do jogo
- [x] Poções de cura, equipamentos e inventário
- [x] Níveis e experiência
- [x] Novo Jogo+ (inimigos mais fortes, mantendo nível e itens)
- [x] Conquistas
- [x] Testes automatizados (Vitest)
- [x] Modo Arena (os 7 chefes em sequência, com cronômetro e recorde)
- [x] Placar online da Arena (API própria com Express + Sequelize)
- [x] Controles por toque (jogável no celular)
- [x] Acessibilidade: tamanho de texto e modo daltônico
- [ ] Mais áreas para explorar depois do final

## Autor

Desenvolvido por **Samuel Peixoto**: [github.com/SamuelPeixoto121](https://github.com/SamuelPeixoto121)

---

### English summary

**Astra Legacy** is a top-down 2D dark fantasy action RPG built with **Phaser 4**,
**TypeScript** (strict) and **Vite**. The complete story (a prologue, six chapters and an ending with credits) features
8-direction movement, directional melee combat with visual effects and hit-stop, a dodge roll,
**XP and 10 levels** (more health and damage per level), a **New Game+** mode
(keep your level and items while enemies grow stronger each cycle),
**13 achievements** that persist across new games, an unlockable **Boss Rush
Arena** (all seven bosses back to back, with a timer, a local best time and an
**online leaderboard** backed by its own Node.js/Express/Sequelize API),
data-driven enemies (including ranged ones with deflectable projectiles and
shielded knights that block frontal attacks, living embers that explode, and
spectres that can only be hit inside torchlight), **seven boss fights** (a
telegraphed charge, an area slam, a teleporting sorceress with projectile
volleys, a two-phase ice colossus, a fire herald whose columns leave burning
pools, a dragon knight duel with combos, parries and counters, and a
**three-phase final battle against Ignis**, the dragon, who descends from the
sky into a treasure hall), a dark
graveyard lit by torches, slippery ice, slowing mud and burning lava,
healing potions, a
drag-and-drop inventory with item rarities and stat comparison, multiple areas
with transitions, a staged quest system, dialogue, **autosave with checkpoints**,
full **Portuguese/English** localization, and accessibility options (large
text and a colorblind mode). All graphics, sound effects and
music are generated procedurally in code (Web Audio API) — no image or audio files.
The core game rules (leveling, equipment stats, New Game+ scaling, the Arena and its records,
the online leaderboard, preferences and touch controls) are covered by automated tests with
**Vitest** (`npm test`); the API has its own tests. Leaderboard API (demo, in-memory):
[astra-legacy-api.onrender.com](https://astra-legacy-api.onrender.com/scores/top).

**[Play it in your browser](https://samuelpeixoto121.github.io/proj_astra_legacy/)**,
or run it locally with `npm install` and `npm run dev`, then open http://localhost:5173.
Controls: WASD/arrows to move, J to attack, Shift to roll, Q to drink a potion, Tab for the inventory, E to interact, L to switch language, M to toggle sound, Esc for the pause menu. On phones and tablets, a virtual joystick and on-screen buttons appear automatically.

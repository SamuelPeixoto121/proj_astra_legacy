// Ponto de entrada: configura o Phaser e inicia o jogo.

import Phaser from "phaser";
import "./style.css";
import { TitleScene } from "./scenes/TitleScene";
import { ForestScene } from "./scenes/ForestScene";
import { RuinsScene } from "./scenes/RuinsScene";
import { SwampScene } from "./scenes/SwampScene";
import { PeaksScene } from "./scenes/PeaksScene";
import { VolcanoScene } from "./scenes/VolcanoScene";
import { GraveyardScene } from "./scenes/GraveyardScene";
import { CitadelScene } from "./scenes/CitadelScene";
import { HoardScene } from "./scenes/HoardScene";
import { PauseScene } from "./scenes/PauseScene";
import { EquipmentScene } from "./scenes/EquipmentScene";
import { EndingScene } from "./scenes/EndingScene";
import { ArenaResultScene } from "./scenes/ArenaResultScene";
import { LANGUAGE_CHANGED_EVENT, updatePageLanguage } from "./i18n/page";
import { audio } from "./audio/engine";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 960,
  height: 540,
  backgroundColor: "#17251b",
  pixelArt: true,
  antialias: false,
  // Até 3 dedos ao mesmo tempo (joystick + botões, ver ui/touchControls.ts).
  // touch: true escuta o toque sempre, mesmo se o jogo abriu sem tela de
  // toque (ex.: ligar o modo celular do F12 com o jogo já aberto). Sem isso,
  // tocar nos botões funcionava (o navegador imita um clique), mas arrastar o
  // joystick não.
  input: {
    activePointers: 3,
    touch: true,
  },
  // O tamanho do jogo é ajustado por fitGameToScreen() (logo abaixo).
  scale: {
    mode: Phaser.Scale.NONE,
    // O canvas sempre ocupa a caixa inteira, então não precisa centralizar.
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  physics: {
    default: "arcade",
    arcade: {
      debug: false,
    },
  },
  // A tela inicial abre primeiro; dela se continua o save ou começa um jogo novo.
  // A pausa vem por último para ser desenhada por cima das áreas.
  scene: [TitleScene, ForestScene, RuinsScene, SwampScene, PeaksScene, VolcanoScene, GraveyardScene, CitadelScene, HoardScene, PauseScene, EquipmentScene, EndingScene, ArenaResultScene],
});

// ---------------------------------------------------------------------------
// Tamanho do jogo
// ---------------------------------------------------------------------------
// O jogo ocupa a caixa #game inteira. Em telas de toque grandes (tablet, ou o
// modo celular do F12 num tamanho grande) isso mostraria o mapa quase todo,
// com tudo minúsculo. Então, em tela de toque, a área vista fica perto de
// 960x540 e o desenho é ampliado (zoom) até preencher a tela. No PC e em
// celulares pequenos o zoom é 1 (como antes).
const VIEW = { width: 960, height: 540 };
const touchScreen = window.matchMedia("(pointer: coarse)");

/** Último tamanho aplicado (caixa + toque), para só refazer quando mudar. */
let fittedFor = "";

function fitGameToScreen(): void {
  const box = document.getElementById("game");

  if (!box || box.clientWidth === 0 || box.clientHeight === 0) {
    return;
  }

  const width = box.clientWidth;
  const height = box.clientHeight;
  // A posição também entra: se a página rolar ou mudar o layout, a caixa
  // anda e a Phaser precisa saber onde o canvas está agora.
  const rect = box.getBoundingClientRect();
  const key = `${width}x${height}:${touchScreen.matches}:${Math.round(rect.left + window.scrollX)},${Math.round(rect.top + window.scrollY)}`;

  if (key === fittedFor) {
    return;
  }

  fittedFor = key;

  const zoom = touchScreen.matches
    ? Math.max(1, Math.min(width / VIEW.width, height / VIEW.height))
    : 1;

  game.scale.setZoom(zoom);
  game.scale.resize(Math.floor(width / zoom), Math.floor(height / zoom));

  // A Phaser só atualiza o tamanho na tela (CSS) quando o zoom não é 1;
  // então o definimos sempre aqui, do tamanho exato da caixa.
  game.canvas.style.width = `${width}px`;
  game.canvas.style.height = `${height}px`;

  // Avisa a Phaser do novo tamanho na tela. Sem isso ela continua usando o
  // tamanho antigo para saber onde o mouse está, e os cliques caem no lugar
  // errado (ex.: botões do menu de pausa).
  // (A Phaser só faz essa conta sozinha nos outros modos de escala.)
  game.scale.updateBounds();
  game.scale.displayScale.set(
    game.scale.baseSize.width / game.scale.canvasBounds.width,
    game.scale.baseSize.height / game.scale.canvasBounds.height,
  );
}

// Confere a cada quadro (é barato): assim o jogo sempre acompanha a caixa,
// inclusive ao entrar e sair do modo celular do F12, quando o navegador
// muda o tamanho da página em vários passos.
game.events.on(Phaser.Core.Events.PRE_STEP, fitGameToScreen);

// A cena avisa quando o idioma muda; aqui traduzimos a página ao redor do jogo.
game.events.on(LANGUAGE_CHANGED_EVENT, updatePageLanguage);

// Navegadores só liberam o som depois de uma tecla ou clique.
const unlockAudio = (): void => audio.unlock();

window.addEventListener("keydown", unlockAudio);
window.addEventListener("pointerdown", unlockAudio);

// Recarga automática do Vite (npm run dev): desliga o jogo e o som antigos.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game.destroy(true);
    window.removeEventListener("keydown", unlockAudio);
    window.removeEventListener("pointerdown", unlockAudio);
    audio.dispose();
  });
}

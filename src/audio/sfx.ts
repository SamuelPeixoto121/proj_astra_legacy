// Efeitos sonoros gerados por código (Web Audio API), sem arquivos de áudio.
// Cada som é uma combinação de "tons" (osciladores) e "chiados" (ruído
// filtrado), com volume subindo e descendo rapidamente.

export type SfxName =
  | "swing" // golpe de espada
  | "punch" // soco (herói sem arma)
  | "hit" // golpe acertou
  | "enemyDeath" // inimigo ou chefe derrotado
  | "hurt" // herói recebeu dano
  | "roll" // rolamento
  | "shrine" // Pedra Astral ativada / barreira desfeita
  | "tick" // diálogo
  | "bossAppear" // chefe apareceu/despertou
  | "warning" // aviso de ataque (investida, golpe no chão)
  | "slam" // impacto pesado
  | "shoot" // projétil disparado
  | "deflect" // projétil rebatido pela espada
  | "teleport" // chefe some e reaparece
  | "potion" // beber poção
  | "pickup" // pegar item do chão
  | "block" // golpe bloqueado por escudo
  | "shatter" // gelo se partindo (espinhos, armadura do Colosso)
  | "fuse" // pavio aceso (Brasa Viva prestes a explodir)
  | "explosion" // explosão
  | "flame" // coluna de fogo subindo
  | "roar" // rugido distante de Ignis
  | "fragment" // Fragmento Astral
  | "levelUp" // herói subiu de nível
  | "achievement" // conquista desbloqueada
  | "victory"
  | "defeat"
  | "wind" // rajada de vento (ambiente da Floresta)
  | "stepGrass" // passo na grama (farfalhar curto)
  | "stepDirt" // passo na terra (estalo seco e abafado)
  | "stepStone" // passo na laje (toc seco com um eco curto)
  | "stepMud" // passo na lama (chape e sucção)
  | "stepWater" // passo na água rasa (respingo)
  | "stepSnow" // passo na neve (rangido macio)
  | "stepIce" // passo no gelo (tic agudo)
  | "stepGold"; // passo sobre moedas (toc e tilintar)

interface ToneOptions {
  freq: number;
  /** Frequência final (desliza até ela). */
  to?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  /** Atraso (s) para começar. */
  delay?: number;
}

interface NoiseOptions {
  duration: number;
  gain: number;
  filter: BiquadFilterType;
  freq: number;
  /** Frequência final do filtro (desliza até ela). */
  to?: number;
  q?: number;
  delay?: number;
  /** Tempo (s) para o volume subir devagar (padrão: começa no máximo). */
  attack?: number;
}

function tone(ctx: AudioContext, out: AudioNode, options: ToneOptions): void {
  const {
    freq,
    to,
    duration,
    type = "sine",
    gain = 0.2,
    attack = 0.005,
    delay = 0,
  } = options;
  const start = ctx.currentTime + delay;

  const osc = ctx.createOscillator();
  const volume = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  if (to) {
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
  }

  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(gain, start + attack);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(volume).connect(out);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function noise(
  ctx: AudioContext,
  out: AudioNode,
  buffer: AudioBuffer,
  options: NoiseOptions,
): void {
  const { duration, gain, filter, freq, to, q = 1, delay = 0 } = options;
  const start = ctx.currentTime + delay;
  const attack = options.attack ?? 0;

  const source = ctx.createBufferSource();
  const biquad = ctx.createBiquadFilter();
  const volume = ctx.createGain();

  source.buffer = buffer;
  // O ruído guardado tem 1 s: sons mais longos repetem o trecho.
  source.loop = duration > buffer.duration;
  biquad.type = filter;
  biquad.Q.value = q;
  biquad.frequency.setValueAtTime(freq, start);

  if (to) {
    biquad.frequency.exponentialRampToValueAtTime(to, start + duration);
  }

  if (attack > 0 && attack <= 0.1) {
    // Entrada curta (passos, estalinhos): subida em linha reta. A curva
    // exponencial fica quase muda e dispara só no fim, o que o ouvido
    // sente como uma batida seca ("tac").
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(gain, start + attack);
  } else if (attack > 0) {
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(gain, start + attack);
  } else {
    volume.gain.setValueAtTime(gain, start);
  }

  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(biquad).connect(volume).connect(out);
  // Começa num ponto sorteado do ruído: sons curtos repetidos (passos,
  // estalinhos) não saem com a mesma "cara" toda vez.
  const offset = source.loop
    ? 0
    : Math.random() * Math.max(0, buffer.duration - duration - 0.05);
  source.start(start, offset);
  source.stop(start + duration + 0.05);
}

/** Sequência de notas de sino (arpejo). */
function chime(
  ctx: AudioContext,
  out: AudioNode,
  freqs: number[],
  spacing: number,
  options: { gain: number; duration: number; delay?: number },
): void {
  freqs.forEach((freq, index) => {
    const delay = (options.delay ?? 0) + index * spacing;

    tone(ctx, out, { freq, duration: options.duration, gain: options.gain, delay });
    tone(ctx, out, {
      freq: freq * 2,
      duration: options.duration * 0.6,
      gain: options.gain * 0.3,
      delay,
    });
  });
}

/** Número sorteado entre min e max. */
function between([min, max]: [number, number]): number {
  return min + Math.random() * (max - min);
}

/**
 * Peso de um passo: duas batidas graves e abafadas (calcanhar e, logo
 * depois, a ponta do pé, mais fraca). O intervalo entre elas varia.
 */
function footfall(
  ctx: AudioContext,
  out: AudioNode,
  buffer: AudioBuffer,
  options: { weight: number; thud: number },
): void {
  const toe = between([0.07, 0.1]);

  noise(ctx, out, buffer, {
    duration: between([0.1, 0.13]),
    gain: options.weight * between([0.85, 1.1]),
    filter: "lowpass",
    freq: options.thud,
    q: 0.5,
    attack: 0.018,
  });
  noise(ctx, out, buffer, {
    duration: between([0.07, 0.1]),
    gain: options.weight * between([0.45, 0.6]),
    filter: "lowpass",
    freq: options.thud * 1.4,
    q: 0.5,
    attack: 0.015,
    delay: toe,
  });
}

/**
 * Textura do chão: vários estalinhos curtíssimos, cada um num tom e
 * volume sorteados, espalhados no tempo (folhas, pedrinhas, gravetos).
 */
function grains(
  ctx: AudioContext,
  out: AudioNode,
  buffer: AudioBuffer,
  options: {
    count: number;
    spread: number;
    freq: [number, number];
    q: number;
    length: [number, number];
    gain: [number, number];
    /** Tempo (s) de entrada do volume: quanto maior, mais macio. */
    attack: number;
  },
): void {
  const count = options.count + Math.floor(Math.random() * 4) - 2;

  for (let i = 0; i < count; i++) {
    // Mais estalos no começo (o pé batendo) do que no fim.
    const when = Math.pow(Math.random(), 1.6) * options.spread;

    noise(ctx, out, buffer, {
      duration: between(options.length),
      gain: between(options.gain),
      filter: "bandpass",
      freq: between(options.freq),
      q: options.q,
      attack: options.attack,
      delay: when,
    });
  }
}

/** Toca um efeito sonoro. */
export function playSfx(
  ctx: AudioContext,
  out: AudioNode,
  noiseBuffer: AudioBuffer,
  name: SfxName,
): void {
  // Passos variam um pouco a cada vez (senão soam como um metrônomo).
  const vary = (value: number, amount: number): number =>
    value * (1 - amount + Math.random() * amount * 2);

  switch (name) {
    case "stepGrass":
      // Passo na grama, bem macio: um baque abafado em duas batidas
      // (calcanhar e ponta) e um farfalhar leve, sem estalos secos.
      footfall(ctx, out, noiseBuffer, { weight: 0.04, thud: 170 });
      grains(ctx, out, noiseBuffer, {
        count: 5,
        spread: 0.14,
        freq: [1300, 3000],
        q: 0.6,
        length: [0.06, 0.12],
        gain: [0.005, 0.011],
        attack: 0.035,
      });
      // Folhas roçando: sopro suave que sobe e desce devagar.
      noise(ctx, out, noiseBuffer, {
        duration: vary(0.26, 0.2),
        gain: 0.0055,
        filter: "bandpass",
        freq: 2400,
        q: 0.5,
        attack: 0.09,
      });
      break;
    case "stepDirt":
      // Passo na trilha (terra batida): um "buc" seco. Uma batida curta e
      // abafada, que morre rápido, sem farfalhar nem chiado.
      // Corpo da batida: sopro grave que desce depressa.
      noise(ctx, out, noiseBuffer, {
        duration: vary(0.075, 0.15),
        gain: vary(0.022, 0.15),
        filter: "lowpass",
        freq: vary(320, 0.1),
        to: 110,
        q: 0.7,
        attack: 0.006,
      });
      // O "toc" da terra: tom grave que cai rápido.
      tone(ctx, out, {
        freq: vary(170, 0.1),
        to: 70,
        duration: 0.07,
        gain: 0.013,
        attack: 0.008,
      });
      // Ponta do pé: um segundo "buc" bem menor, logo depois.
      noise(ctx, out, noiseBuffer, {
        duration: 0.045,
        gain: vary(0.008, 0.2),
        filter: "lowpass",
        freq: 260,
        q: 0.7,
        attack: 0.006,
        delay: between([0.065, 0.085]),
      });
      // Um farelinho de terra, quase imperceptível, para não ficar artificial.
      grains(ctx, out, noiseBuffer, {
        count: 2,
        spread: 0.035,
        freq: [450, 1000],
        q: 0.8,
        length: [0.015, 0.03],
        gain: [0.0018, 0.0034],
        attack: 0.006,
      });
      break;
    case "stepStone":
      // Laje: baque curto e seco, um "toc" claro e uma pedrinha rolando.
      footfall(ctx, out, noiseBuffer, { weight: 0.03, thud: 280 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.035,
        gain: vary(0.011, 0.15),
        filter: "bandpass",
        freq: vary(1700, 0.12),
        q: 2.2,
        attack: 0.003,
      });
      tone(ctx, out, { freq: vary(520, 0.1), to: 360, duration: 0.05, gain: 0.005, attack: 0.004 });
      grains(ctx, out, noiseBuffer, {
        count: 2,
        spread: 0.05,
        freq: [1800, 3600],
        q: 2,
        length: [0.012, 0.025],
        gain: [0.002, 0.004],
        attack: 0.004,
      });
      break;
    case "stepMud":
      // Lama: "chape" grave e, ao tirar o pé, o "glup" da sucção.
      noise(ctx, out, noiseBuffer, {
        duration: vary(0.15, 0.15),
        gain: vary(0.03, 0.15),
        filter: "lowpass",
        freq: vary(300, 0.1),
        to: 110,
        q: 0.8,
        attack: 0.02,
      });
      noise(ctx, out, noiseBuffer, {
        duration: 0.09,
        gain: vary(0.011, 0.2),
        filter: "bandpass",
        freq: 520,
        to: 950,
        q: 3,
        attack: 0.012,
        delay: 0.03,
      });
      noise(ctx, out, noiseBuffer, {
        duration: 0.07,
        gain: vary(0.008, 0.2),
        filter: "bandpass",
        freq: 800,
        to: 300,
        q: 3,
        attack: 0.01,
        delay: between([0.1, 0.13]),
      });
      break;
    case "stepWater":
      // Água rasa: respingo que abre, chiado de gotas e um "plop" grave.
      noise(ctx, out, noiseBuffer, {
        duration: vary(0.17, 0.15),
        gain: vary(0.02, 0.15),
        filter: "bandpass",
        freq: 900,
        to: 2400,
        q: 0.8,
        attack: 0.01,
      });
      noise(ctx, out, noiseBuffer, {
        duration: 0.12,
        gain: 0.005,
        filter: "highpass",
        freq: 3200,
        q: 0.5,
        attack: 0.01,
      });
      tone(ctx, out, { freq: vary(260, 0.1), to: 120, duration: 0.08, gain: 0.009, attack: 0.006 });
      grains(ctx, out, noiseBuffer, {
        count: 5,
        spread: 0.22,
        freq: [1200, 3200],
        q: 4,
        length: [0.02, 0.05],
        gain: [0.004, 0.009],
        attack: 0.004,
      });
      break;
    case "stepSnow":
      // Neve: baque macio e um rangido de cristais.
      footfall(ctx, out, noiseBuffer, { weight: 0.02, thud: 420 });
      grains(ctx, out, noiseBuffer, {
        count: 7,
        spread: 0.1,
        freq: [2500, 5200],
        q: 0.9,
        length: [0.015, 0.04],
        gain: [0.004, 0.009],
        attack: 0.004,
      });
      break;
    case "stepIce":
      // Gelo: "tic" agudo e um brilho curtinho depois.
      tone(ctx, out, { freq: vary(1700, 0.08), to: 1100, duration: 0.035, gain: 0.006, attack: 0.002 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.04,
        gain: vary(0.007, 0.2),
        filter: "bandpass",
        freq: 3500,
        q: 3,
        attack: 0.002,
      });
      tone(ctx, out, { freq: vary(1300, 0.1), duration: 0.05, gain: 0.0028, attack: 0.003, delay: 0.07 });
      break;
    case "stepGold":
      // Chão com moedas: toc de pedra e um tilintar fino.
      footfall(ctx, out, noiseBuffer, { weight: 0.025, thud: 260 });
      tone(ctx, out, { freq: vary(2600, 0.06), duration: 0.09, gain: 0.0045, attack: 0.002 });
      tone(ctx, out, { freq: vary(3500, 0.06), duration: 0.07, gain: 0.003, attack: 0.002, delay: 0.035 });
      break;
    case "wind":
      // Sopro grave que cresce e some devagar, com um assobio leve por cima.
      noise(ctx, out, noiseBuffer, {
        duration: 3.2,
        gain: 0.07,
        filter: "bandpass",
        freq: 260,
        to: 620,
        q: 0.7,
        attack: 1.3,
      });
      noise(ctx, out, noiseBuffer, {
        duration: 2.6,
        gain: 0.018,
        filter: "bandpass",
        freq: 1400,
        to: 1900,
        q: 6,
        attack: 1.1,
        delay: 0.3,
      });
      return;

    case "swing":
      noise(ctx, out, noiseBuffer, {
        duration: 0.13,
        gain: 0.22,
        filter: "bandpass",
        freq: 1600,
        to: 4200,
        q: 1.5,
      });
      return;

    case "punch":
      // "Tum" abafado: um tom grave curto e um sopro rápido.
      tone(ctx, out, { freq: 140, to: 60, duration: 0.09, type: "sine", gain: 0.22 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.08,
        gain: 0.14,
        filter: "lowpass",
        freq: 900,
        to: 300,
      });
      return;

    case "hit":
      tone(ctx, out, { freq: 170, to: 70, duration: 0.12, type: "square", gain: 0.14 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.06,
        gain: 0.18,
        filter: "highpass",
        freq: 2200,
      });
      return;

    case "enemyDeath":
      tone(ctx, out, { freq: 320, to: 55, duration: 0.45, type: "sawtooth", gain: 0.1 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.4,
        gain: 0.16,
        filter: "lowpass",
        freq: 1200,
        to: 200,
      });
      return;

    case "hurt":
      tone(ctx, out, { freq: 240, to: 110, duration: 0.22, type: "square", gain: 0.13 });
      return;

    case "roll":
      noise(ctx, out, noiseBuffer, {
        duration: 0.26,
        gain: 0.16,
        filter: "bandpass",
        freq: 450,
        to: 1500,
        q: 0.8,
      });
      return;

    case "shrine":
      chime(ctx, out, [660, 880, 1320], 0.09, { gain: 0.1, duration: 0.7 });
      return;

    case "tick":
      tone(ctx, out, { freq: 1250, duration: 0.05, gain: 0.04 });
      return;

    case "bossAppear":
      tone(ctx, out, {
        freq: 70,
        to: 42,
        duration: 1.4,
        type: "sawtooth",
        gain: 0.14,
        attack: 0.2,
      });
      noise(ctx, out, noiseBuffer, {
        duration: 1.2,
        gain: 0.12,
        filter: "lowpass",
        freq: 300,
        to: 80,
      });
      return;

    case "warning":
      tone(ctx, out, {
        freq: 420,
        to: 900,
        duration: 0.42,
        type: "triangle",
        gain: 0.08,
        attack: 0.05,
      });
      return;

    case "slam":
      tone(ctx, out, { freq: 95, to: 32, duration: 0.55, gain: 0.38 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.45,
        gain: 0.26,
        filter: "lowpass",
        freq: 500,
        to: 90,
      });
      return;

    case "shoot":
      tone(ctx, out, { freq: 520, to: 980, duration: 0.18, type: "sine", gain: 0.07 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.15,
        gain: 0.06,
        filter: "bandpass",
        freq: 2400,
        to: 900,
        q: 2,
      });
      return;

    case "deflect":
      tone(ctx, out, { freq: 1400, to: 700, duration: 0.12, type: "triangle", gain: 0.1 });
      tone(ctx, out, { freq: 2100, duration: 0.08, gain: 0.05 });
      return;

    case "teleport":
      tone(ctx, out, { freq: 900, to: 180, duration: 0.3, type: "sine", gain: 0.08 });
      tone(ctx, out, { freq: 260, to: 1300, duration: 0.3, type: "triangle", gain: 0.05, delay: 0.12 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.35,
        gain: 0.07,
        filter: "bandpass",
        freq: 3000,
        to: 600,
        q: 3,
      });
      return;

    case "potion":
      // Goles borbulhando e um brilho subindo no fim.
      [300, 360, 330].forEach((freq, index) => {
        tone(ctx, out, {
          freq,
          to: freq * 1.6,
          duration: 0.09,
          type: "sine",
          gain: 0.09,
          delay: index * 0.11,
        });
      });
      chime(ctx, out, [784, 1175], 0.07, { gain: 0.06, duration: 0.5, delay: 0.36 });
      return;

    case "pickup":
      chime(ctx, out, [988, 1319], 0.06, { gain: 0.08, duration: 0.35 });
      return;

    case "block":
      // Batida metálica: dois tons agudos e um chiado curto.
      tone(ctx, out, { freq: 1900, to: 1500, duration: 0.12, type: "square", gain: 0.06 });
      tone(ctx, out, { freq: 2850, duration: 0.18, type: "triangle", gain: 0.05 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.08,
        gain: 0.12,
        filter: "highpass",
        freq: 3500,
      });
      return;

    case "shatter":
      // Vidro quebrando: estalos agudos e um chiado que cai.
      [2600, 3400, 2200].forEach((freq, index) => {
        tone(ctx, out, {
          freq,
          to: freq * 0.7,
          duration: 0.07,
          type: "triangle",
          gain: 0.05,
          delay: index * 0.04,
        });
      });
      noise(ctx, out, noiseBuffer, {
        duration: 0.3,
        gain: 0.12,
        filter: "highpass",
        freq: 5000,
        to: 1800,
      });
      return;

    case "fuse":
      // Chiado que sobe, como um pavio queimando.
      noise(ctx, out, noiseBuffer, {
        duration: 0.85,
        gain: 0.08,
        filter: "bandpass",
        freq: 900,
        to: 4200,
        q: 2,
      });
      tone(ctx, out, { freq: 300, to: 900, duration: 0.85, type: "triangle", gain: 0.04 });
      return;

    case "explosion":
      // Estrondo grave com um chiado longo de fogo.
      tone(ctx, out, { freq: 110, to: 28, duration: 0.7, gain: 0.4 });
      noise(ctx, out, noiseBuffer, {
        duration: 0.7,
        gain: 0.32,
        filter: "lowpass",
        freq: 2200,
        to: 120,
      });
      return;

    case "flame":
      // Labareda: um sopro que sobe e um rugido grave.
      noise(ctx, out, noiseBuffer, {
        duration: 0.5,
        gain: 0.18,
        filter: "bandpass",
        freq: 400,
        to: 1800,
        q: 0.8,
      });
      tone(ctx, out, { freq: 90, to: 140, duration: 0.4, type: "sawtooth", gain: 0.05 });
      return;

    case "roar":
      // Rugido longe: grave, áspero e abafado.
      tone(ctx, out, { freq: 70, to: 45, duration: 1.6, type: "sawtooth", gain: 0.09, attack: 0.25 });
      tone(ctx, out, { freq: 105, to: 60, duration: 1.4, type: "square", gain: 0.03, attack: 0.3 });
      noise(ctx, out, noiseBuffer, {
        duration: 1.6,
        gain: 0.12,
        filter: "lowpass",
        freq: 500,
        to: 150,
      });
      return;

    case "fragment":
      chime(ctx, out, [880, 1109, 1319, 1760], 0.08, { gain: 0.1, duration: 1 });
      return;

    case "levelUp":
      // Arpejo subindo e uma nota longa e suave por baixo.
      chime(ctx, out, [523, 659, 784, 1047, 1319], 0.07, { gain: 0.09, duration: 0.6 });
      tone(ctx, out, { freq: 262, duration: 0.9, type: "triangle", gain: 0.06, delay: 0.3 });
      return;

    case "achievement":
      // Dois toques brilhantes, como um sino pequeno.
      chime(ctx, out, [1319, 1760, 2093], 0.06, { gain: 0.08, duration: 0.7 });
      tone(ctx, out, { freq: 660, duration: 0.5, type: "triangle", gain: 0.05, delay: 0.12 });
      return;

    case "victory":
      chime(ctx, out, [523, 659, 784, 1047, 1319], 0.16, {
        gain: 0.11,
        duration: 1.6,
        delay: 0.45,
      });
      return;

    case "defeat":
      [330, 294, 262, 196].forEach((freq, index) => {
        tone(ctx, out, {
          freq,
          duration: 0.6,
          type: "triangle",
          gain: 0.1,
          delay: index * 0.28,
        });
      });
      return;
  }
}

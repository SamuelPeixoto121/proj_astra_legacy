// Todos os textos do jogo em português (pt) e inglês (en).
// Para corrigir ou traduzir um texto, altere apenas este arquivo.

import {
  ITEM_IDS,
  type EnemyKind,
  type EquipmentSlot,
  type ItemId,
  type Language,
  type QuestStage,
  type Rarity,
} from "../types";
import { ACHIEVEMENT_GOALS, LEVEL_STATS } from "../config";
import type { AchievementId } from "../systems/achievements";

export type Localized<T = string> = Record<Language, T>;

/** Milissegundos → segundos ("0,35" em português, "0.35" em inglês). */
function seconds(ms: number, language: Language): string {
  const text = (ms / 1000).toFixed(2);
  return language === "pt" ? text.replace(".", ",") : text;
}

/** Fração → porcentagem inteira (0.65 → 65). */
function percent(fraction: number): number {
  return Math.round(fraction * 100);
}

export const TEXTS = {
  hud: {
    /** Aviso quando a missão muda (o objetivo vem na linha de baixo). */
    newObjective: { pt: "NOVO OBJETIVO", en: "NEW OBJECTIVE" },
    title: {
      pt: "ASTRA LEGACY  •  PRÓLOGO",
      en: "ASTRA LEGACY  •  PROLOGUE",
    },
    chapterTitle: {
      pt: "ASTRA LEGACY  •  CAPÍTULO 1",
      en: "ASTRA LEGACY  •  CHAPTER 1",
    },
    chapter2Title: {
      pt: "ASTRA LEGACY  •  CAPÍTULO 2",
      en: "ASTRA LEGACY  •  CHAPTER 2",
    },
    chapter3Title: {
      pt: "ASTRA LEGACY  •  CAPÍTULO 3",
      en: "ASTRA LEGACY  •  CHAPTER 3",
    },
    chapter4Title: {
      pt: "ASTRA LEGACY  •  CAPÍTULO 4",
      en: "ASTRA LEGACY  •  CHAPTER 4",
    },
    chapter5Title: {
      pt: "ASTRA LEGACY  •  CAPÍTULO 5",
      en: "ASTRA LEGACY  •  CHAPTER 5",
    },
    chapter6Title: {
      pt: "ASTRA LEGACY  •  CAPÍTULO 6",
      en: "ASTRA LEGACY  •  CHAPTER 6",
    },
    chapterComplete: {
      pt: "JORNADA CONCLUÍDA • ASTRA ESTÁ EM PAZ",
      en: "JOURNEY COMPLETE • ASTRA IS AT PEACE",
    },
    victory: {
      pt: "FRAGMENTO CENTRAL RESTAURADO • VITÓRIA",
      en: "CENTRAL FRAGMENT RESTORED • VICTORY",
    },
  },

  quests: {
    talk: {
      pt: "MISSÃO: A FLORESTA SUSSURRANTE\nFale com o Ancião da Alvorada.",
      en: "QUEST: THE WHISPERING FOREST\nTalk to the Elder of Dawnvale.",
    },
    hunt: {
      pt: "MISSÃO: A FLORESTA SUSSURRANTE\nDerrote o Lobo Corrompido.",
      en: "QUEST: THE WHISPERING FOREST\nDefeat the Corrupted Wolf.",
    },
    boss: {
      pt: "NOVO OBJETIVO: O SENHOR DA CORRUPÇÃO\nEncontre e derrote Kael na floresta.",
      en: "NEW OBJECTIVE: LORD OF CORRUPTION\nFind and defeat Kael in the forest.",
    },
    ruins: {
      pt: "NOVO OBJETIVO: AS RUÍNAS DO SANTUÁRIO\nSiga a trilha ao norte da clareira de Kael.",
      en: "NEW OBJECTIVE: THE SANCTUARY RUINS\nFollow the trail north of Kael's clearing.",
    },
    guardian: {
      pt: "MISSÃO: O PRIMEIRO FRAGMENTO\nEncontre o guardião que protege o Fragmento Astral.",
      en: "QUEST: THE FIRST FRAGMENT\nFind the guardian protecting the Astral Fragment.",
    },
    fragment: {
      pt: "MISSÃO: O PRIMEIRO FRAGMENTO\nPegue o Fragmento Astral no altar.",
      en: "QUEST: THE FIRST FRAGMENT\nTake the Astral Fragment from the altar.",
    },
    portal: {
      pt: "NOVO OBJETIVO: O PORTAL DE LUZ\nAtravesse o portal atrás do altar.",
      en: "NEW OBJECTIVE: THE PORTAL OF LIGHT\nStep through the portal behind the altar.",
    },
    witch: {
      pt: "MISSÃO: O SEGUNDO FRAGMENTO\nEncontre a feiticeira no coração do pântano.",
      en: "QUEST: THE SECOND FRAGMENT\nFind the sorceress in the heart of the swamp.",
    },
    fragment2: {
      pt: "MISSÃO: O SEGUNDO FRAGMENTO\nPegue o Fragmento Astral.",
      en: "QUEST: THE SECOND FRAGMENT\nTake the Astral Fragment.",
    },
    portal2: {
      pt: "NOVO OBJETIVO: O PORTAL GELADO\nAtravesse o portal na clareira do pântano.",
      en: "NEW OBJECTIVE: THE FROZEN PORTAL\nStep through the portal in the swamp clearing.",
    },
    winter: {
      pt: "MISSÃO: O TERCEIRO FRAGMENTO\nSuba até o topo dos Picos Congelados.",
      en: "QUEST: THE THIRD FRAGMENT\nClimb to the top of the Frozen Peaks.",
    },
    fragment3: {
      pt: "MISSÃO: O TERCEIRO FRAGMENTO\nPegue o Fragmento Astral.",
      en: "QUEST: THE THIRD FRAGMENT\nTake the Astral Fragment.",
    },
    portal3: {
      pt: "NOVO OBJETIVO: O PORTAL DE FOGO\nAtravesse o portal no topo dos Picos.",
      en: "NEW OBJECTIVE: THE FIRE PORTAL\nStep through the portal atop the Peaks.",
    },
    herald: {
      pt: "MISSÃO: O QUARTO FRAGMENTO\nAtravesse a lava até a cratera, a leste.",
      en: "QUEST: THE FOURTH FRAGMENT\nCross the lava to the crater in the east.",
    },
    fragment4: {
      pt: "MISSÃO: O QUARTO FRAGMENTO\nPegue o Fragmento Astral.",
      en: "QUEST: THE FOURTH FRAGMENT\nTake the Astral Fragment.",
    },
    return: {
      pt: "NOVO OBJETIVO: DE VOLTA À VILA\nAtravesse o portal de luz e fale com o Ancião.",
      en: "NEW OBJECTIVE: BACK TO THE VILLAGE\nStep through the portal of light and talk to the Elder.",
    },
    passage: {
      pt: "MISSÃO: O QUINTO FRAGMENTO\nSiga a trilha a oeste da vila, além do Selo Astral.",
      en: "QUEST: THE FIFTH FRAGMENT\nFollow the trail west of the village, past the Astral Seal.",
    },
    knight: {
      pt: "MISSÃO: O QUINTO FRAGMENTO\nEncontre o guardião no fundo do Cemitério de Dragões.",
      en: "QUEST: THE FIFTH FRAGMENT\nFind the guardian deep in the Dragon Graveyard.",
    },
    fragment5: {
      pt: "MISSÃO: O QUINTO FRAGMENTO\nPegue o Fragmento Astral.",
      en: "QUEST: THE FIFTH FRAGMENT\nTake the Astral Fragment.",
    },
    return2: {
      pt: "NOVO OBJETIVO: OS CINCO FRAGMENTOS\nAtravesse o portal de luz e fale com o Ancião.",
      en: "NEW OBJECTIVE: THE FIVE FRAGMENTS\nStep through the portal of light and talk to the Elder.",
    },
    citadel: {
      pt: "NOVO OBJETIVO: O PORTAL ASTRAL\nAtravesse o portal dourado na vila.",
      en: "NEW OBJECTIVE: THE ASTRAL GATE\nStep through the golden portal in the village.",
    },
    ignis: {
      pt: "MISSÃO FINAL: IGNIS\nSuba até o castelo, entre pelo portão e enfrente o dragão.",
      en: "FINAL QUEST: IGNIS\nClimb to the castle, go through the gate and face the dragon.",
    },
    complete: {
      pt: "JORNADA CONCLUÍDA!\nIgnis foi derrotado e a luz de Astra voltou.",
      en: "JOURNEY COMPLETE!\nIgnis has been defeated and Astra's light has returned.",
    },
  } satisfies Record<QuestStage, Localized>,

  places: {
    trail: { pt: "TRILHA DA ALVORADA", en: "DAWNVALE TRAIL" },
    forest: { pt: "FLORESTA SUSSURRANTE", en: "WHISPERING FOREST" },
    ruins: { pt: "RUÍNAS DO SANTUÁRIO", en: "SANCTUARY RUINS" },
    swamp: { pt: "PÂNTANO SOMBRIO", en: "SHADOW SWAMP" },
    peaks: { pt: "PICOS CONGELADOS", en: "FROZEN PEAKS" },
    volcano: { pt: "TERRAS VULCÂNICAS", en: "VOLCANIC LANDS" },
    graveyard: { pt: "CEMITÉRIO DE DRAGÕES", en: "DRAGON GRAVEYARD" },
    citadel: { pt: "CIDADELA EM RUÍNAS", en: "RUINED CITADEL" },
    hoard: { pt: "SALÃO DO TESOURO", en: "TREASURE HALL" },
    seal: { pt: "SELO ASTRAL", en: "ASTRAL SEAL" },
  },

  // Mensagens das áreas do Capítulo 2.
  chapter2: {
    portalOpened: {
      pt: "FRAGMENTO RECUPERADO! UM PORTAL SE ABRIU ATRÁS DO ALTAR.",
      en: "FRAGMENT RECOVERED! A PORTAL HAS OPENED BEHIND THE ALTAR.",
    },
    mud: {
      pt: "A ÁGUA TURVA PRENDE SEUS PÉS... (ROLAR NÃO É AFETADO)",
      en: "THE MURKY WATER GRIPS YOUR FEET... (ROLLING IS NOT AFFECTED)",
    },
  },

  // Mensagens das áreas do Capítulo 3.
  chapter3: {
    portalOpened: {
      pt: "FRAGMENTO RECUPERADO! UM PORTAL GELADO SE ABRIU NA CLAREIRA.",
      en: "FRAGMENT RECOVERED! A FROZEN PORTAL HAS OPENED IN THE CLEARING.",
    },
    ice: {
      pt: "GELO! VOCÊ ESCORREGA AO ANDAR (ROLAR AINDA FUNCIONA).",
      en: "ICE! YOU SLIDE AS YOU WALK (ROLLING STILL WORKS).",
    },
  },

  // Mensagens das áreas do Capítulo 6.
  chapter6: {
    gateOpened: {
      pt: "OS CINCO FRAGMENTOS SE UNIRAM! UM PORTAL ASTRAL SE ABRIU NA VILA.",
      en: "THE FIVE FRAGMENTS HAVE JOINED! AN ASTRAL GATE HAS OPENED IN THE VILLAGE.",
    },
    fire: {
      pt: "FOGO NOS ESCOMBROS! ELE QUEIMA AO PISAR (ROLE POR CIMA PARA PASSAR SEM DANO).",
      en: "FIRE IN THE RUBBLE! IT BURNS TO WALK ON (ROLL ACROSS TO TAKE NO DAMAGE).",
    },
    ambush: {
      pt: "EMBOSCADA! OS GUARDAS DE IGNIS DESPERTARAM. ATAQUE PELAS COSTAS OU ESPERE A GUARDA BAIXAR.",
      en: "AMBUSH! IGNIS' GUARDS HAVE AWAKENED. STRIKE FROM BEHIND OR WAIT FOR THEIR GUARD TO DROP.",
    },
    ambushOver: {
      pt: "O PÁTIO ESTÁ LIVRE. O PORTÃO DO CASTELO ESPERA.",
      en: "THE COURTYARD IS CLEAR. THE CASTLE GATE AWAITS.",
    },
  },

  // História da Cidadela em Ruínas: o que os moradores deixaram para trás.
  citadelStory: {
    read: { pt: "E  •  Ler", en: "E  •  Read" },
    noteName: { pt: "Escrito deixado para trás", en: "Writing left behind" },
    notes: {
      welcome: {
        pt: [
          "Placa de pedra, rachada pelo calor: 'ASTRA, CAPITAL DA LUZ. Aqui o Fragmento Central brilhava sobre o pátio do castelo, e nenhuma noite era escura.'",
          "Alguém riscou por baixo, com carvão: 'Agora é sempre noite.'",
        ],
        en: [
          "Stone plaque, cracked by the heat: 'ASTRA, CAPITAL OF LIGHT. Here the Central Fragment shone over the castle courtyard, and no night was ever dark.'",
          "Someone scratched underneath, in charcoal: 'Now it is always night.'",
        ],
      },
      fountain: {
        pt: [
          "Placa da fonte: 'FONTE DA PRIMEIRA LUZ. Quem bebe aqui sempre lembra o caminho de casa.'",
          "A bacia está seca e cheia de cinzas. No fundo, marcas de mãos, como se alguém tivesse tentado apagar o fogo com a pouca água que restava.",
        ],
        en: [
          "Fountain plaque: 'FOUNTAIN OF THE FIRST LIGHT. Whoever drinks here always remembers the way home.'",
          "The basin is dry and full of ash. At the bottom, handprints, as if someone had tried to put out the fire with the little water that was left.",
        ],
      },
      chapel: {
        pt: [
          "Diário da sacerdotisa: 'Na noite em que o céu rachou, o dragão pousou no pátio. Ignis não queria o trono. Queria o Fragmento, e o partiu com uma garra só.'",
          "'Os pedaços voaram para longe: cinco luzes cruzando o céu, uma para cada canto do reino. Quem os encontrar vai sentir o chamado deles. Rezo para que alguém escute.'",
        ],
        en: [
          "Priestess's diary: 'The night the sky cracked, the dragon landed in the courtyard. Ignis did not want the throne. He wanted the Fragment, and he broke it with a single claw.'",
          "'The pieces flew far away: five lights crossing the sky, one for each corner of the kingdom. Whoever finds them will feel their call. I pray someone is listening.'",
        ],
      },
      forge: {
        pt: [
          "Anotação do ferreiro: 'Forjei duzentos escudos em três dias. O fogo do dragão derrete aço, mas um escudo bem erguido ainda segura o golpe. Digam isso aos novatos.'",
          "'E fogo no chão queima quem pisa nele. Rolar por cima salva a pele. Aprendi isso tarde demais.'",
        ],
        en: [
          "Blacksmith's note: 'I forged two hundred shields in three days. Dragonfire melts steel, but a well-raised shield still stops the blow. Tell the rookies.'",
          "'And fire on the ground burns whoever steps on it. Rolling across saves your skin. I learned that too late.'",
        ],
      },
      soldier: {
        pt: [
          "Carta de um soldado da Guarda Real: 'Mãe, a muralha caiu. A ordem é segurar a rua até a última família sair pelo portal do sul. Prometo voltar para o jantar.'",
          "Não há resposta. O escudo ao lado está queimado, mas a espada continua inteira, como se esperasse alguém.",
        ],
        en: [
          "Letter from a Royal Guard soldier: 'Mother, the wall has fallen. Our orders are to hold the street until the last family leaves through the southern gate. I promise to be home for dinner.'",
          "There is no reply. The shield beside it is scorched, but the sword is whole, as if waiting for someone.",
        ],
      },
      captain: {
        pt: [
          "Ordem do Capitão da Guarda: 'Ninguém entra no castelo. O dragão está no Salão do Tesouro, onde guardamos o ouro dos reis. Ele não quer o ouro, quer o que o ouro cobre.'",
          "'Quando ele desce do teto, a sombra chega primeiro. Quem fica parado morre. Quem rola, vive.'",
        ],
        en: [
          "Order from the Captain of the Guard: 'No one enters the castle. The dragon is in the Treasure Hall, where we keep the kings' gold. He does not want the gold, he wants what the gold covers.'",
          "'When he drops from the ceiling, his shadow arrives first. Whoever stands still dies. Whoever rolls, lives.'",
        ],
      },
      statue: {
        pt: [
          "Estátua do Guardião de Astra, caída. Na base, gravado: 'Defenderei a luz enquanto houver pedra para me erguer e alguém para me lembrar.'",
          "A cabeça rolou para longe. Ninguém a colocou de volta.",
        ],
        en: [
          "Statue of the Guardian of Astra, fallen. Carved on the base: 'I will defend the light as long as there is stone to raise me and someone to remember me.'",
          "The head rolled far away. No one put it back.",
        ],
      },
      child: {
        pt: [
          "Desenho de giz num pedaço de muro: uma casa, uma estrela e um dragãozinho sorrindo.",
          "Embaixo, em letras tortas: 'Papai disse que a luz volta. — Lia'",
        ],
        en: [
          "Chalk drawing on a piece of wall: a house, a star and a little smiling dragon.",
          "Underneath, in crooked letters: 'Dad said the light comes back. — Lia'",
        ],
      },
    },
  },

  // Mensagens das áreas do Capítulo 5.
  chapter5: {
    portalHome: {
      pt: "FRAGMENTO RECUPERADO! UM PORTAL DE LUZ SE ABRIU. VOLTE AO ANCIÃO.",
      en: "FRAGMENT RECOVERED! A PORTAL OF LIGHT HAS OPENED. RETURN TO THE ELDER.",
    },
    sealOpened: {
      pt: "O SELO ASTRAL SE ROMPEU! A TRILHA A OESTE ESTÁ ABERTA.",
      en: "THE ASTRAL SEAL HAS BROKEN! THE TRAIL TO THE WEST IS OPEN.",
    },
    sealClosed: {
      pt: "UM SELO ANTIGO BLOQUEIA O CAMINHO.",
      en: "AN ANCIENT SEAL BLOCKS THE WAY.",
    },
    lightTorch: { pt: "E  •  Acender tocha", en: "E  •  Light torch" },
    ethereal: {
      pt: "O ESPECTRO É INTANGÍVEL NO ESCURO! ATRAIA-O PARA A LUZ DE UMA TOCHA.",
      en: "THE SPECTRE IS INTANGIBLE IN THE DARK! LURE IT INTO A TORCH'S LIGHT.",
    },
    torchLit: {
      pt: "TOCHA ACESA. A LUZ AFASTA A ESCURIDÃO.",
      en: "TORCH LIT. THE LIGHT PUSHES BACK THE DARKNESS.",
    },
    allTorchesLit: {
      pt: "TODAS AS TOCHAS ACESAS! O CEMITÉRIO SE ILUMINA.",
      en: "ALL TORCHES LIT! THE GRAVEYARD LIGHTS UP.",
    },
    ignisShadow: {
      pt: "UMA SOMBRA ENORME CRUZA O CÉU... IGNIS ESTÁ OBSERVANDO.",
      en: "A HUGE SHADOW CROSSES THE SKY... IGNIS IS WATCHING.",
    },
  },

  // Mensagens das áreas do Capítulo 4.
  chapter4: {
    fuse: {
      pt: "A BRASA VAI EXPLODIR! AFASTE-SE OU APAGUE-A ANTES!",
      en: "THE EMBER IS ABOUT TO EXPLODE! GET AWAY OR PUT IT OUT FIRST!",
    },
    portalOpened: {
      pt: "FRAGMENTO RECUPERADO! UM PORTAL DE FOGO SE ABRIU NO TOPO DOS PICOS.",
      en: "FRAGMENT RECOVERED! A FIRE PORTAL HAS OPENED ATOP THE PEAKS.",
    },
    lava: {
      pt: "LAVA! ELA QUEIMA AO PISAR (ROLE POR CIMA PARA ATRAVESSAR SEM DANO).",
      en: "LAVA! IT BURNS TO WALK ON (ROLL ACROSS TO TAKE NO DAMAGE).",
    },
  },

  page: {
    title: {
      pt: "Astra Legacy — Os Fragmentos Astrais",
      en: "Astra Legacy — The Astral Fragments",
    },
    subtitle: {
      pt: "Em busca dos Fragmentos Astrais",
      en: "In search of the Astral Fragments",
    },
    controls: {
      pt: [
        ["WASD / setas", "mover"],
        ["Mouse esq. / J", "mirar e atacar"],
        ["Mouse dir.", "defender"],
        ["Espaço", "rolar"],
        ["Shift", "correr"],
        ["Q", "poção"],
        ["Tab", "equipamento"],
        ["E", "interagir"],
        ["L", "idioma"],
        ["M", "som"],
        ["Esc", "menu"],
      ],
      en: [
        ["WASD / arrows", "move"],
        ["Left mouse / J", "aim and attack"],
        ["Right mouse", "guard"],
        ["Space", "roll"],
        ["Shift", "run"],
        ["Q", "potion"],
        ["Tab", "equipment"],
        ["E", "interact"],
        ["L", "language"],
        ["M", "sound"],
        ["Esc", "menu"],
      ],
    } satisfies Localized<[string, string][]>,
    tagline: {
      pt: "Explore, lute e recupere a luz de Astra.",
      en: "Explore, fight and restore Astra's light.",
    },
    rotate: {
      pt: "Gire o celular para jogar na horizontal",
      en: "Turn your phone sideways to play",
    },
  },

  elder: {
    label: { pt: "Ancião", en: "Elder" },
    name: { pt: "Ancião da Alvorada", en: "Elder of Dawnvale" },
  },

  elderDialogue: {
    intro: {
      pt: [
        "Viajante, você chegou em uma hora sombria. A Floresta Sussurrante está sendo consumida por uma corrupção antiga.",
        "Um lobo corrompido ronda a Trilha da Alvorada e ataca quem se aproxima. Precisamos recuperar esse caminho antes que a escuridão alcance Alvorada.",
        "Encontre o lobo e derrote-o. Que a luz de Astra guie sua espada.",
      ],
      en: [
        "Traveler, you have arrived in a dark hour. The Whispering Forest is being consumed by an ancient corruption.",
        "A corrupted wolf stalks the Dawnvale Trail and attacks anyone who approaches. We must reclaim this path before darkness reaches Dawnvale.",
        "Find the wolf and defeat it. May Astra's light guide your sword.",
      ],
    },
    reminder: {
      pt: [
        "A Trilha da Alvorada fica adiante. Cuidado com o Lobo Corrompido e não deixe que ele cerque você.",
      ],
      en: [
        "The Dawnvale Trail lies ahead. Beware of the Corrupted Wolf and do not let it corner you.",
      ],
    },
    wolfDefeated: {
      pt: [
        "Você conseguiu! Mas a morte do lobo revelou uma presença ainda mais sombria. Siga até o coração da floresta e prepare-se para enfrentar Kael.",
      ],
      en: [
        "You did it! But the wolf's death revealed an even darker presence. Head into the heart of the forest and prepare to face Kael.",
      ],
    },
    bossAwake: {
      pt: [
        "Sinto a presença de Kael no coração da floresta. Prepare-se, viajante. Ele é muito mais perigoso que o lobo.",
      ],
      en: [
        "I sense Kael's presence deep in the forest. Prepare yourself, traveler. He is far more dangerous than the wolf.",
      ],
    },
    bossDefeated: {
      pt: [
        "Você derrotou Kael! Mas a corrupção não nasceu dele... algo o alimentava.",
        "Sinto a luz de um Fragmento Astral nas Ruínas do Santuário, ao norte. Siga a trilha além da clareira e recupere-o antes que a escuridão o consuma.",
      ],
      en: [
        "You defeated Kael! But the corruption did not come from him... something was feeding it.",
        "I sense the light of an Astral Fragment in the Sanctuary Ruins to the north. Follow the trail beyond the clearing and recover it before the darkness consumes it.",
      ],
    },
    firstFragment: {
      pt: [
        "Você recuperou um Fragmento Astral! Sinto a luz de Astra mais forte em você.",
        "Mas outro fragmento chama além do portal, perdido nas águas escuras de um pântano. Alguém o guarda... alguém que conhece magia. Tenha cuidado, viajante.",
      ],
      en: [
        "You recovered an Astral Fragment! I feel Astra's light stronger within you.",
        "But another fragment calls from beyond the portal, lost in the dark waters of a swamp. Someone guards it... someone who knows magic. Be careful, traveler.",
      ],
    },
    secondFragment: {
      pt: [
        "Dois fragmentos! A luz de Astra volta a aquecer estas terras.",
        "O próximo está no alto dos Picos Congelados, onde o inverno nunca termina. Dizem que algo antigo desperta no topo... algo que muda de forma quando ferido.",
      ],
      en: [
        "Two fragments! Astra's light is warming these lands again.",
        "The next one lies atop the Frozen Peaks, where winter never ends. They say something ancient awakens at the summit... something that changes form when wounded.",
      ],
    },
    thirdFragment: {
      pt: [
        "Três fragmentos... Eu mal posso acreditar. A nevasca dos Picos se acalmou no instante em que você tocou o fragmento. Até daqui eu senti.",
        "Mas cuidado, viajante: quanto mais a luz de Astra se reúne, mais Ignis a percebe. Esta noite o céu ao longe ardeu em vermelho, como brasa sob as cinzas.",
        "E agora um portal de fogo se abriu no topo dos Picos. Ele leva às Terras Vulcânicas, onde o próximo fragmento chama. Os servos do dragão estarão à sua espera. Tome cuidado, viajante.",
      ],
      en: [
        "Three fragments... I can hardly believe it. The blizzard on the Peaks calmed the moment you touched the fragment. I felt it even from here.",
        "But beware, traveler: the more Astra's light gathers, the more Ignis senses it. Tonight the distant sky burned red, like embers beneath the ashes.",
        "And now a fire portal has opened atop the Peaks. It leads to the Volcanic Lands, where the next fragment calls. The dragon's servants will be waiting for you. Be careful, traveler.",
      ],
    },
    fourthFragment: {
      pt: [
        "Você voltou! Quatro fragmentos... O Arauto caiu, e com ele a voz de Ignis nestas terras.",
        "Mas no instante em que o fragmento voltou à luz, senti um rugido distante. Ignis acordou de verdade, e o quinto fragmento está onde os dragões vão morrer: o Cemitério de Dragões.",
        "O caminho fica a oeste da vila, além de um Selo Astral que ninguém atravessa há séculos. Com a luz dos quatro fragmentos, eu posso rompê-lo. Vá, viajante. E leve luz com você: lá, os mortos não descansam.",
      ],
      en: [
        "You're back! Four fragments... The Herald has fallen, and with him, Ignis's voice in these lands.",
        "But the moment the fragment returned to the light, I felt a distant roar. Ignis has truly awakened, and the fifth fragment lies where dragons go to die: the Dragon Graveyard.",
        "The path lies west of the village, beyond an Astral Seal no one has crossed in centuries. With the light of four fragments, I can break it. Go, traveler. And bring light with you: there, the dead do not rest.",
      ],
    },
    finale: {
      pt: [
        "Você conseguiu, viajante. Ignis se foi, e o Fragmento Central voltou a brilhar.",
        "Olhe para o céu: pela primeira vez em muitos anos, ele está limpo. A floresta respira, os rios correm, e Astra está em paz.",
        "Esta vila sempre terá um lugar para você. Que a luz de Astra guie seus passos, aonde quer que você vá.",
      ],
      en: [
        "You did it, traveler. Ignis is gone, and the Central Fragment shines again.",
        "Look at the sky: for the first time in many years, it is clear. The forest breathes, the rivers flow, and Astra is at peace.",
        "This village will always have a place for you. May Astra's light guide your steps, wherever you go.",
      ],
    },
    fifthFragment: {
      pt: [
        "Cinco fragmentos... O guardião do cemitério caiu, e os dragões mortos enfim descansam.",
        "Eu senti Ignis se mexer, inquieto. Ele voltou para onde tudo começou: a antiga capital de Astra, a cidadela onde destruiu o Fragmento Central.",
        "Com os cinco fragmentos unidos, posso abrir um caminho até lá. Este é o fim da jornada, viajante. Que a luz de Astra esteja com você.",
      ],
      en: [
        "Five fragments... The graveyard's guardian has fallen, and the dead dragons finally rest.",
        "I felt Ignis stir, restless. He has returned to where it all began: the old capital of Astra, the citadel where he shattered the Central Fragment.",
        "With the five fragments united, I can open a way there. This is the end of the journey, traveler. May Astra's light be with you.",
      ],
    },
    gateOpen: {
      pt: [
        "O Portal Astral está aberto, ali na vila. Ele leva à Cidadela em Ruínas.",
        "Ignis espera no topo do castelo. Cuidado com o fogo nas ruas: a cidade ainda arde desde aquela noite.",
      ],
      en: [
        "The Astral Gate is open, right here in the village. It leads to the Ruined Citadel.",
        "Ignis waits at the top of the castle. Beware the fire in the streets: the city still burns from that night.",
      ],
    },
    sealOpen: {
      pt: [
        "O selo está aberto. Siga a trilha a oeste até o Cemitério de Dragões.",
        "Lá é escuro como a noite mais funda. Acenda as tochas pelo caminho: a luz é sua melhor aliada.",
      ],
      en: [
        "The seal is open. Follow the trail west to the Dragon Graveyard.",
        "It is as dark as the deepest night there. Light the torches along the way: light is your best ally.",
      ],
    },
  } satisfies Record<string, Localized<string[]>>,

  hints: {
    talk: { pt: "E  •  Conversar", en: "E  •  Talk" },
    continue: { pt: "E  •  Continuar", en: "E  •  Continue" },
    skipCutscene: {
      pt: "ENTER, ESPAÇO OU ESC  •  PULAR",
      en: "ENTER, SPACE OR ESC  •  SKIP",
    },
    /** Depois de derrotar o lobo da missão (o comum só diz "derrotado"). */
    wolfQuestDone: {
      pt: "LOBO DERROTADO! VOLTE AO ANCIÃO.",
      en: "WOLF DEFEATED! RETURN TO THE ELDER.",
    },
  },

  // Textos de cada inimigo comum (separados para respeitar o gênero:
  // "lobo atingido", "aranha atingida").
  enemies: {
    wolf: {
      hit: (damage: number): Localized => ({
        pt: `LOBO ATINGIDO! DANO: ${damage}`,
        en: `WOLF HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "LOBO CORROMPIDO DERROTADO!",
        en: "CORRUPTED WOLF DEFEATED!",
      },
    },
    spider: {
      hit: (damage: number): Localized => ({
        pt: `ARANHA ATINGIDA! DANO: ${damage}`,
        en: `SPIDER HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "ARANHA CORROMPIDA DERROTADA!",
        en: "CORRUPTED SPIDER DEFEATED!",
      },
    },
    wisp: {
      hit: (damage: number): Localized => ({
        pt: `ESPÍRITO ATINGIDO! DANO: ${damage}`,
        en: `SPIRIT HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "ESPÍRITO DO PÂNTANO DISSIPADO!",
        en: "SWAMP SPIRIT DISPELLED!",
      },
    },
    iceKnight: {
      hit: (damage: number): Localized => ({
        pt: `CAVALEIRO ATINGIDO! DANO: ${damage}`,
        en: `KNIGHT HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "CAVALEIRO DE GELO DERROTADO!",
        en: "ICE KNIGHT DEFEATED!",
      },
    },
    emberGuard: {
      hit: (damage: number): Localized => ({
        pt: `GUARDA CALCINADO ATINGIDO! DANO: ${damage}`,
        en: `SCORCHED GUARD HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "GUARDA CALCINADO DERROTADO!",
        en: "SCORCHED GUARD DEFEATED!",
      },
    },
    spectre: {
      hit: (damage: number): Localized => ({
        pt: `ESPECTRO ATINGIDO! DANO: ${damage}`,
        en: `SPECTRE HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "ESPECTRO DISSIPADO!",
        en: "SPECTRE DISPELLED!",
      },
    },
    ember: {
      hit: (damage: number): Localized => ({
        pt: `BRASA VIVA ATINGIDA! DANO: ${damage}`,
        en: `LIVING EMBER HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "BRASA VIVA APAGADA!",
        en: "LIVING EMBER EXTINGUISHED!",
      },
    },
  } satisfies Record<
    EnemyKind,
    { hit: (damage: number) => Localized; defeated: Localized }
  >,

  // Equipamentos: nome e descrição de cada item.
  items: {
    ironSword: {
      name: { pt: "ESPADA DE FERRO", en: "IRON SWORD" },
      description: {
        pt: "Uma espada simples e confiável. Golpes rápidos.",
        en: "A simple, reliable sword. Quick strikes.",
      },
    },
    corruptedBlade: {
      name: { pt: "LÂMINA CORROMPIDA", en: "CORRUPTED BLADE" },
      description: {
        pt: "A espada de Kael. Golpes mais fortes, porém mais lentos.",
        en: "Kael's sword. Stronger but slower strikes.",
      },
    },
    glacialBlade: {
      name: { pt: "LÂMINA GLACIAL", en: "GLACIAL BLADE" },
      description: {
        pt: "Forjada no coração do Colosso. Forte e rápida.",
        en: "Forged from the Colossus's heart. Strong and swift.",
      },
    },
    travelerTunic: {
      name: { pt: "TÚNICA DE VIAJANTE", en: "TRAVELER'S TUNIC" },
      description: {
        pt: "Roupa leve de viagem. Não protege, mas não pesa.",
        en: "Light travel clothes. No protection, but no weight.",
      },
    },
    stoneArmor: {
      name: { pt: "ARMADURA DE PEDRA", en: "STONE ARMOR" },
      description: {
        pt: "Feita dos restos da Sentinela. Reduz o dano, mas pesa.",
        en: "Made from the Sentinel's remains. Reduces damage, but is heavy.",
      },
    },
    dragonHeart: {
      name: { pt: "CORAÇÃO DE DRAGÃO", en: "DRAGON HEART" },
      description: {
        pt: "Pulsa como um coração vivo. Rolamentos quase sem espera.",
        en: "It beats like a living heart. Rolls with almost no wait.",
      },
    },
    emberMantle: {
      name: { pt: "MANTO DE BRASAS", en: "EMBER MANTLE" },
      description: {
        pt: "O manto do Arauto, quente como brasa. Protege sem pesar.",
        en: "The Herald's mantle, warm as embers. Protects without weighing you down.",
      },
    },
    swampAmulet: {
      name: { pt: "AMULETO DO PÂNTANO", en: "SWAMP AMULET" },
      description: {
        pt: "Magia da feiticeira. Poções curam mais e o rolamento recarrega rápido.",
        en: "The sorceress's magic. Potions heal more and rolls recharge faster.",
      },
    },
  } satisfies Record<ItemId, { name: Localized; description: Localized }>,

  equipment: {
    obtained: (name: Localized): Localized => ({
      pt: `ITEM OBTIDO E EQUIPADO: ${name.pt}  (TAB: EQUIPAMENTO)`,
      en: `ITEM OBTAINED AND EQUIPPED: ${name.en}  (TAB: EQUIPMENT)`,
    }),
    title: { pt: "EQUIPAMENTO", en: "EQUIPMENT" },
    slots: {
      weapon: { pt: "ARMA", en: "WEAPON" },
      armor: { pt: "ARMADURA", en: "ARMOR" },
      amulet: { pt: "AMULETO", en: "AMULET" },
    } satisfies Record<EquipmentSlot, Localized>,
    // Espaços vazios: soco, sem armadura, sem amuleto.
    emptySlot: {
      weapon: {
        name: { pt: "PUNHOS", en: "FISTS" },
        description: {
          pt: "Sem arma: golpes fracos, mas muito rápidos.",
          en: "No weapon: weak but very quick strikes.",
        },
      },
      armor: {
        name: { pt: "SEM ARMADURA", en: "NO ARMOR" },
        description: {
          pt: "Mais leve e mais rápido, mas recebe mais dano.",
          en: "Lighter and faster, but takes more damage.",
        },
      },
      amulet: {
        name: { pt: "NENHUM", en: "NONE" },
        description: {
          pt: "Nenhum amuleto equipado.",
          en: "No amulet equipped.",
        },
      },
    } satisfies Record<EquipmentSlot, { name: Localized; description: Localized }>,
    equippedTag: { pt: "EM USO", en: "EQUIPPED" },
    inventory: { pt: "INVENTÁRIO", en: "INVENTORY" },
    attributes: { pt: "ATRIBUTOS", en: "ATTRIBUTES" },
    potions: { pt: "POÇÕES", en: "POTIONS" },
    emptyCell: { pt: "Espaço vazio na mochila.", en: "Empty backpack slot." },
    rarity: {
      common: { pt: "COMUM", en: "COMMON" },
      uncommon: { pt: "INCOMUM", en: "UNCOMMON" },
      rare: { pt: "RARO", en: "RARE" },
      veryRare: { pt: "MUITO RARO", en: "VERY RARE" },
    } satisfies Record<Rarity, Localized>,
    stats: {
      level: { pt: "NÍVEL", en: "LEVEL" },
      health: { pt: "VIDA", en: "HEALTH" },
      damage: { pt: "DANO", en: "DAMAGE" },
      attackInterval: { pt: "INTERVALO DO GOLPE", en: "STRIKE INTERVAL" },
      defense: { pt: "DEFESA", en: "DEFENSE" },
      speed: { pt: "VELOCIDADE", en: "SPEED" },
      potionHeal: { pt: "CURA DA POÇÃO", en: "POTION HEALING" },
      rollCooldown: { pt: "RECARGA DO ROLAMENTO", en: "ROLL RECHARGE" },
    },
    secondsValue: (ms: number): Localized => ({
      pt: `${seconds(ms, "pt")} s`,
      en: `${seconds(ms, "en")} s`,
    }),
    replaces: (name: Localized): Localized => ({
      pt: `Substitui: ${name.pt}`,
      en: `Replaces: ${name.en}`,
    }),
    equipAction: { pt: "Enter / clique: equipar", en: "Enter / click: equip" },
    unequipAction: { pt: "Enter / clique: tirar", en: "Enter / click: remove" },
    hint: {
      pt: "Clique  pegar / soltar   •   Botão direito ou Enter  equipar / tirar   •   Setas  escolher   •   Esc  cancelar / fechar",
      en: "Click  pick up / drop   •   Right-click or Enter  equip / remove   •   Arrows  select   •   Esc  cancel / close",
    },
    // Espaços que ainda não têm nenhum item no jogo.
    moreSlots: {
      helmet: { pt: "CAPACETE", en: "HELMET" },
      gloves: { pt: "LUVAS", en: "GLOVES" },
      boots: { pt: "BOTAS", en: "BOOTS" },
      belt: { pt: "CINTO", en: "BELT" },
      ring: { pt: "ANEL", en: "RING" },
    },
    reservedSlot: {
      pt: "Nenhum item deste tipo foi encontrado ainda.",
      en: "No item of this type has been found yet.",
    },
    flask: {
      name: { pt: "FRASCO DE VIDA", en: "LIFE FLASK" },
      kind: { pt: "FRASCO", en: "FLASK" },
      heal: (amount: number): Localized => ({
        pt: `Cura ${amount} de vida`,
        en: `Restores ${amount} health`,
      }),
      charges: (count: number, max: number): Localized => ({
        pt: `Cargas: ${count} / ${max}`,
        en: `Charges: ${count} / ${max}`,
      }),
      use: { pt: "Tecla Q: beber durante o jogo", en: "Q key: drink during play" },
    },
    tip: {
      pickUp: { pt: "Clique: pegar", en: "Click: pick up" },
      equip: { pt: "Botão direito: equipar", en: "Right-click: equip" },
      remove: { pt: "Botão direito: tirar", en: "Right-click: remove" },
      inUse: { pt: "EM USO", en: "EQUIPPED" },
      bagFull: { pt: "SEM ESPAÇO NA MOCHILA", en: "NO ROOM IN THE BACKPACK" },
      wrongSlot: { pt: "ESSE ITEM NÃO SERVE AQUI", en: "THIS ITEM DOES NOT FIT HERE" },
    },
    changed: (name: Localized): Localized => ({
      pt: `EQUIPADO: ${name.pt}`,
      en: `EQUIPPED: ${name.en}`,
    }),
    weaponStats: (damage: number, cooldownMs: number): Localized => ({
      pt: `Dano ${damage}  •  um golpe a cada ${seconds(cooldownMs, "pt")} s`,
      en: `Damage ${damage}  •  one strike every ${seconds(cooldownMs, "en")} s`,
    }),
    armorStats: (damageTaken: number, speed: number): Localized => ({
      pt: `Dano recebido ${percent(damageTaken)}%  •  velocidade ${percent(speed)}%`,
      en: `Damage taken ${percent(damageTaken)}%  •  speed ${percent(speed)}%`,
    }),
    amuletStats: (potionHeal: number, rollCooldown: number): Localized => ({
      pt: `Poções curam ${potionHeal}  •  rolamento recarrega em ${seconds(rollCooldown, "pt")} s`,
      en: `Potions heal ${potionHeal}  •  roll recharges in ${seconds(rollCooldown, "en")} s`,
    }),
    // Linha "NÍVEL" dos atributos (needed = 0 no nível máximo).
    levelValue: (level: number, current: number, needed: number): Localized =>
      needed > 0
        ? { pt: `${level}  (${current}/${needed} XP)`, en: `${level}  (${current}/${needed} XP)` }
        : { pt: `${level}  (MÁXIMO)`, en: `${level}  (MAX)` },
  },

  // Níveis do herói (XP).
  level: {
    // Com Novo Jogo+, mostra a volta: "NV 10  •  NG+1".
    hud: (level: number, newGamePlus: number): Localized => {
      const cycle = newGamePlus > 0 ? `  •  NG+${newGamePlus}` : "";

      return { pt: `NV ${level}${cycle}`, en: `LV ${level}${cycle}` };
    },
    popup: { pt: "SUBIU DE NÍVEL!", en: "LEVEL UP!" },
    up: (level: number): Localized => ({
      pt: `NÍVEL ${level}! MAIS VIDA E MAIS DANO (VIDA CHEIA)`,
      en: `LEVEL ${level}! MORE HEALTH AND DAMAGE (HEALTH RESTORED)`,
    }),
  },

  // Poções de cura.
  potions: {
    drank: (heal: number): Localized => ({
      pt: `POÇÃO BEBIDA! +${heal} DE VIDA`,
      en: `POTION USED! +${heal} HEALTH`,
    }),
    none: {
      pt: "VOCÊ NÃO TEM POÇÕES",
      en: "YOU HAVE NO POTIONS",
    },
    fullHealth: {
      pt: "SUA VIDA JÁ ESTÁ CHEIA",
      en: "YOUR HEALTH IS ALREADY FULL",
    },
    picked: (count: number, max: number): Localized => ({
      pt: `POÇÃO OBTIDA! (${count}/${max})`,
      en: `POTION FOUND! (${count}/${max})`,
    }),
    bagFull: {
      pt: "VOCÊ JÁ CARREGA O MÁXIMO DE POÇÕES",
      en: "YOU ARE ALREADY CARRYING THE MAXIMUM POTIONS",
    },
    refilled: {
      pt: "PEDRA ASTRAL: POÇÕES RECARREGADAS",
      en: "ASTRAL STONE: POTIONS REFILLED",
    },
    checkpointRefilled: {
      pt: "CHECKPOINT SALVO • POÇÕES RECARREGADAS",
      en: "CHECKPOINT SAVED • POTIONS REFILLED",
    },
  },

  combat: {
    blocked: {
      pt: "BLOQUEADO! ATAQUE PELAS COSTAS OU LOGO DEPOIS DO GOLPE DELE",
      en: "BLOCKED! STRIKE FROM BEHIND OR RIGHT AFTER HIS ATTACK",
    },
    deflected: {
      pt: "PROJÉTIL REBATIDO!",
      en: "PROJECTILE DEFLECTED!",
    },
    missed: {
      pt: "O GOLPE NÃO ALCANÇOU NENHUM INIMIGO",
      en: "YOUR ATTACK DIDN'T REACH ANY ENEMY",
    },
    playerHurt: (damage: number): Localized => ({
      pt: `VOCÊ RECEBEU ${damage} DE DANO`,
      en: `YOU TOOK ${damage} DAMAGE`,
    }),
  },

  // Textos de cada chefe.
  bosses: {
    kael: {
      name: { pt: "KAEL", en: "KAEL" },
      appeared: {
        pt: "UMA PRESENÇA SOMBRIA SURGIU...",
        en: "A DARK PRESENCE HAS AWAKENED...",
      },
      missed: {
        pt: "VOCÊ PRECISA SE APROXIMAR E VIRAR PARA KAEL",
        en: "GET CLOSER AND FACE KAEL",
      },
      hit: (damage: number): Localized => ({
        pt: `KAEL ATINGIDO! DANO: ${damage}`,
        en: `KAEL HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "KAEL DERROTADO! A BARREIRA AO NORTE SE DESFEZ.",
        en: "KAEL DEFEATED! THE BARRIER TO THE NORTH HAS FADED.",
      },
      charging: {
        pt: "KAEL VAI AVANÇAR! SAIA DO CAMINHO!",
        en: "KAEL IS ABOUT TO CHARGE! GET OUT OF THE WAY!",
      },
      stunned: {
        pt: "KAEL BATEU E FICOU ATORDOADO! ATAQUE AGORA!",
        en: "KAEL CRASHED AND IS STUNNED! ATTACK NOW!",
      },
    },
    sentinel: {
      name: { pt: "SENTINELA DE PEDRA", en: "STONE SENTINEL" },
      appeared: {
        pt: "A SENTINELA DE PEDRA DESPERTOU!",
        en: "THE STONE SENTINEL HAS AWAKENED!",
      },
      missed: {
        pt: "APROXIME-SE E VIRE PARA A SENTINELA",
        en: "GET CLOSER AND FACE THE SENTINEL",
      },
      hit: (damage: number): Localized => ({
        pt: `SENTINELA ATINGIDA! DANO: ${damage}`,
        en: `SENTINEL HIT! DAMAGE: ${damage}`,
      }),
      defeated: {
        pt: "SENTINELA DERROTADA! O FRAGMENTO FOI LIBERTADO.",
        en: "SENTINEL DEFEATED! THE FRAGMENT HAS BEEN RELEASED.",
      },
    },
    witch: {
      name: { pt: "FEITICEIRA DO PÂNTANO", en: "SWAMP SORCERESS" },
      appeared: {
        pt: "A FEITICEIRA DO PÂNTANO DESPERTOU!",
        en: "THE SWAMP SORCERESS HAS AWAKENED!",
      },
      missed: {
        pt: "APROXIME-SE E VIRE PARA A FEITICEIRA",
        en: "GET CLOSER AND FACE THE SORCERESS",
      },
      hit: (damage: number): Localized => ({
        pt: `FEITICEIRA ATINGIDA! DANO: ${damage}`,
        en: `SORCERESS HIT! DAMAGE: ${damage}`,
      }),
      teleported: {
        pt: "A FEITICEIRA SE TELEPORTOU!",
        en: "THE SORCERESS TELEPORTED!",
      },
      marks: {
        pt: "MARCAS SOMBRIAS! NÃO PARE DE SE MOVER!",
        en: "SHADOW MARKS! KEEP MOVING!",
      },
      enraged: {
        pt: "A FEITICEIRA ESTÁ FURIOSA!",
        en: "THE SORCERESS IS ENRAGED!",
      },
      defeated: {
        pt: "FEITICEIRA DERROTADA! O SEGUNDO FRAGMENTO FOI LIBERTADO.",
        en: "SORCERESS DEFEATED! THE SECOND FRAGMENT HAS BEEN RELEASED.",
      },
    },
    ignis: {
      name: { pt: "IGNIS, O DRAGÃO DAS SOMBRAS", en: "IGNIS, THE SHADOW DRAGON" },
      descending: {
        pt: "O CHÃO TREME... ALGO ENORME ESTÁ DESCENDO PELO TETO!",
        en: "THE GROUND SHAKES... SOMETHING HUGE IS COMING DOWN THROUGH THE ROOF!",
      },
      intro: {
        speaker: { pt: "IGNIS", en: "IGNIS" },
        hero: { pt: "HERÓI", en: "HERO" },
        line1: {
          pt: "Então foi você quem reuniu os fragmentos de Astra... pequena luz teimosa.",
          en: "So it was you who gathered the fragments of Astra... stubborn little light.",
        },
        line2: {
          pt: "Astra não vai se apagar. Não enquanto eu estiver de pé.",
          en: "Astra will not go out. Not while I still stand.",
        },
        line3: {
          pt: "Este reino foi meu por mil anos. Esta noite, a última chama se apaga!",
          en: "This kingdom was mine for a thousand years. Tonight, the last flame dies!",
        },
        line4: {
          pt: "Venha, herói. Mostre se a esperança ainda vale alguma coisa.",
          en: "Come, hero. Show me if hope is still worth anything.",
        },
      },
      phaseLines: {
        phase1: {
          pt: "Cada passo seu faz o chão tremer, pequeno herói... e ainda assim você avança.",
          en: "Every step of yours shakes the floor, little hero... and still you come.",
        },
        phase2: {
          pt: "Chega! Vou queimar este salão inteiro com você dentro!",
          en: "Enough! I will burn this entire hall with you inside it!",
        },
        phase3: {
          pt: "Essa luz... ela queima! Pare, por favor... pare!",
          en: "That light... it burns! Stop, please... stop!",
        },
      },
      lastWords: {
        pt: "Então é assim que a luz parece... de perto. Eu só queria... não ficar no escuro.",
        en: "So this is what the light looks like... up close. I only wanted... not to be left in the dark.",
      },
      stomp: {
        pt: "IGNIS VAI PISAR! ROLE QUANDO A ONDA CHEGAR!",
        en: "IGNIS IS ABOUT TO STOMP! ROLL WHEN THE WAVE REACHES YOU!",
      },
      rain: {
        pt: "CHUVA DE FOGO! FIQUE ATENTO AOS AVISOS NO CHÃO!",
        en: "FIRE RAIN! WATCH THE WARNINGS ON THE GROUND!",
      },
      strafe: {
        pt: "IGNIS CUSPE FOGO DO ALTO! NÃO PARE DE SE MOVER!",
        en: "IGNIS SPITS FIRE FROM ABOVE! KEEP MOVING!",
      },
      combo: {
        pt: "IGNIS ENLOUQUECEU! UMA SEQUÊNCIA DE GOLPES!",
        en: "IGNIS HAS GONE WILD! A CHAIN OF STRIKES!",
      },
      comboEnd: {
        pt: "ELE ESTÁ EXAUSTO! ATAQUE AGORA!",
        en: "HE IS EXHAUSTED! STRIKE NOW!",
      },
      pillarFell: {
        pt: "UM PILAR DESABOU! USE-O COMO ESCUDO CONTRA O FOGO.",
        en: "A PILLAR HAS FALLEN! USE IT AS A SHIELD AGAINST THE FIRE.",
      },
      goldCollapse: {
        pt: "O OURO DESABA!",
        en: "THE GOLD COLLAPSES!",
      },
      landed: {
        pt: "IGNIS DESCEU DO CÉU! A BATALHA FINAL COMEÇOU!",
        en: "IGNIS HAS DESCENDED! THE FINAL BATTLE BEGINS!",
      },
      missed: {
        pt: "APROXIME-SE E VIRE PARA IGNIS",
        en: "GET CLOSER AND FACE IGNIS",
      },
      hit: (damage: number): Localized => ({
        pt: `IGNIS ATINGIDO! DANO: ${damage}`,
        en: `IGNIS HIT! DAMAGE: ${damage}`,
      }),
      breath: {
        pt: "IGNIS VAI SOPRAR FOGO! SAIA DA FRENTE DELE!",
        en: "IGNIS IS ABOUT TO BREATHE FIRE! GET OUT OF HIS WAY!",
      },
      tail: {
        pt: "CUIDADO COM A CAUDA!",
        en: "WATCH OUT FOR THE TAIL!",
      },
      takeoff: {
        pt: "IGNIS LEVANTA VOO! ESPERE ELE POUSAR PARA ATACAR.",
        en: "IGNIS TAKES FLIGHT! WAIT FOR HIM TO LAND TO ATTACK.",
      },
      airborne: {
        pt: "IGNIS ESTÁ NO AR! ESPERE ELE POUSAR.",
        en: "IGNIS IS IN THE AIR! WAIT FOR HIM TO LAND.",
      },
      barrage: {
        pt: "BOLAS DE FOGO! CONTINUE SE MOVENDO!",
        en: "FIREBALLS! KEEP MOVING!",
      },
      dive: {
        pt: "IGNIS VAI MERGULHAR! SAIA DO CAMINHO!",
        en: "IGNIS IS ABOUT TO DIVE! GET OUT OF THE WAY!",
      },
      grounded: {
        pt: "IGNIS POUSOU! ATAQUE AGORA!",
        en: "IGNIS HAS LANDED! ATTACK NOW!",
      },
      enraged: {
        pt: "IGNIS ESTÁ FURIOSO! O CHÃO COMEÇA A SE QUEBRAR!",
        en: "IGNIS IS ENRAGED! THE FLOOR STARTS TO BREAK!",
      },
      cracks: {
        pt: "O CHÃO SE QUEBROU! NÃO PISE NAS FENDAS DE FOGO!",
        en: "THE FLOOR HAS BROKEN! DON'T STEP INTO THE FIRE CRACKS!",
      },
      defeated: {
        pt: "IGNIS FOI DERROTADO!",
        en: "IGNIS HAS BEEN DEFEATED!",
      },
    },
    dragonKnight: {
      name: { pt: "CAVALEIRO DRACÔNICO", en: "DRAGON KNIGHT" },
      appeared: {
        pt: "O CAVALEIRO DRACÔNICO ERGUE A ESPADA! AS TOCHAS DA ARENA SE ACENDEM.",
        en: "THE DRAGON KNIGHT RAISES HIS SWORD! THE ARENA TORCHES IGNITE.",
      },
      missed: {
        pt: "APROXIME-SE E VIRE PARA O CAVALEIRO",
        en: "GET CLOSER AND FACE THE KNIGHT",
      },
      hit: (damage: number): Localized => ({
        pt: `CAVALEIRO ATINGIDO! DANO: ${damage}`,
        en: `KNIGHT HIT! DAMAGE: ${damage}`,
      }),
      guard: {
        pt: "O CAVALEIRO ESTÁ EM GUARDA! NÃO ATAQUE AGORA!",
        en: "THE KNIGHT IS ON GUARD! DON'T ATTACK NOW!",
      },
      parried: {
        pt: "APARADO! O CAVALEIRO CONTRA-ATACA!",
        en: "PARRIED! THE KNIGHT COUNTERATTACKS!",
      },
      opening: {
        pt: "BRECHA! ATAQUE AGORA!",
        en: "OPENING! ATTACK NOW!",
      },
      leap: {
        pt: "O CAVALEIRO VAI SALTAR! SAIA DO CÍRCULO!",
        en: "THE KNIGHT IS ABOUT TO LEAP! GET OUT OF THE CIRCLE!",
      },
      enraged: {
        pt: "O SANGUE DE DRAGÃO FERVE! O CAVALEIRO FICA FURIOSO E MAIS RÁPIDO!",
        en: "THE DRAGON BLOOD BOILS! THE KNIGHT GROWS FURIOUS AND FASTER!",
      },
      phase2: {
        pt: "O CAVALEIRO CHAMA OS ESPECTROS! CUIDADO COM O GIRO DA ESPADA!",
        en: "THE KNIGHT CALLS THE SPECTRES! WATCH OUT FOR THE SWORD SPIN!",
      },
      spin: {
        pt: "O CAVALEIRO VAI GIRAR A ESPADA! AFASTE-SE OU ROLE!",
        en: "THE KNIGHT IS ABOUT TO SPIN HIS SWORD! BACK AWAY OR ROLL!",
      },
      defeated: {
        pt: "CAVALEIRO DRACÔNICO DERROTADO! O QUINTO FRAGMENTO FOI LIBERTADO.",
        en: "DRAGON KNIGHT DEFEATED! THE FIFTH FRAGMENT HAS BEEN RELEASED.",
      },
    },
    herald: {
      name: { pt: "ARAUTO DE IGNIS", en: "HERALD OF IGNIS" },
      appeared: {
        pt: "O ARAUTO DE IGNIS DESPERTOU!",
        en: "THE HERALD OF IGNIS HAS AWAKENED!",
      },
      missed: {
        pt: "APROXIME-SE E VIRE PARA O ARAUTO",
        en: "GET CLOSER AND FACE THE HERALD",
      },
      hit: (damage: number): Localized => ({
        pt: `ARAUTO ATINGIDO! DANO: ${damage}`,
        en: `HERALD HIT! DAMAGE: ${damage}`,
      }),
      columns: {
        pt: "COLUNAS DE FOGO! CONTINUE SE MOVENDO!",
        en: "FIRE COLUMNS! KEEP MOVING!",
      },
      nova: {
        pt: "O ARAUTO VAI EXPLODIR EM CHAMAS! AFASTE-SE!",
        en: "THE HERALD IS ABOUT TO BURST INTO FLAMES! GET AWAY!",
      },
      summon: {
        pt: "O ARAUTO CHAMOU BRASAS VIVAS!",
        en: "THE HERALD SUMMONED LIVING EMBERS!",
      },
      fan: {
        pt: "LEQUE DE FOGO! DEFENDA COM O ESCUDO OU ROLE!",
        en: "FIRE FAN! BLOCK WITH YOUR SHIELD OR ROLL!",
      },
      sweep: {
        pt: "FILEIRA DE COLUNAS! SAIA DA LINHA!",
        en: "ROW OF COLUMNS! GET OFF THE LINE!",
      },
      eruption: {
        pt: "A CRATERA ENTRA EM ERUPÇÃO!",
        en: "THE CRATER ERUPTS!",
      },
      phase2: {
        pt: "O ARAUTO LIBERA UM NOVO PODER!",
        en: "THE HERALD UNLEASHES A NEW POWER!",
      },
      enraged: {
        pt: "O ARAUTO ESTÁ FURIOSO! O FOGO FICA MAIS FORTE!",
        en: "THE HERALD IS ENRAGED! THE FIRE GROWS STRONGER!",
      },
      defeated: {
        pt: "ARAUTO DE IGNIS DERROTADO! O QUARTO FRAGMENTO FOI LIBERTADO.",
        en: "HERALD OF IGNIS DEFEATED! THE FOURTH FRAGMENT HAS BEEN RELEASED.",
      },
    },
    colossus: {
      name: { pt: "COLOSSO DE GELO", en: "FROST COLOSSUS" },
      spiritName: { pt: "ESPÍRITO DO INVERNO", en: "WINTER SPIRIT" },
      appeared: {
        pt: "O COLOSSO DE GELO DESPERTOU!",
        en: "THE FROST COLOSSUS HAS AWAKENED!",
      },
      missed: {
        pt: "APROXIME-SE E VIRE PARA O CHEFE",
        en: "GET CLOSER AND FACE THE BOSS",
      },
      hit: (damage: number): Localized => ({
        pt: `CHEFE ATINGIDO! DANO: ${damage}`,
        en: `BOSS HIT! DAMAGE: ${damage}`,
      }),
      spikes: {
        pt: "ESPINHOS DE GELO! SAIA DA LINHA!",
        en: "ICE SPIKES! GET OUT OF THE LINE!",
      },
      transformed: {
        pt: "A ARMADURA SE PARTIU! O ESPÍRITO DO INVERNO SE LIBERTOU!",
        en: "THE ARMOR SHATTERED! THE WINTER SPIRIT BROKE FREE!",
      },
      dashing: {
        pt: "O ESPÍRITO VAI AVANÇAR! SAIA DO CAMINHO!",
        en: "THE SPIRIT IS ABOUT TO CHARGE! GET OUT OF THE WAY!",
      },
      dizzy: {
        pt: "O ESPÍRITO ESTÁ TONTO! ATAQUE AGORA!",
        en: "THE SPIRIT IS DAZED! ATTACK NOW!",
      },
      rain: {
        pt: "ESTALACTITES! FIQUE EM MOVIMENTO!",
        en: "ICICLES! KEEP MOVING!",
      },
      nova: {
        pt: "ONDA GÉLIDA! ROLE POR CIMA DO ANEL!",
        en: "FROST WAVE! ROLL OVER THE RING!",
      },
      blink: {
        pt: "O ESPÍRITO SUMIU! CUIDADO ÀS SUAS COSTAS!",
        en: "THE SPIRIT VANISHED! WATCH YOUR BACK!",
      },
      enraged: {
        pt: "O ESPÍRITO ENLOUQUECEU DE FÚRIA!",
        en: "THE SPIRIT IS ENRAGED!",
      },
      defeated: {
        pt: "ESPÍRITO DO INVERNO DERROTADO! O TERCEIRO FRAGMENTO FOI LIBERTADO.",
        en: "WINTER SPIRIT DEFEATED! THE THIRD FRAGMENT HAS BEEN RELEASED.",
      },
    },
  },

  // Depois do fim da história: a vila viva e a estátua do herói.
  peace: {
    readHint: { pt: "E  •  Ler a placa", en: "E  •  Read the plaque" },
    statue: {
      name: { pt: "Placa da estátua", en: "Statue plaque" },
      lines: {
        pt: [
          "\"Ao viajante que chegou na hora mais escura e nos devolveu o céu.\"",
          "Embaixo, em letra torta de criança: \"obrigada pelo sol\".",
        ],
        en: [
          "\"To the traveler who came in our darkest hour and gave us back the sky.\"",
          "Below it, in a child's crooked handwriting: \"thank you for the sun\".",
        ],
      },
    },
    villagers: {
      child: {
        name: { pt: "Criança", en: "Child" },
        lines: {
          pt: [
            "Eu que escolhi as flores! O vovô disse que a estátua ficou parecida, mas eu acho que você é mais alto.",
          ],
          en: [
            "I picked the flowers myself! Grandpa says the statue looks just like you, but I think you are taller.",
          ],
        },
      },
      woman: {
        name: { pt: "Moradora", en: "Villager" },
        lines: {
          pt: [
            "Estendi a roupa do lado de fora hoje. Parece bobo, eu sei. Fazia anos que nada secava ao sol.",
          ],
          en: [
            "I hung the laundry outside today. Silly, I know. Nothing had dried in the sun for years.",
          ],
        },
      },
      farmer: {
        name: { pt: "Lavrador", en: "Farmer" },
        lines: {
          pt: [
            "Os bichos da mata mudaram. Passei do lado de uma aranha e ela nem ligou. Se você não mexer com eles, eles não mexem com você.",
          ],
          en: [
            "The creatures in the woods have changed. I walked right past a spider and it did not care. Leave them alone and they will leave you alone.",
          ],
        },
      },
      smith: {
        name: { pt: "Ferreiro", en: "Blacksmith" },
        lines: {
          pt: [
            "Passei a vida fazendo espada. Ontem me pediram uma enxada. Nunca trabalhei tão feliz.",
          ],
          en: [
            "I spent my life forging swords. Yesterday someone asked me for a hoe. I have never worked so happily.",
          ],
        },
      },
    },
  },

  // Final do jogo (EndingScene): desfecho, créditos e despedida.
  ending: {
    epilogue: {
      pt: [
        "Com o último rugido de Ignis, o fogo que queimava a Cidadela se apagou.",
        "Os cinco Fragmentos Astrais se uniram no lugar onde tudo começou, e o Fragmento Central voltou a brilhar.",
        "A luz de Astra se espalhou pelas terras: a corrupção deixou a floresta, a névoa deixou o pântano, a nevasca se acalmou nos picos e o fogo adormeceu nas terras vulcânicas.",
      ],
      en: [
        "With Ignis's last roar, the fire burning the Citadel went out.",
        "The five Astral Fragments came together where it all began, and the Central Fragment shone once more.",
        "Astra's light spread across the land: the corruption left the forest, the mist left the swamp, the blizzard calmed over the peaks and the fire fell asleep in the volcanic lands.",
      ],
    },
    regions: {
      forest: {
        title: { pt: "FLORESTA E RUÍNAS", en: "FOREST AND RUINS" },
        caption: {
          pt: "A corrupção deixou a floresta. As árvores voltaram a ser verdes e o santuário das ruínas voltou a brilhar.",
          en: "The corruption left the forest. The trees turned green again and the sanctuary ruins glowed once more.",
        },
      },
      swamp: {
        title: { pt: "PÂNTANO SOMBRIO", en: "SHADOW SWAMP" },
        caption: {
          pt: "A névoa deixou o pântano. A água voltou a ficar clara e as criaturas das sombras adormeceram.",
          en: "The mist left the swamp. The water ran clear again and the creatures of the shadows fell asleep.",
        },
      },
      peaks: {
        title: { pt: "PICOS CONGELADOS", en: "FROZEN PEAKS" },
        caption: {
          pt: "A nevasca se acalmou nos picos. O gelo parou de ranger e o silêncio voltou às montanhas.",
          en: "The blizzard calmed over the peaks. The ice stopped groaning and silence returned to the mountains.",
        },
      },
      graveyard: {
        title: { pt: "CEMITÉRIO DE DRAGÕES", en: "DRAGON GRAVEYARD" },
        caption: {
          pt: "No Cemitério de Dragões, os espíritos inquietos finalmente descansaram em paz.",
          en: "In the Dragon Graveyard, the restless spirits finally found peace.",
        },
      },
      volcano: {
        title: { pt: "TERRAS VULCÂNICAS", en: "VOLCANIC LANDS" },
        caption: {
          pt: "O fogo adormeceu nas terras vulcânicas, e o chão parou de tremer.",
          en: "The fire fell asleep in the volcanic lands, and the ground stopped shaking.",
        },
      },
    },
    // A volta para casa: última cena antes dos créditos.
    village: {
      title: { pt: "VILA DA ALVORADA", en: "DAWNVALE" },
      speakers: {
        elder: { pt: "Ancião da Alvorada", en: "Elder of Dawnvale" },
        child: { pt: "Criança", en: "Child" },
        hero: { pt: "Herói", en: "Hero" },
      },
      lines: [
        {
          who: "elder",
          text: {
            pt: "Vocês estão vendo? O céu... Meu avô me contava de um céu assim. Eu achava que era só história.",
            en: "Do you all see it? The sky... My grandfather used to tell me of a sky like this. I thought it was only a story.",
          },
        },
        {
          who: "child",
          text: {
            pt: "Vovô, aquela luz grande ali... é o sol?",
            en: "Grandpa, that big light over there... is that the sun?",
          },
        },
        {
          who: "elder",
          text: {
            pt: "É, pequena. É o sol. E foi este viajante quem o trouxe de volta.",
            en: "Yes, little one. That is the sun. And this traveler is the one who brought it back.",
          },
        },
        {
          who: "hero",
          text: {
            pt: "Eu só carreguei a luz até lá. Ela sempre foi de vocês.",
            en: "I only carried the light there. It was always yours.",
          },
        },
        {
          who: "elder",
          text: {
            pt: "Então descanse, meu amigo. Você chegou aqui como viajante. Hoje, está em casa.",
            en: "Then rest, my friend. You came here as a traveler. Today, you are home.",
          },
        },
      ],
      closing: {
        pt: "A longa noite de Astra tinha chegado ao fim.",
        en: "Astra's long night had come to an end.",
      },
    },
    credits: {
      pt: [
        "ASTRA LEGACY",
        "",
        "Criado por",
        "Samuel Peixoto",
        "",
        "Programação, design, história e arte",
        "Samuel Peixoto",
        "",
        "Feito com",
        "Phaser 4  •  TypeScript  •  Vite",
        "",
        "Todos os gráficos, sons e músicas",
        "foram criados por código",
        "",
        "Obrigado por jogar!",
      ],
      en: [
        "ASTRA LEGACY",
        "",
        "Created by",
        "Samuel Peixoto",
        "",
        "Programming, design, story and art",
        "Samuel Peixoto",
        "",
        "Made with",
        "Phaser 4  •  TypeScript  •  Vite",
        "",
        "All graphics, sounds and music",
        "were created in code",
        "",
        "Thank you for playing!",
      ],
    },
    thanks: { pt: "FIM", en: "THE END" },
    skip: { pt: "Enter  •  Pular", en: "Enter  •  Skip" },
    options: {
      pt: "Enter  •  Continuar explorando        Esc  •  Tela inicial",
      en: "Enter  •  Keep exploring        Esc  •  Title screen",
    },
    newGamePlusUnlocked: {
      pt: "NOVO JOGO+ LIBERADO NA TELA INICIAL",
      en: "NEW GAME+ UNLOCKED ON THE TITLE SCREEN",
    },
  },

  // Placar online da Arena (systems/leaderboard.ts), na tela de resultado.
  leaderboard: {
    submit: { pt: "Enviar ao placar", en: "Submit to leaderboard" },
    viewTop: { pt: "Ver Top 10", en: "View Top 10" },
    namePrompt: { pt: "Seu nome no placar:", en: "Your leaderboard name:" },
    namePlaceholder: { pt: "Seu nome", en: "Your name" },
    send: { pt: "Enviar", en: "Send" },
    cancel: { pt: "Cancelar", en: "Cancel" },
    inputHint: {
      pt: "Enter  enviar   •   Esc  cancelar",
      en: "Enter  send   •   Esc  cancel",
    },
    sending: { pt: "Enviando...", en: "Sending..." },
    sent: (rank: number): Localized => ({
      pt: `Enviado! Você está em ${rank}º lugar.`,
      en: `Sent! You are #${rank}.`,
    }),
    invalidName: {
      pt: "Nome: 1 a 16 letras, números, espaço, . - _",
      en: "Name: 1 to 16 letters, numbers, space, . - _",
    },
    offline: {
      pt: "Placar indisponível agora. Tente mais tarde.",
      en: "Leaderboard unavailable right now. Try again later.",
    },
    rejected: {
      pt: "O placar recusou este tempo.",
      en: "The leaderboard rejected this time.",
    },
    title: { pt: "Placar online — Top 10", en: "Online leaderboard — Top 10" },
    loading: { pt: "Carregando...", en: "Loading..." },
    empty: {
      pt: "Ainda não há tempos. Seja o primeiro!",
      en: "No times yet. Be the first!",
    },
    bosses: (defeated: number, total: number): string => `${defeated}/${total}`,
  },

  // Painel "Opções" (ui/OptionsPanel.ts), na tela inicial e na pausa.
  options: {
    menu: { pt: "Opções", en: "Options" },
    title: { pt: "Opções", en: "Options" },
    textNormal: { pt: "Texto: normal", en: "Text: normal" },
    textLarge: { pt: "Texto: grande", en: "Text: large" },
    colorblindOff: { pt: "Modo daltônico: desligado", en: "Colorblind mode: off" },
    colorblindOn: { pt: "Modo daltônico: ligado", en: "Colorblind mode: on" },
  },

  // Botões da tela de toque (ui/touchControls.ts).
  touch: {
    attack: { pt: "Atacar", en: "Attack" },
    roll: { pt: "Rolar", en: "Roll" },
    potion: { pt: "Poção", en: "Potion" },
    interact: { pt: "Usar", en: "Use" },
    inventory: { pt: "Bolsa", en: "Bag" },
    pause: { pt: "Menu", en: "Menu" },
    sprint: { pt: "Correr", en: "Run" },
    // Dicas que, no teclado, falam de teclas.
    tapToContinue: { pt: "Toque para continuar", en: "Tap to continue" },
    tapToSkip: { pt: "Toque para pular", en: "Tap to skip" },
    confirmNewGame: {
      pt: "Apagar o progresso? Toque de novo",
      en: "Erase progress? Tap again",
    },
    confirmNewGamePlus: {
      pt: "Manter nível e itens? Toque de novo",
      en: "Keep level and items? Tap again",
    },
    equipmentHint: {
      pt: "Toque: ver o item   •   Toque de novo: equipar / tirar   •   Arraste: mover",
      en: "Tap: view item   •   Tap again: equip / remove   •   Drag: move",
    },
    tapEquip: { pt: "Toque de novo: equipar", en: "Tap again: equip" },
    tapRemove: { pt: "Toque de novo: tirar", en: "Tap again: remove" },
    useFlask: { pt: "Botão Poção: beber durante o jogo", en: "Potion button: drink during play" },
  },

  // Modo Arena (systems/arena.ts): os 7 chefes em sequência.
  arena: {
    menu: { pt: "Arena", en: "Arena" },
    // Nome grande ao entrar em cada luta.
    banner: (round: number, total: number, boss: string): Localized => ({
      pt: `ARENA  ${round}/${total}\n${boss}`,
      en: `ARENA  ${round}/${total}\n${boss}`,
    }),
    quest: (round: number, total: number, boss: string): Localized => ({
      pt: `ARENA: CHEFE ${round} DE ${total}\nDerrote ${boss}.`,
      en: `ARENA: BOSS ${round} OF ${total}\nDefeat ${boss}.`,
    }),
    status: { pt: "MODO ARENA", en: "ARENA MODE" },
    bossDefeated: {
      pt: "CHEFE DERROTADO! VIDA RECUPERADA EM PARTE...",
      en: "BOSS DEFEATED! SOME HEALTH RESTORED...",
    },
    victoryTitle: { pt: "ARENA VENCIDA!", en: "ARENA CLEARED!" },
    defeatTitle: { pt: "DERROTA NA ARENA", en: "DEFEATED IN THE ARENA" },
    defeatedCount: (defeated: number, total: number): Localized => ({
      pt: `Chefes derrotados: ${defeated}/${total}`,
      en: `Bosses defeated: ${defeated}/${total}`,
    }),
    retry: { pt: "Tentar de novo", en: "Try again" },
    time: (time: string): Localized => ({
      pt: `Tempo: ${time}`,
      en: `Time: ${time}`,
    }),
    best: (defeated: number, total: number, time: string): Localized => ({
      pt: `Recorde: ${defeated}/${total} chefes em ${time}`,
      en: `Best: ${defeated}/${total} bosses in ${time}`,
    }),
    newRecord: { pt: "NOVO RECORDE!", en: "NEW RECORD!" },
  },

  // Conquistas (systems/achievements.ts): aviso, lista e cada conquista.
  achievements: {
    menu: { pt: "Conquistas", en: "Achievements" },
    title: (unlocked: number, total: number): Localized => ({
      pt: `Conquistas  ${unlocked}/${total}`,
      en: `Achievements  ${unlocked}/${total}`,
    }),
    toast: { pt: "CONQUISTA DESBLOQUEADA", en: "ACHIEVEMENT UNLOCKED" },
    progress: (current: number, goal: number): string => `(${current}/${goal})`,
    list: {
      firstDuel: {
        name: { pt: "Primeiro Duelo", en: "First Duel" },
        description: { pt: "Derrotar Kael", en: "Defeat Kael" },
      },
      torchbearer: {
        name: { pt: "Portador da Luz", en: "Torchbearer" },
        description: {
          pt: "Acender todas as tochas do Cemitério de Dragões",
          en: "Light every torch in the Dragon Graveyard",
        },
      },
      mirror: {
        name: { pt: "Espelho", en: "Mirror" },
        description: {
          pt: `Rebater ${ACHIEVEMENT_GOALS.deflects} projéteis com a espada`,
          en: `Deflect ${ACHIEVEMENT_GOALS.deflects} projectiles with your sword`,
        },
      },
      chainReaction: {
        name: { pt: "Reação em Cadeia", en: "Chain Reaction" },
        description: {
          pt: "A explosão de uma Brasa Viva derrota outro inimigo",
          en: "A Living Ember's blast defeats another enemy",
        },
      },
      ironFists: {
        name: { pt: "Punhos de Ferro", en: "Iron Fists" },
        description: {
          pt: "Derrotar um chefe sem arma (no soco)",
          en: "Defeat a boss with no weapon (bare fists)",
        },
      },
      untouchable: {
        name: { pt: "Intocável", en: "Untouchable" },
        description: {
          pt: "Derrotar um chefe sem levar dano na luta",
          en: "Defeat a boss without taking damage",
        },
      },
      noPotions: {
        name: { pt: "Sem Remédio", en: "No Remedy" },
        description: {
          pt: "Derrotar Ignis sem beber poção na luta",
          en: "Defeat Ignis without drinking a potion",
        },
      },
      veteran: {
        name: { pt: "Veterano", en: "Veteran" },
        description: {
          pt: `Chegar ao nível ${LEVEL_STATS.totalXp.length}`,
          en: `Reach level ${LEVEL_STATS.totalXp.length}`,
        },
      },
      fullArsenal: {
        name: { pt: "Arsenal Completo", en: "Full Arsenal" },
        description: {
          pt: `Ter todos os ${ITEM_IDS.length} itens`,
          en: `Own all ${ITEM_IDS.length} items`,
        },
      },
      legend: {
        name: { pt: "Lenda de Astra", en: "Legend of Astra" },
        description: { pt: "Terminar o jogo", en: "Finish the game" },
      },
      beyondLegend: {
        name: { pt: "Além da Lenda", en: "Beyond Legend" },
        description: { pt: "Terminar o Novo Jogo+", en: "Finish New Game+" },
      },
      arenaChampion: {
        name: { pt: "Campeão da Arena", en: "Arena Champion" },
        description: {
          pt: "Vencer os 7 chefes da Arena",
          en: "Defeat all 7 bosses in the Arena",
        },
      },
      arenaNoPotions: {
        name: { pt: "Sangue Frio", en: "Cold Blood" },
        description: {
          pt: "Vencer a Arena sem beber poção",
          en: "Clear the Arena without drinking a potion",
        },
      },
    } satisfies Record<AchievementId, { name: Localized; description: Localized }>,
  },

  // Tela inicial.
  title: {
    continue: { pt: "Continuar", en: "Continue" },
    newGame: { pt: "Novo jogo", en: "New game" },
    confirmNewGame: {
      pt: "Apagar o progresso e começar?  (Enter)",
      en: "Erase progress and start?  (Enter)",
    },
    // Só aparece com o jogo zerado. `next` = a volta que vai começar.
    newGamePlus: (next: number): Localized => ({
      pt: next > 1 ? `Novo Jogo+ ${next}` : "Novo Jogo+",
      en: next > 1 ? `New Game+ ${next}` : "New Game+",
    }),
    confirmNewGamePlus: {
      pt: "Manter nível e itens, inimigos mais fortes?  (Enter)",
      en: "Keep level and items, stronger enemies?  (Enter)",
    },
    language: { pt: "Idioma: Português", en: "Language: English" },
    back: { pt: "Voltar", en: "Back" },
    hint: {
      pt: "↑ ↓  escolher   •   Enter  confirmar",
      en: "↑ ↓  select   •   Enter  confirm",
    },
    panelHint: {
      pt: "↑ ↓  escolher   •   Enter  confirmar   •   Esc  voltar",
      en: "↑ ↓  select   •   Enter  confirm   •   Esc  back",
    },
    soundOn: { pt: "M  som ligado", en: "M  sound on" },
    soundOff: { pt: "M  som desligado", en: "M  sound off" },
    // Dicas de teclas do rodapé da tela inicial (a tecla vem numa caixinha).
    keyMove: { pt: "Escolher", en: "Select" },
    keyConfirm: { pt: "Confirmar", en: "Confirm" },
    keyBack: { pt: "Voltar", en: "Back" },
    keyLanguage: { pt: "Idioma", en: "Language" },
    keySoundOn: { pt: "Som ligado", en: "Sound on" },
    keySoundOff: { pt: "Som desligado", en: "Sound off" },
  },

  // Menu de pausa (Esc durante o jogo).
  pause: {
    title: { pt: "PAUSADO", en: "PAUSED" },
    resume: { pt: "Continuar", en: "Resume" },
    soundOn: { pt: "Som: ligado", en: "Sound: on" },
    soundOff: { pt: "Som: desligado", en: "Sound: off" },
    toTitle: { pt: "Tela inicial", en: "Title screen" },
    hint: {
      pt: "↑ ↓  escolher   •   Enter  confirmar   •   Esc  continuar",
      en: "↑ ↓  select   •   Enter  confirm   •   Esc  resume",
    },
  },

  sound: {
    on: { pt: "SOM LIGADO (M)", en: "SOUND ON (M)" },
    off: { pt: "SOM DESLIGADO (M)", en: "SOUND OFF (M)" },
  },

  save: {
    checkpointSaved: {
      pt: "PEDRA ASTRAL ATIVADA • CHECKPOINT SALVO",
      en: "ASTRAL STONE ACTIVATED • CHECKPOINT SAVED",
    },
    progressLoaded: {
      pt: "PROGRESSO CARREGADO",
      en: "PROGRESS LOADED",
    },
    progressSaved: {
      pt: "PROGRESSO SALVO",
      en: "PROGRESS SAVED",
    },
  },

  endScreen: {
    // Botões da tela de derrota/vitória no celular (no teclado valem R, N, Enter e Esc).
    buttons: {
      checkpoint: { pt: "Voltar ao último checkpoint", en: "Return to last checkpoint" },
      newGame: { pt: "Começar um novo jogo", en: "Start a new game" },
      newGameConfirm: { pt: "Toque de novo: apaga o progresso!", en: "Tap again: this erases your progress!" },
      title: { pt: "Tela inicial", en: "Title screen" },
      keepExploring: { pt: "Continuar explorando", en: "Keep exploring" },
    },
    victory: {
      pt: "VITÓRIA!\n\nIgnis foi derrotado e o Fragmento Central voltou a brilhar.\n\nEnter  •  Continuar explorando\nEsc  •  Tela inicial",
      en: "VICTORY!\n\nIgnis has been defeated and the Central Fragment shines again.\n\nEnter  •  Keep exploring\nEsc  •  Title screen",
    },
    defeat: {
      pt: "VOCÊ FOI DERROTADO\n\nR  •  Voltar ao último checkpoint\nN  •  Começar um novo jogo\nEsc  •  Tela inicial",
      en: "YOU WERE DEFEATED\n\nR  •  Return to the last checkpoint\nN  •  Start a new game\nEsc  •  Title screen",
    },
  },
  /** Vila abandonada dos Picos: casas, diários e baús. */
  peaksStory: {
    enter: { pt: "E  •  Entrar", en: "E  •  Enter" },
    leave: { pt: "E  •  Sair", en: "E  •  Leave" },
    read: { pt: "E  •  Ler", en: "E  •  Read" },
    open: { pt: "E  •  Abrir", en: "E  •  Open" },
    brew: { pt: "E  •  Panela de cura", en: "E  •  Healing pot" },
    locked: { pt: "E  •  Porta trancada", en: "E  •  Locked door" },
    lockedDoor: { pt: "A PORTA ESTÁ TRANCADA E COBERTA DE GELO.", en: "THE DOOR IS LOCKED AND COVERED IN ICE." },
    climb: { pt: "E  •  Subir a escada", en: "E  •  Climb the stairs" },
    stairsHelp: {
      pt: "A ESCADA SOBE EM ESPIRAL. ANDE PARA CIMA PARA SUBIR E PARA BAIXO PARA DESCER.",
      en: "THE STAIRS SPIRAL UP. WALK UP TO CLIMB AND DOWN TO DESCEND.",
    },
    hatch: { pt: "E  •  Abrir a portinha", en: "E  •  Open the hatch" },
    skip: { pt: "E  •  Pular", en: "E  •  Skip" },
    towerTitle: { pt: "A TORRE DE GELO", en: "THE ICE TOWER" },
    towerSub: { pt: "ONDE O VENTO NUNCA PARA", en: "WHERE THE WIND NEVER STOPS" },
    hatchDown: { pt: "E  •  Sair da torre", en: "E  •  Leave the tower" },
    windy: {
      pt: "O VENTO UIVA AQUI EM CIMA. AS CASAS LÁ EMBAIXO PARECEM BRINQUEDOS.",
      en: "THE WIND HOWLS UP HERE. THE HOUSES BELOW LOOK LIKE TOYS.",
    },
    descend: { pt: "E  •  Descer", en: "E  •  Climb down" },
    towerView: {
      pt: "DO ALTO DA TORRE: UMA LUZ AZUL PULSA NO PICO, AO NORTE.",
      en: "FROM THE TOWER TOP: A BLUE LIGHT PULSES ON THE PEAK TO THE NORTH.",
    },
    houses: {
      smith: { pt: "CASA DO FERREIRO", en: "SMITH'S HOUSE" },
      tavern: { pt: "TAVERNA EM RUÍNAS", en: "RUINED TAVERN" },
      healer: { pt: "CASA DA CURANDEIRA", en: "HEALER'S HOUSE" },
      store: { pt: "ARMAZÉM", en: "STOREHOUSE" },
      captain: { pt: "POSTO DO CAPITÃO", en: "CAPTAIN'S POST" },
      hunter: { pt: "CABANA DOS CAÇADORES", en: "HUNTERS' LODGE" },
      guardian: { pt: "CASA DO GUARDIÃO DOS CRISTAIS", en: "CRYSTAL WARDEN'S HOUSE" },
      secret: { pt: "CABANA ESQUECIDA", en: "FORGOTTEN CABIN" },
    },
    noteName: { pt: "Escrito deixado para trás", en: "Writing left behind" },
    notes: {
      smithDiary: {
        pt: [
          "Diário do ferreiro: 'O Colosso nunca foi um monstro. Era o guardião da montanha, e o cristal em seu peito mantinha a neve mansa.'",
          "'Depois da noite em que a luz azul subiu do pico, a neve ficou espessa como lã molhada. Pedi que meu filho forjasse escudos para a guarda. Agora esses escudos marcham a mando dele.'",
        ],
        en: [
          "Smith's diary: 'The Colossus was never a monster. He was the mountain's guardian, and the crystal in his chest kept the snow gentle.'",
          "'After the night the blue light rose from the peak, the snow grew thick as wet wool. I had my son forge shields for the guard. Now those shields march at his command.'",
        ],
      },
      tavernNote: {
        pt: [
          "Um bilhete preso no balcão: 'Taverna fechada. Todos foram para o abrigo do capitão ou desceram a montanha. Quem ficar, não saia à noite: os escudos ouvem passos na neve.'",
        ],
        en: [
          "A note pinned to the counter: 'Tavern closed. Everyone went to the captain's shelter or left the mountain. Whoever stays, do not go out at night: the shields hear footsteps in the snow.'",
        ],
      },
      healerDiary: {
        pt: [
          "Diário da curandeira: 'Os cristais da encosta zumbem quando o Colosso respira. Eles reagem ao Fragmento Astral, como se tivessem medo ou fome dele.'",
          "'Deixei a panela de cura acesa para quem voltar. Se você leu isto, beba e continue. Alguém precisa chegar ao topo.'",
        ],
        en: [
          "Healer's diary: 'The crystals on the slope hum when the Colossus breathes. They react to the Astral Fragment, as if afraid or hungry for it.'",
          "'I left the healing pot burning for whoever returns. If you read this, drink and keep going. Someone has to reach the summit.'",
        ],
      },
      storeLedger: {
        pt: [
          "Livro-caixa do armazém: 'Lenha, sal, lã, cristais polidos. Nada saiu da vila desde que a neve fechou a estrada.'",
          "Na última página, riscado às pressas: 'A luz azul está mais forte. Deixem tudo e subam para o Posto.'",
        ],
        en: [
          "Storehouse ledger: 'Firewood, salt, wool, polished crystals. Nothing has left the village since the snow closed the road.'",
          "On the last page, scrawled in haste: 'The blue light is stronger. Leave everything and go up to the Post.'",
        ],
      },
      captainOrders: {
        pt: [
          "Ordens do capitão: 'Os escudeiros não obedecem mais a nós. Obedecem ao Colosso, ou ao que o Fragmento fez dele.'",
          "'Quem enfrentá-lo precisa de uma coisa: quebrar a armadura de gelo e libertar o espírito por trás. O cristal responde à luz de Astra.'",
        ],
        en: [
          "Captain's orders: 'The shield-bearers no longer obey us. They obey the Colossus, or whatever the Fragment made of him.'",
          "'Whoever faces him needs one thing: break the ice armor and free the spirit behind it. The crystal answers to Astra's light.'",
        ],
      },
      hunterNote: {
        pt: [
          "Anotação de caça: 'Os lobos desceram do pico assustados. Estão rondando a trilha leste e o rio. O gelo do rio aguenta, mas faz escorregar.'",
          "'Dizem que existe uma cabana esquecida no canto sudeste, escondida entre pinheiros, sem trilha. Nunca achei o caminho.'",
        ],
        en: [
          "Hunting note: 'The wolves came down from the peak frightened. They prowl the east trail and the river. The river ice holds, but it makes you slide.'",
          "'They say there is a forgotten cabin in the southeast corner, hidden among pines, with no trail. I never found the way.'",
        ],
      },
      guardianNote: {
        pt: [
          "No altar, cristais brilham quando você se aproxima. Uma inscrição: 'Os Cristais da Montanha guardam a memória de Astra. Cada Fragmento que um guardião carrega dá poder a ele, e tira da terra.'",
        ],
        en: [
          "On the altar, crystals glow as you approach. An inscription: 'The Mountain Crystals keep Astra's memory. Every Fragment a guardian bears gives him power, and takes it from the land.'",
        ],
      },
      guardianBook: {
        pt: [
          "Um livro aberto: 'Quando o Colosso cair, o Fragmento será seu, e a neve cederá. Os cristais da encosta vão se acalmar, mas não por muito tempo: outros guardiões ainda carregam os seus.'",
        ],
        en: [
          "An open book: 'When the Colossus falls, the Fragment will be yours, and the snow will ease. The crystals on the slope will calm, but not for long: other guardians still carry theirs.'",
        ],
      },
      secretNote: {
        pt: [
          "Carta sobre a mesa: 'Quem achou esta cabana não seguiu trilha alguma: seguiu a curiosidade. Guardei no baú o que um pesquisador precisa quando o inverno vira inimigo.'",
          "'Use bem. E não conte a ninguém onde fica.'",
        ],
        en: [
          "A letter on the table: 'Whoever found this cabin followed no trail: they followed curiosity. In the chest I kept what a researcher needs when winter turns enemy.'",
          "'Use it well. And tell no one where it is.'",
        ],
      },
    },
    chestEmpty: { pt: "O baú já está vazio.", en: "The chest is already empty." },
    chestPotion: { pt: "VOCÊ ACHOU UMA POÇÃO!", en: "YOU FOUND A POTION!" },
    chestXp: (amount: number, language: Language) =>
      language === "pt" ? `VOCÊ ACHOU TESOURO! +${amount} XP` : `YOU FOUND TREASURE! +${amount} XP`,
    potionsFull: { pt: "SUAS POÇÕES JÁ ESTÃO CHEIAS.", en: "YOUR POTIONS ARE ALREADY FULL." },
    refilled: { pt: "A PANELA ENCHEU SUAS POÇÕES!", en: "THE POT REFILLED YOUR POTIONS!" },
  },

};

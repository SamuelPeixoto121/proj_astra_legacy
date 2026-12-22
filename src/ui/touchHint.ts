// Dicas de teclas no celular: troca "E  •  Conversar" por "Usar  •  Conversar"
// (o nome do botão da tela). No teclado, o texto não muda.

import { TEXTS } from "../i18n/texts";
import { progress } from "../systems/progress";
import { isTouchMode } from "./touchControls";

const KEY_PREFIX = /^E(?=\s+•)/;

export function touchHint(text: string): string {
  return isTouchMode()
    ? text.replace(KEY_PREFIX, TEXTS.touch.interact[progress.language])
    : text;
}

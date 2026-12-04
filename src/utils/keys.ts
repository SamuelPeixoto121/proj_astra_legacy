// Teclado: qual tecla conta como "jogar com o teclado".
// Usado pelos controles de toque (ui/touchControls.ts): uma tecla de jogo
// esconde os botões da tela; atalhos do navegador não.

/** Só o que importa de um evento de tecla (o KeyboardEvent tem tudo isso). */
export interface KeyInfo {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

/**
 * true se a tecla veio junto com Ctrl/Alt/Cmd (atalho do navegador, ex.:
 * o M de Ctrl+Shift+M). Serve para teclas do jogo como M (som) e L
 * (idioma) não dispararem nesses atalhos. Funciona com o KeyboardEvent e
 * com a tecla da Phaser (Phaser.Input.Keyboard.Key tem os mesmos campos).
 */
export function isShortcut(key: Omit<KeyInfo, "key">): boolean {
  return key.ctrlKey || key.altKey || key.metaKey;
}

/** Teclas sozinhas que nunca são de jogo. */
const NON_GAME_KEYS = ["Control", "Alt", "Meta", "OS", "ContextMenu"];

/**
 * true se a tecla é de jogo. Não contam: F1–F12 (ex.: F12 abre as
 * ferramentas do navegador) e combinações com Ctrl/Alt/Cmd (ex.:
 * Ctrl+Shift+M liga o modo celular do Chrome). Shift sozinho conta: é o
 * rolamento.
 */
export function isGameKey(event: KeyInfo): boolean {
  return (
    !isShortcut(event) &&
    !/^F\d{1,2}$/.test(event.key) &&
    !NON_GAME_KEYS.includes(event.key)
  );
}

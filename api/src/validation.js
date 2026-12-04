// Validação do que chega do jogo. A API não confia no front-end: qualquer
// valor fora do esperado é recusado antes de chegar ao banco.

export const LIMITS = {
  /** Tamanho máximo do nome no placar. */
  nameMax: 16,
  /** Chefes da Arena (o jogo tem 7). */
  defeatedMax: 7,
  /** Tempo máximo aceito: 3 horas (mais que isso é erro ou trapaça). */
  timeMsMax: 3 * 60 * 60 * 1000,
  /** Quantos tempos o /scores/top devolve por padrão, e no máximo. */
  topDefault: 10,
  topMax: 50,
};

/** Letras (com acento), números, espaço, ponto, hífen e sublinhado. */
const NAME_PATTERN = /^[\p{L}\p{N} ._-]+$/u;

/**
 * Confere um tempo enviado ao placar.
 * Devolve { ok: true, value } com os dados limpos (nome sem espaços nas
 * pontas) ou { ok: false, errors } com a lista do que está errado.
 */
export function validateScore(body) {
  const errors = [];

  if (typeof body !== "object" || body === null) {
    return { ok: false, errors: ["O corpo da requisição precisa ser um objeto JSON."] };
  }

  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  const { timeMs, defeated } = body;

  if (name.length === 0) {
    errors.push("name: obrigatório.");
  } else if (name.length > LIMITS.nameMax) {
    errors.push(`name: no máximo ${LIMITS.nameMax} caracteres.`);
  } else if (!NAME_PATTERN.test(name)) {
    errors.push("name: use só letras, números, espaço, ponto, hífen ou sublinhado.");
  }

  if (!Number.isInteger(timeMs) || timeMs <= 0 || timeMs > LIMITS.timeMsMax) {
    errors.push(`timeMs: número inteiro maior que 0 e até ${LIMITS.timeMsMax}.`);
  }

  if (!Number.isInteger(defeated) || defeated < 0 || defeated > LIMITS.defeatedMax) {
    errors.push(`defeated: número inteiro de 0 a ${LIMITS.defeatedMax}.`);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: { name, timeMs, defeated } };
}

/**
 * O ?limit= do /scores/top: número inteiro de 1 a topMax. Ausente ou
 * inválido → topDefault; acima do máximo → topMax.
 */
export function parseLimit(raw) {
  const limit = Number(raw);

  if (raw === undefined || raw === "" || !Number.isInteger(limit) || limit < 1) {
    return LIMITS.topDefault;
  }

  return Math.min(limit, LIMITS.topMax);
}

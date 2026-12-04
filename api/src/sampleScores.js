// Tempos de exemplo para o placar em memória (STORAGE=memory).
// Como esse placar zera quando a API reinicia, ela já começa com estes
// tempos: o Top 10 do jogo nunca aparece vazio. Nomes genéricos, tempos
// plausíveis (fáceis de superar). Não são usados com o MySQL.

export const SAMPLE_SCORES = [
  { name: "Viajante", timeMs: 492_400, defeated: 7 },
  { name: "Guardiã", timeMs: 450_000, defeated: 6 },
  { name: "Aprendiz", timeMs: 305_500, defeated: 4 },
];

/** Grava os tempos de exemplo no repositório (o de memória). */
export async function seedSampleScores(scores) {
  for (const sample of SAMPLE_SCORES) {
    await scores.create(sample);
  }
}

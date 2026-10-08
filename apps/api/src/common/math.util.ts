/** Uma casa decimal — a escala de exibição de Reliability (BR-03). */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

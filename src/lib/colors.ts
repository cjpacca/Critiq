export const SCORE_COLORS: readonly [number, number, number][] = [
  [75, 85, 99],    // 0: Gris Oscuro
  [156, 163, 175], // 1: Gris
  [200, 130, 150], // 2: Rosa apagado
  [255, 255, 255], // 3: Blanco
  [249, 115, 22],  // 4: Naranja
  [239, 68, 68],   // 5: Rojo
  [168, 85, 247],  // 6: Morado
  [234, 179, 8],   // 7: Amarillo Mostaza
  [59, 130, 246],  // 8: Azul
  [0, 229, 255],   // 9: Aqua Brillante
  [34, 197, 94]    // 10: Verde
];

/**
 * Obtiene el color correspondiente a una puntuación mediante interpolación suave RGB.
 * @param score Puntuación actual
 * @param max Puntuación máxima posible (por defecto 10)
 * @param alpha Transparencia opcional (0 a 1)
 */
export function getColorForScore(score: number | undefined | null, max = 10, alpha?: number): string {
  if (score === undefined || score === null || isNaN(score)) {
    return alpha !== undefined ? `rgba(255, 255, 255, ${alpha})` : 'rgba(255, 255, 255, 0.03)';
  }

  // Normalizar a escala 0 - 10
  const normalized = max === 10 ? score : (score / max) * 10;
  
  if (normalized >= 10) {
    const [r, g, b] = SCORE_COLORS[10];
    return alpha !== undefined ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  }
  if (normalized <= 0) {
    const [r, g, b] = SCORE_COLORS[0];
    return alpha !== undefined ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  }

  const lower = Math.floor(normalized);
  const upper = Math.ceil(normalized);
  
  if (lower === upper) {
    const [r, g, b] = SCORE_COLORS[lower];
    return alpha !== undefined ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  }

  const weight = normalized - lower;
  const c1 = SCORE_COLORS[lower];
  const c2 = SCORE_COLORS[upper];
  const r = Math.round(c1[0] * (1 - weight) + c2[0] * weight);
  const g = Math.round(c1[1] * (1 - weight) + c2[1] * weight);
  const b = Math.round(c1[2] * (1 - weight) + c2[2] * weight);

  return alpha !== undefined ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
}

/**
 * Devuelve el color hex directo de los peldaños 0 a 10.
 */
export function getScoreColorHex(scoreLevel: number): string {
  const idx = Math.max(0, Math.min(10, Math.round(scoreLevel)));
  const [r, g, b] = SCORE_COLORS[idx];
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

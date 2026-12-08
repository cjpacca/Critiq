export const MAX_PRECISION_DIFF = 5;

export interface CategoryScoreEntry {
  id: string;
  label: string;
  score: number;
  max: number;
}

export interface ArenaWorkDTO {
  uid: string; // `${mediaType}::${externalId}`
  mediaType: string;
  externalId: string;
  title: string;
  subtitle?: string | null;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  score: number;
  maxScore: number;
  normalizedScore: number; // 0-1000
  releaseYear: number | null;
  ratedAt: string;
  categoryScores: CategoryScoreEntry[];
}

export interface WorkEloDTO {
  uid: string;
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  elo: number;
  wins: number;
  losses: number;
  matches: number;
}

export interface DuelHistoryDTO {
  id: string;
  winnerUid: string;
  winnerTitle: string;
  loserUid: string;
  loserTitle: string;
  scoreDiff: number;
  eloDelta: number;
  mode: string;
  createdAt: string;
}

export interface TournamentRecordDTO {
  id: string;
  name: string;
  size: number;
  filterLabel: string;
  seedingMode: string;
  championMediaType: string;
  championExternalId: string;
  championTitle: string;
  championPosterUrl: string | null;
  championMediaLabel: string;
  championColorHex: string;
  championRateUrl: string;
  runnerUpTitle: string | null;
  completedAt: string;
}

export interface BracketMatch {
  id: string;
  wing: "left" | "right" | "center";
  roundIdx: number; // 0 = ronda exterior (más lejos del centro), sube hacia el centro
  matchIdx: number;
  slotA: string | null; // uid
  slotB: string | null; // uid
  winnerUid: string | null;
}

export interface SymmetricBracketState {
  id: string;
  name: string;
  size: 8 | 16 | 32 | 64;
  filterLabel: string;
  seedingMode: "score" | "random";
  /** leftRounds[0] = exterior (size/4 partidos), leftRounds[last] = semifinal izquierda (1 partido) */
  leftRounds: BracketMatch[][];
  /** rightRounds[0] = exterior (size/4 partidos), rightRounds[last] = semifinal derecha (1 partido) */
  rightRounds: BracketMatch[][];
  /** Gran Final en el centro exacto */
  finalMatch: BracketMatch;
  championUid: string | null;
  runnerUpUid: string | null;
}

export function computeEloUpdate(
  winnerElo: number,
  loserElo: number,
  kFactor = 32
): { nextWinnerElo: number; nextLoserElo: number; delta: number } {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
  const delta = Math.max(1, Math.round(kFactor * (1 - expectedWinner) * 10) / 10);
  return {
    nextWinnerElo: Math.round((winnerElo + delta) * 10) / 10,
    nextLoserElo: Math.round((loserElo - delta) * 10) / 10,
    delta,
  };
}

/**
 * Encuentra todos los pares elegibles para Duelo 1v1 de Precisión (diferencia <= maxDiff, por defecto 5 pts).
 * - Si ambos son del mismo mediaType, compara score real (|scoreA - scoreB| <= 5).
 * - Si son de distinto mediaType, compara normalizedScore (|normA - normB| <= 5).
 */
export function findCloseDuelPairs(
  works: ArenaWorkDTO[],
  maxDiff = MAX_PRECISION_DIFF
): { a: ArenaWorkDTO; b: ArenaWorkDTO; diff: number }[] {
  const sorted = [...works].sort((x, y) => y.normalizedScore - x.normalizedScore);
  const pairs: { a: ArenaWorkDTO; b: ArenaWorkDTO; diff: number }[] = [];

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      // Optimización: como están ordenados por normalizedScore desc, si la diferencia normalizada > maxDiff + 15 podemos cortar
      if (a.normalizedScore - b.normalizedScore > maxDiff + 15) break;

      const sameMedia = a.mediaType === b.mediaType;
      const diff = sameMedia
        ? Math.abs(a.score - b.score)
        : Math.abs(a.normalizedScore - b.normalizedScore);

      if (diff <= maxDiff) {
        pairs.push({ a, b, diff });
        if (pairs.length >= 400) return pairs;
      }
    }
  }
  return pairs;
}

/**
 * Genera el orden clásico de seeding profesional (1 vs N) para tamaño 8, 16, 32 o 64.
 * La mitad izquierda tiene al Seed #1 y la mitad derecha al Seed #2,
 * de modo que #1 y #2 solo puedan encontrarse en la Gran Final del centro.
 */
function generateSeedOrder(size: number): number[] {
  let seeds = [1, 2];
  while (seeds.length < size) {
    const nextSize = seeds.length * 2;
    const expanded: number[] = [];
    for (const s of seeds) {
      expanded.push(s, nextSize + 1 - s);
    }
    seeds = expanded;
  }
  return seeds;
}

export function buildSymmetricBracket(
  participants: ArenaWorkDTO[],
  size: 8 | 16 | 32 | 64,
  name: string,
  filterLabel: string,
  seedingMode: "score" | "random"
): SymmetricBracketState {
  const pool = [...participants];
  if (seedingMode === "random") {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  } else {
    pool.sort((a, b) => b.normalizedScore - a.normalizedScore);
  }

  const topN = pool.slice(0, size);
  const seedOrder = generateSeedOrder(size);
  // Mapeo: seed 1 -> topN[0], seed 2 -> topN[1], etc.
  const ordered = seedOrder.map((seedNum) => topN[seedNum - 1] || null);

  const half = size / 2; // 4, 8, 16 o 32 por cada lado
  const leftPool = ordered.slice(0, half);
  const rightPool = ordered.slice(half, size);

  const wingRoundsCount = Math.log2(half); // 2 (Top 8), 3 (Top 16), 4 (Top 32), 5 (Top 64)

  const buildWing = (wing: "left" | "right", wingWorks: (ArenaWorkDTO | null)[]): BracketMatch[][] => {
    const rounds: BracketMatch[][] = [];
    // Ronda 0 (exterior)
    const r0: BracketMatch[] = [];
    for (let m = 0; m < half / 2; m++) {
      r0.push({
        id: `${wing}-r0-m${m}`,
        wing,
        roundIdx: 0,
        matchIdx: m,
        slotA: wingWorks[m * 2]?.uid || null,
        slotB: wingWorks[m * 2 + 1]?.uid || null,
        winnerUid: null,
      });
    }
    rounds.push(r0);

    // Rondas interiores hacia el centro
    for (let r = 1; r < wingRoundsCount; r++) {
      const matchCount = half / Math.pow(2, r + 1);
      const roundMatches: BracketMatch[] = [];
      for (let m = 0; m < matchCount; m++) {
        roundMatches.push({
          id: `${wing}-r${r}-m${m}`,
          wing,
          roundIdx: r,
          matchIdx: m,
          slotA: null,
          slotB: null,
          winnerUid: null,
        });
      }
      rounds.push(roundMatches);
    }
    return rounds;
  };

  return {
    id: `tourn-${Date.now()}`,
    name: name.trim() || `Torneo Top ${size}`,
    size,
    filterLabel,
    seedingMode,
    leftRounds: buildWing("left", leftPool),
    rightRounds: buildWing("right", rightPool),
    finalMatch: {
      id: "center-final",
      wing: "center",
      roundIdx: wingRoundsCount,
      matchIdx: 0,
      slotA: null,
      slotB: null,
      winnerUid: null,
    },
    championUid: null,
    runnerUpUid: null,
  };
}

/**
 * Propaga un ganador en el bracket simétrico hacia el centro, limpiando rondas posteriores si cambia un ganador previo.
 */
export function advanceSymmetricBracket(
  state: SymmetricBracketState,
  matchId: string,
  winnerUid: string
): SymmetricBracketState {
  const clone: SymmetricBracketState = {
    ...state,
    leftRounds: state.leftRounds.map((r) => r.map((m) => ({ ...m }))),
    rightRounds: state.rightRounds.map((r) => r.map((m) => ({ ...m }))),
    finalMatch: { ...state.finalMatch },
  };

  if (matchId === "center-final") {
    const fm = clone.finalMatch;
    if (winnerUid !== fm.slotA && winnerUid !== fm.slotB) return state;
    fm.winnerUid = winnerUid;
    clone.championUid = winnerUid;
    clone.runnerUpUid = winnerUid === fm.slotA ? fm.slotB : fm.slotA;
    return clone;
  }

  const updateWing = (rounds: BracketMatch[][], side: "left" | "right"): boolean => {
    for (let r = 0; r < rounds.length; r++) {
      for (let m = 0; m < rounds[r].length; m++) {
        const match = rounds[r][m];
        if (match.id !== matchId) continue;
        if (winnerUid !== match.slotA && winnerUid !== match.slotB) return false;

        match.winnerUid = winnerUid;

        // Propagar hacia el centro
        let curRound = r;
        let curMatch = m;
        let curWinner: string | null = winnerUid;

        while (curRound + 1 < rounds.length) {
          const nextRound = curRound + 1;
          const nextMatchIdx = Math.floor(curMatch / 2);
          const isSlotA = curMatch % 2 === 0;
          const nextMatch = rounds[nextRound][nextMatchIdx];
          const prevVal = isSlotA ? nextMatch.slotA : nextMatch.slotB;

          if (isSlotA) nextMatch.slotA = curWinner;
          else nextMatch.slotB = curWinner;

          if (prevVal !== curWinner && nextMatch.winnerUid && nextMatch.winnerUid === prevVal) {
            nextMatch.winnerUid = null;
            curWinner = null;
          } else {
            curWinner = nextMatch.winnerUid;
          }
          curRound = nextRound;
          curMatch = nextMatchIdx;
        }

        // Actualizar slot correspondiente en la Gran Final del centro
        const finalPrev = side === "left" ? clone.finalMatch.slotA : clone.finalMatch.slotB;
        if (side === "left") clone.finalMatch.slotA = curWinner;
        else clone.finalMatch.slotB = curWinner;

        if (finalPrev !== curWinner) {
          clone.finalMatch.winnerUid = null;
          clone.championUid = null;
          clone.runnerUpUid = null;
        }
        return true;
      }
    }
    return false;
  };

  if (!updateWing(clone.leftRounds, "left")) {
    updateWing(clone.rightRounds, "right");
  }
  return clone;
}

export function getWingRoundLabel(size: 8 | 16 | 32 | 64, roundIdx: number): string {
  const totalInRound = size / Math.pow(2, roundIdx);
  if (totalInRound === 64) return "Ronda de 64";
  if (totalInRound === 32) return "Ronda de 32";
  if (totalInRound === 16) return "Octavos";
  if (totalInRound === 8) return "Cuartos";
  if (totalInRound === 4) return "Semifinal";
  return `Ronda ${roundIdx + 1}`;
}

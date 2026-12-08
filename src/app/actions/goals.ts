"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLocalUserId } from "@/lib/serverHelpers";
import { getWrappedDataset } from "@/app/actions/wrapped";
import {
  BINGO_TEMPLATES,
  computeGoalPace,
  detectBingoLines,
  type BingoCellDTO,
  type CulturalBingoDTO,
  type CulturalGoalDTO,
  type GoalTargetType,
} from "@/lib/goals";

function parseCellsJson(raw: string, size: number): BingoCellDTO[] {
  const total = size * size;
  let parsed: BingoCellDTO[] = [];
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      parsed = arr.map((c) => ({
        prompt: String(c?.prompt || "Reto libre"),
        completed: Boolean(c?.completed),
        linkedTitle: c?.linkedTitle ?? null,
        linkedPoster: c?.linkedPoster ?? null,
        linkedRateUrl: c?.linkedRateUrl ?? null,
        completedAt: c?.completedAt ?? null,
      }));
    }
  } catch {}
  while (parsed.length < total) {
    parsed.push({ prompt: `Reto #${parsed.length + 1}`, completed: false });
  }
  return parsed.slice(0, total);
}

export async function getGoalsAndBingos(): Promise<{
  goals: CulturalGoalDTO[];
  bingos: CulturalBingoDTO[];
}> {
  const userId = await getLocalUserId();
  const [goalRows, bingoRows, dataset] = await Promise.all([
    prisma.culturalGoal.findMany({ where: { userId }, orderBy: [{ year: "desc" }, { createdAt: "desc" }] }),
    prisma.culturalBingo.findMany({ where: { userId }, orderBy: [{ year: "desc" }, { createdAt: "desc" }] }),
    getWrappedDataset(),
  ]);

  const goals: CulturalGoalDTO[] = goalRows.map((g) => {
    const inYear = dataset.allWorks.filter((w) => {
      if (w.year !== g.year) return false;
      if (g.mediaScope !== "all" && w.mediaType !== g.mediaScope) return false;
      return true;
    });

    let currentValue = 0;
    const targetType = (["count", "hours", "pages", "masterpieces"].includes(g.targetType)
      ? g.targetType
      : "count") as GoalTargetType;

    if (targetType === "hours") {
      currentValue = Number(inYear.reduce((s, w) => s + (w.playtimeHours || 0), 0).toFixed(1));
    } else if (targetType === "pages") {
      currentValue = Math.round(inYear.reduce((s, w) => s + (w.totalPages || 0), 0));
    } else if (targetType === "masterpieces") {
      currentValue = inYear.filter((w) => w.normalizedScore >= 850).length;
    } else {
      currentValue = inYear.length;
    }

    const safeTarget = Math.max(1, g.targetValue);
    const percentage = Math.min(100, Math.round((currentValue / safeTarget) * 100));
    const pace = computeGoalPace(currentValue, safeTarget, g.year, targetType);

    return {
      id: g.id,
      title: g.title,
      year: g.year,
      targetType,
      mediaScope: g.mediaScope,
      targetValue: safeTarget,
      colorHex: g.colorHex,
      icon: g.icon,
      currentValue,
      percentage,
      isCompleted: currentValue >= safeTarget,
      paceStatus: pace.paceStatus,
      paceMessage: pace.paceMessage,
    };
  });

  const bingos: CulturalBingoDTO[] = bingoRows.map((b) => {
    const size = (b.size === 4 || b.size === 5 ? b.size : 3) as 3 | 4 | 5;
    const cells = parseCellsJson(b.cellsJson, size);
    const bingoLines = detectBingoLines(cells, size);
    return {
      id: b.id,
      title: b.title,
      year: b.year,
      size,
      colorHex: b.colorHex,
      cells,
      completedCount: cells.filter((c) => c.completed).length,
      bingoLines,
    };
  });

  return { goals, bingos };
}

export async function createCulturalGoal(input: {
  title: string;
  year: number;
  targetType: GoalTargetType;
  mediaScope: string;
  targetValue: number;
  colorHex?: string;
  icon?: string;
}) {
  const title = input.title.trim();
  if (!title) throw new Error("Escribe un nombre para la meta.");
  const userId = await getLocalUserId();
  await prisma.culturalGoal.create({
    data: {
      userId,
      title,
      year: input.year || new Date().getFullYear(),
      targetType: input.targetType || "count",
      mediaScope: input.mediaScope || "all",
      targetValue: Math.max(1, Math.round(input.targetValue)),
      colorHex: input.colorHex || "#22c55e",
      icon: input.icon || "Trophy",
    },
  });
  revalidatePath("/goals");
  return { success: true };
}

export async function deleteCulturalGoal(id: string) {
  await prisma.culturalGoal.delete({ where: { id } });
  revalidatePath("/goals");
  return { success: true };
}

export async function createCulturalBingo(input: {
  title: string;
  year: number;
  size: 3 | 4 | 5;
  colorHex?: string;
  templateId?: string;
}) {
  const title = input.title.trim();
  if (!title) throw new Error("Escribe un nombre para el bingo.");
  const userId = await getLocalUserId();
  const size = input.size === 4 || input.size === 5 ? input.size : 3;
  const total = size * size;

  const tpl = BINGO_TEMPLATES.find((t) => t.id === input.templateId);
  const cells: BingoCellDTO[] = Array.from({ length: total }, (_, idx) => ({
    prompt: tpl?.prompts[idx] || `Reto cultural #${idx + 1}`,
    completed: false,
  }));

  const row = await prisma.culturalBingo.create({
    data: {
      userId,
      title,
      year: input.year || new Date().getFullYear(),
      size,
      colorHex: input.colorHex || tpl?.colorHex || "#a855f7",
      cellsJson: JSON.stringify(cells),
    },
  });

  revalidatePath("/goals");
  return { id: row.id };
}

export async function updateCulturalBingoCells(id: string, cells: BingoCellDTO[]) {
  await prisma.culturalBingo.update({
    where: { id },
    data: { cellsJson: JSON.stringify(cells) },
  });
  revalidatePath("/goals");
  return { success: true };
}

export async function deleteCulturalBingo(id: string) {
  await prisma.culturalBingo.delete({ where: { id } });
  revalidatePath("/goals");
  return { success: true };
}

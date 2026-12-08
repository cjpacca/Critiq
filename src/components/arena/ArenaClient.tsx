"use client";

import { useState } from "react";
import { Swords, Trophy, Scale } from "lucide-react";
import type {
  ArenaWorkDTO,
  DuelHistoryDTO,
  TournamentRecordDTO,
  WorkEloDTO,
} from "@/lib/arena";
import type { CollectionDTO } from "@/lib/curatorial";
import { DuelEloPanel } from "@/components/arena/DuelEloPanel";
import { MediaComparatorPanel } from "@/components/arena/MediaComparatorPanel";
import { SymmetricBracketPanel } from "@/components/arena/SymmetricBracketPanel";

type ArenaTab = "duel" | "bracket" | "compare";

interface Props {
  works: ArenaWorkDTO[];
  collections: CollectionDTO[];
  initialEloRatings: WorkEloDTO[];
  initialDuelHistory: DuelHistoryDTO[];
  initialTournaments: TournamentRecordDTO[];
  initialTab?: ArenaTab;
}

export function ArenaClient({
  works,
  collections,
  initialEloRatings,
  initialDuelHistory,
  initialTournaments,
  initialTab = "duel",
}: Props) {
  const [tab, setTab] = useState<ArenaTab>(initialTab);
  const [eloRatings, setEloRatings] = useState<WorkEloDTO[]>(initialEloRatings);
  const [duelHistory, setDuelHistory] = useState<DuelHistoryDTO[]>(initialDuelHistory);
  const [tournaments, setTournaments] = useState<TournamentRecordDTO[]>(initialTournaments);
  const [compareSeedUids, setCompareSeedUids] = useState<string[]>([]);

  const handleEloUpdated = (winner: WorkEloDTO, loser: WorkEloDTO, duel: DuelHistoryDTO) => {
    setEloRatings((prev) => {
      const map = new Map(prev.map((e) => [e.uid, e]));
      map.set(winner.uid, winner);
      map.set(loser.uid, loser);
      return Array.from(map.values()).sort((a, b) => b.elo - a.elo);
    });
    setDuelHistory((prev) => [duel, ...prev]);
  };

  const handleComparePair = (uids: string[]) => {
    setCompareSeedUids(uids);
    setTab("compare");
  };

  return (
    <div className="space-y-7 animate-in fade-in duration-500">
      {/* Cabecera */}
      <header className="rounded-3xl p-6 md:p-8 border border-rose-500/30 bg-gradient-to-br from-rose-950/40 via-slate-950/85 to-amber-950/30 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <Swords size={14} />
            Arena Critiq · Calibrador, Torneos & Comparador
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-rose-200 via-amber-100 to-purple-300 tracking-tight">
            Modo Torneo, Duelos & Comparador
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Desempata obras separadas por ≤ 5 puntos en duelos 1v1 Elo, corona campeones en brackets simétricos hacia el centro (hasta Top 64) y compara de 2 a 4 obras categoría por categoría.
          </p>
        </div>

        {/* Selector de 3 Modos */}
        <div className="flex flex-wrap gap-2 shrink-0">
          {(
            [
              { id: "duel", label: "1 vs 1 Elo", icon: Swords, accent: "#f43f5e" },
              { id: "bracket", label: "Torneos (Top 64)", icon: Trophy, accent: "#fbbf24" },
              { id: "compare", label: "Comparador (2–4)", icon: Scale, accent: "#a855f7" },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="px-4 py-2.5 rounded-xl font-bold text-xs border flex items-center gap-2 cursor-pointer transition-all"
                style={
                  active
                    ? {
                        backgroundColor: `${item.accent}2c`,
                        borderColor: item.accent,
                        color: "#ffffff",
                        boxShadow: `0 0 18px ${item.accent}35`,
                      }
                    : {
                        backgroundColor: "rgba(15,23,42,0.8)",
                        borderColor: "rgba(255,255,255,0.12)",
                        color: "#cbd5e1",
                      }
                }
              >
                <Icon size={15} style={{ color: item.accent }} />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {tab === "duel" && (
        <DuelEloPanel
          works={works}
          collections={collections}
          eloRatings={eloRatings}
          duelHistory={duelHistory}
          onEloUpdated={handleEloUpdated}
          onComparePair={handleComparePair}
        />
      )}

      {tab === "bracket" && (
        <SymmetricBracketPanel
          works={works}
          collections={collections}
          initialTournaments={tournaments}
          onTournamentSaved={(rec) => setTournaments((prev) => [rec, ...prev])}
          onTournamentDeleted={(id) =>
            setTournaments((prev) => prev.filter((t) => t.id !== id))
          }
          onComparePair={handleComparePair}
        />
      )}

      {tab === "compare" && (
        <MediaComparatorPanel
          key={compareSeedUids.join(",")}
          works={works}
          initialSelectedUids={compareSeedUids}
        />
      )}
    </div>
  );
}

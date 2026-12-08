export default function Loading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-36 rounded-3xl bg-gradient-to-r from-slate-900/90 via-indigo-950/40 to-slate-900/90 border border-white/10" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl bg-slate-900/75 border border-white/10"
          />
        ))}
      </div>
      <div className="h-72 rounded-3xl bg-slate-900/65 border border-white/10" />
    </div>
  );
}

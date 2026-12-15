import { JuplexLoader } from '@/components/brand/JuplexLoader';

export default function PublicLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mb-10 flex items-center justify-center">
        <JuplexLoader label="Preparing page..." size="md" />
      </div>
      <div className="animate-pulse space-y-6">
        <div className="h-10 max-w-xl rounded-xl bg-slate-200/80" />
        <div className="h-5 max-w-lg rounded-lg bg-slate-100" />
        <div className="grid gap-6 pt-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl border border-slate-100 bg-slate-100"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

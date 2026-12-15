import { JuplexLoader } from '@/components/brand/JuplexLoader';

export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-4">
        <JuplexLoader
          label="Syncing JUPLEX Admin Console..."
          size="sm"
          className="flex-row gap-3"
        />
      </div>
      <div className="animate-pulse space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-200/70" />
      </div>
    </div>
  );
}

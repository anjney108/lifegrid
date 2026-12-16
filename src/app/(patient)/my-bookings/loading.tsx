export default function MyBookingsLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl animate-pulse space-y-4 px-4 py-8 sm:px-6">
        <div className="h-12 w-48 rounded-xl bg-slate-200" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-48 rounded-2xl bg-white shadow-xs" />
        ))}
      </div>
    </div>
  );
}

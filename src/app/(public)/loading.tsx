export default function PublicLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-4 text-center">
        <div className="mx-auto h-6 w-56 rounded-full bg-slate-200" />
        <div className="h-10 rounded-xl bg-slate-200" />
        <div className="h-5 rounded-lg bg-slate-100 dark:bg-slate-800" />
      </div>
      <div className="h-44 rounded-2xl bg-slate-100 dark:bg-slate-800" />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
        ))}
      </div>
    </div>
  );
}

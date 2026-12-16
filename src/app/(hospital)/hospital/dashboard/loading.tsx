export default function HospitalDashboardLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl animate-pulse space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white shadow-xs" />
          ))}
        </div>
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="h-96 rounded-2xl bg-white shadow-xs" />
          <div className="h-96 rounded-2xl bg-white shadow-xs" />
        </div>
      </div>
    </div>
  );
}

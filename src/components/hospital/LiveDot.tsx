"use client";

export function LiveDot({ connected }: { connected: boolean }) {
  if (!connected) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 ring-1 ring-purple-200">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7C3AED] opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#7C3AED]" />
      </span>
      Live
    </span>
  );
}

"use client";

export function LiveDot({ connected }: { connected: boolean }) {
  if (!connected) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-[#16A34A] ring-1 ring-green-200">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#16A34A] opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#16A34A]" />
      </span>
      Live
    </span>
  );
}

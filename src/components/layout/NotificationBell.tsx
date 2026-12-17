"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { useLiveBeds } from "@/hooks/useLiveBeds";

interface NotificationItem {
  id: string;
  bookingId: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        unreadCount: number;
        notifications: NotificationItem[];
      };
      const unreadOnly = data.notifications.filter((n) => !n.isRead);
      setNotifications(unreadOnly);
      setUnreadCount(data.unreadCount);
      setLoaded(true);
    } catch {
      // Retry on next poll
    }
  }, []);

  useLiveBeds({
    channelName: `private-user-${userId}`,
    onBookingUpdate: () => {
      void loadNotifications();
    },
    onPoll: loadNotifications,
    pollIntervalMs: 10000,
  });

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next && !loaded) {
      await loadNotifications();
    }
  }

  async function markRead(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setUnreadCount((c) => Math.max(0, c - 1));
    const res = await fetch(`/api/notifications/${id}/read`, {
      method: "PATCH",
    });
    if (!res.ok) {
      void loadNotifications();
    }
  }

  async function markAllRead() {
    if (notifications.length === 0 || markingAll) return;
    setMarkingAll(true);
    setNotifications([]);
    setUnreadCount(0);
    try {
      const res = await fetch("/api/notifications", { method: "PATCH" });
      if (!res.ok) {
        void loadNotifications();
      }
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => void handleToggle()}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-900 shadow-xs transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E04F5F] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-slate-100">
              Unread ({unreadCount})
            </span>
            <div className="flex items-center gap-2.5">
              {notifications.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  disabled={markingAll}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#7C3AED] hover:text-[#6D28D9] disabled:opacity-50 dark:text-purple-400 dark:hover:text-purple-300"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200"
              >
                Close
              </button>
            </div>
          </div>

          <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B] dark:text-slate-400">
                All caught up! No unread notifications.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => void markRead(n.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void markRead(n.id);
                    }
                  }}
                  className="cursor-pointer rounded-xl bg-[#F5F3FF] p-2.5 text-xs ring-1 ring-purple-200 transition hover:bg-purple-100/70 dark:bg-purple-950/40 dark:ring-purple-800/60 dark:hover:bg-purple-950/70"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                      {n.title}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void markRead(n.id);
                      }}
                      title="Mark as read"
                      className="shrink-0 text-[#7C3AED] hover:text-[#6D28D9] dark:text-purple-400 dark:hover:text-purple-300"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 text-[#64748B] dark:text-slate-300">
                    {n.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

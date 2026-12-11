"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Button, EmptyState, ErrorState, PageHeader, Pagination, Spinner, Tabs, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, timeAgo } from "@/lib/format";
import { fadeUp, stagger } from "@/lib/motion";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

type Filter = "all" | "unread";

/** GEN-01: my in-app notifications, newest first, mark one or all as read. */
function NotificationsList() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const { data, setData, loading, error, reload } = useApi<Paginated<Notification> & { unread: number }>("/notifications", {
    page,
    unreadOnly: filter === "unread" ? "true" : undefined,
  });
  const [markingAll, setMarkingAll] = useState(false);

  const markRead = async (n: Notification) => {
    if (n.read || !data) return;
    setData({ ...data, unread: Math.max(0, data.unread - 1), items: data.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)) });
    try {
      await api.patch(`/notifications/${n.id}/read`);
    } catch (err) {
      toast(errorMessage(err), "error");
      void reload();
    }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      await api.patch("/notifications/read-all");
      await reload();
      toast("All notifications marked as read");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setMarkingAll(false);
    }
  };

  const changeFilter = (f: Filter) => {
    setFilter(f);
    setPage(1);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Tabs value={filter} onChange={changeFilter} options={[{ value: "all", label: "All" }, { value: "unread", label: "Unread" }]} />
        {!!data?.unread && (
          <Button variant="ghost" size="sm" icon={<CheckCheck size={16} strokeWidth={1.5} />} loading={markingAll} onClick={markAll}>
            Mark all as read
          </Button>
        )}
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState icon={<Bell size={24} strokeWidth={1.5} />} title={filter === "unread" ? "You are all caught up" : "No notifications yet"} message="Booking updates, flight changes and refunds will show up here" />
      ) : (
        <>
          <motion.ul variants={stagger} initial="hidden" animate="show" className="divide-y divide-line rounded-2xl border border-line bg-surface">
            <AnimatePresence initial={false}>
              {data.items.map((n) => (
                <motion.li key={n.id} variants={fadeUp} layout>
                  <button onClick={() => markRead(n)} className="flex w-full cursor-pointer gap-4 px-5 py-4 text-left transition-colors hover:bg-raised/60 sm:px-6">
                    <span className="mt-2 flex w-2 justify-center">
                      <motion.span animate={{ opacity: n.read ? 0 : 1, scale: n.read ? 0.5 : 1 }} className="size-2 rounded-full bg-brand-600" aria-hidden="true" />
                    </span>
                    <span className="flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <span className={n.read ? "text-[15px] text-ink-2" : "text-[15px] font-medium text-ink"}>{n.title}</span>
                        <time dateTime={n.createdAt} title={formatDateTime(n.createdAt)} className="text-xs text-muted">{timeAgo(n.createdAt)}</time>
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-ink-2">{n.message}</span>
                      {!n.read && <span className="sr-only">Unread. Click to mark as read</span>}
                    </span>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <Container className="py-12">
        <div className="max-w-3xl">
          <PageHeader title="Notifications" subtitle="Updates about your bookings, flights and refunds" />
          <NotificationsList />
        </div>
      </Container>
    </RequireAuth>
  );
}

import { useCallback, useEffect, useState } from "react";
import pb from "@/lib/pocketbaseClient";

// Fetch the current user's notifications, keep them in sync via realtime,
// and trigger a server-side evaluation of all condition-based triggers on
// mount so time-based alerts fire even without a record write.
export const useNotifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    return pb
      .collection("notifications")
      .getFullList({ sort: "-created", perPage: 200 })
      .then((rows) => setNotifications(rows))
      .catch((err) => {
        if (err?.status !== 0) console.error("load notifications failed", err);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();

    // Ask the server to evaluate all condition-based triggers (grants,
    // budgets, sponsorship, low attendance). Best-effort — failures are
    // non-fatal; the panel still shows whatever is already stored.
    pb
      .send("/api/notifications/evaluate", { method: "GET" })
      .then(() => load())
      .catch(() => {});

    // Trigger the automated absent-detection job (idempotent). Runs on every
    // authenticated page load because this hosting environment has no cron —
    // it also fires on PocketBase bootstrap. Safe to call repeatedly.
    pb
      .send("/api/attendance/run-absence-check", { method: "GET" })
      .catch(() => {});

    // Realtime sync.
    void pb
      .collection("notifications")
      .subscribe("*", (e) => {
        setNotifications((prev) => {
          if (e.action === "create") return [e.record, ...prev];
          if (e.action === "update")
            return prev.map((n) => (n.id === e.record.id ? e.record : n));
          if (e.action === "delete")
            return prev.filter((n) => n.id !== e.record.id);
          return prev;
        });
      })
      .catch((err) => console.error("notifications subscribe failed", err));

    return () => {
      void pb.collection("notifications").unsubscribe("*").catch(() => {});
    };
  }, [load]);

  const unread = notifications.filter((n) => !n.read).length;

  const markAsRead = useCallback(async (id) => {
    try {
      const rec = await pb.collection("notifications").update(id, {
        read: true,
        read_at: new Date().toISOString(),
      });
      setNotifications((prev) => prev.map((n) => (n.id === id ? rec : n)));
    } catch (err) {
      console.error("markAsRead failed", err);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    const unreadRows = notifications.filter((n) => !n.read);
    await Promise.all(
      unreadRows.map((n, i) =>
        pb
          .collection("notifications")
          .update(
            n.id,
            { read: true, read_at: new Date().toISOString() },
            { requestKey: `mark-read-${n.id}-${i}` },
          )
          .then((rec) => setNotifications((prev) => prev.map((x) => (x.id === n.id ? rec : x))))
          .catch(() => {}),
      ),
    );
  }, [notifications]);

  return { notifications, unread, loading, markAsRead, markAllRead, reload: load };
};

export default useNotifications;

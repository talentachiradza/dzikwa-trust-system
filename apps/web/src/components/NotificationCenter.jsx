import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  TrendingDown,
  Landmark,
  CalendarClock,
  CalendarX,
  UserMinus,
  Handshake,
  Wallet,
  CheckCheck,
  Settings as SettingsIcon,
  Clock,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";

const TYPE_META = {
  academic_drop: { icon: TrendingDown, label: "Performance drop" },
  grant_deadline: { icon: CalendarClock, label: "Grant report due" },
  grant_overdue: { icon: CalendarX, label: "Grant report overdue" },
  leave_request: { icon: UserMinus, label: "Leave request" },
  low_attendance: { icon: UserMinus, label: "Repeated absences" },
  sponsorship_overdue: { icon: Handshake, label: "Sponsorship update overdue" },
  budget_nearing: { icon: Wallet, label: "Budget nearing limit" },
  budget_over: { icon: Wallet, label: "Budget exceeded" },
  attendance_notice: { icon: Clock, label: "Late / absence notice" },
};

const SEVERITY_DOT = {
  info: "bg-primary",
  warning: "bg-amber-500",
  urgent: "bg-destructive",
};

const timeAgo = (iso) => {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
};

const NotificationCenter = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notifications, unread, loading, markAsRead, markAllRead } = useNotifications();
  const isAdmin = user?.role === "admin";

  const handleClick = async (n) => {
    if (!n.read) await markAsRead(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Notifications"
          className="relative rounded-md p-2 text-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
        >
          <Bell className="h-5 w-5" strokeWidth={1.8} />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(92vw,26rem)] p-0"
        sideOffset={8}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-accent" strokeWidth={1.8} />
            <p className="text-sm font-bold text-foreground">Notifications</p>
            {unread > 0 && (
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                {unread} unread
              </span>
            )}
          </div>
          {unread > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </div>

        <ScrollArea className="max-h-[60vh]">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-md bg-muted/60" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <Bell className="mb-2 h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
              <p className="text-sm font-semibold text-foreground">You're all caught up</p>
              <p className="mt-1 text-xs text-muted-foreground">No notifications right now.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {notifications.slice(0, 50).map((n) => {
                const meta = TYPE_META[n.type] || { icon: Bell, label: n.type };
                const Icon = meta.icon;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => handleClick(n)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                        !n.read && "bg-primary/5",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                          n.severity === "urgent"
                            ? "bg-destructive/10 text-destructive"
                            : n.severity === "warning"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-primary/10 text-primary",
                        )}
                      >
                        <Icon className="h-4 w-4" strokeWidth={1.8} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">{n.title}</span>
                          {!n.read && <span className={cn("h-2 w-2 shrink-0 rounded-full", SEVERITY_DOT[n.severity] || SEVERITY_DOT.info)} />}
                        </span>
                        {n.message && (
                          <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">{n.message}</span>
                        )}
                        <span className="mt-1 block text-[11px] text-muted-foreground/80">{timeAgo(n.created)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>

        {isAdmin && (
          <div className="border-t border-border px-4 py-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs font-semibold text-muted-foreground"
              onClick={() => navigate("/notifications/settings")}
            >
              <SettingsIcon className="mr-2 h-3.5 w-3.5" strokeWidth={1.8} />
              Notification settings
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default NotificationCenter;

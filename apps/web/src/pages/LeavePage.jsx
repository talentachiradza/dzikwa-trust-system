import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Plus, Check, X, Settings as SettingsIcon } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  canApproveLeave,
  canManageTimeSettings,
  roleLabel,
  leaveTypeLabel,
  leaveStatusLabel,
  LEAVE_STATUS_STYLES,
  LEAVE_TYPES,
} from "@/lib/roles";
import PageHeader from "@/components/PageHeader";
import { fetchSettings } from "@/components/ClockWidget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { leaveDaysCount } from "@/lib/timeAttendance";

const KpiCard = ({ label, value, caption, highlight = false }) => (
  <div className={highlight ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground" : "kpi-card rounded-md border border-border bg-card p-5"}>
    <p className={highlight ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65" : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"}>{label}</p>
    <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
    {caption && <p className={highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"}>{caption}</p>}
  </div>
);

const LeavePage = () => {
  const { user } = useAuth();
  const isApprover = canApproveLeave(user?.role);
  const isAdmin = canManageTimeSettings(user?.role);

  return (
    <div>
      <Helmet>
        <title>Leave Management — Dzikwa Trust Management System</title>
        <meta name="description" content="Submit and track staff leave requests, view leave balances, and approve or reject requests." />
      </Helmet>

      <PageHeader
        kicker={`Cross-cutting module · Leave Management · ${roleLabel(user?.role)}`}
        title="Leave Management"
        description="Submit leave requests, track your annual leave balance, and (for approvers) review and decide requests."
      />

      <Tabs defaultValue="mine">
        <TabsList className="flex-wrap">
          <TabsTrigger value="mine">My Leave</TabsTrigger>
          {isApprover && <TabsTrigger value="all">All Requests</TabsTrigger>}
          {isAdmin && <TabsTrigger value="settings">Settings</TabsTrigger>}
        </TabsList>

        <TabsContent value="mine" className="mt-6">
          <MyLeave userId={user?.id} />
        </TabsContent>

        {isApprover && (
          <TabsContent value="all" className="mt-6">
            <AllRequests />
          </TabsContent>
        )}

        {isAdmin && (
          <TabsContent value="settings" className="mt-6">
            <SettingsTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};

// ---- My Leave: balance + submit + own history ---------------------------
const MyLeave = ({ userId }) => {
  const [requests, setRequests] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    leave_type: "annual",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const load = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [recs, s] = await Promise.all([
        pb.collection("leave_requests").getFullList({
          filter: pb.filter("staff = {:id}", { id: userId }),
          sort: "-start_date",
          expand: "approver",
        }),
        fetchSettings(),
      ]);
      setRequests(recs);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [userId]);

  const balance = useMemo(() => {
    const allocation = Number(settings?.annual_leave_allocation) || 0;
    const year = new Date().getFullYear();
    const used = (requests || [])
      .filter((r) => r.status === "approved" && r.leave_type === "annual")
      .filter((r) => new Date(r.start_date + "T00:00:00").getFullYear() === year)
      .reduce((acc, r) => acc + (Number(r.days) || leaveDaysCount(r.start_date, r.end_date)), 0);
    return { allocation, used, remaining: Math.max(0, allocation - used) };
  }, [requests, settings]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.end_date < form.start_date) return toast.error("End date cannot be before start date.");
    setSaving(true);
    try {
      const days = leaveDaysCount(form.start_date, form.end_date);
      const rec = await pb.collection("leave_requests").create({
        staff: userId,
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        reason: form.reason.trim(),
        status: "pending",
        days,
        created_by: userId,
      });
      setRequests((prev) => (prev === null ? [rec] : [rec, ...prev]));
      toast.success("Leave request submitted.");
      setForm((f) => ({ ...f, reason: "" }));
    } catch (err) {
      toast.error("Could not submit the request.");
    } finally {
      setSaving(false);
    }
  };

  const cancelRequest = async (r) => {
    if (r.status !== "pending") return toast.error("Only pending requests can be withdrawn.");
    if (!window.confirm("Withdraw this leave request?")) return;
    try {
      await pb.collection("leave_requests").delete(r.id);
      setRequests((prev) => (prev || []).filter((x) => x.id !== r.id));
      toast.success("Request withdrawn.");
    } catch (e) {
      toast.error("Could not withdraw the request.");
    }
  };

  return (
    <div>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Annual allocation" value={`${balance.allocation} days`} caption="per year (admin-set)" highlight />
            <KpiCard label="Days taken" value={`${balance.used} days`} caption="approved this year" />
            <KpiCard label="Remaining balance" value={`${balance.remaining} days`} caption="available to request" />
          </>
        )}
      </div>

      <form onSubmit={submit} className="mb-10 rounded-md border border-border bg-card p-6">
        <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Submit a leave request</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <Label>Leave type *</Label>
            <Select value={form.leave_type} onValueChange={(v) => setForm((f) => ({ ...f, leave_type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(LEAVE_TYPES).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="lv-start">Start date *</Label>
            <Input id="lv-start" type="date" required value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lv-end">End date *</Label>
            <Input id="lv-end" type="date" required value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Duration</Label>
            <p className="flex h-9 items-center text-sm font-semibold text-foreground">
              {leaveDaysCount(form.start_date, form.end_date)} day{leaveDaysCount(form.start_date, form.end_date) === 1 ? "" : "s"}
            </p>
          </div>
          <div className="space-y-2 lg:col-span-4">
            <Label htmlFor="lv-reason">Reason</Label>
            <Textarea id="lv-reason" rows={2} value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Brief reason for the leave…" />
          </div>
        </div>
        <div className="mt-5">
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Plus className="mr-2 h-4 w-4" /> Submit request
          </Button>
        </div>
      </form>

      <div className="mb-4 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">History</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Your leave requests</h2>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
      ) : (requests || []).length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No leave requests yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Dates</th>
                  <th className="px-4 py-3 font-semibold">Days</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Approver comment</th>
                  <th className="px-4 py-3 font-semibold" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(requests || []).map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3 font-semibold text-foreground">{leaveTypeLabel(r.leave_type)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{r.start_date} → {r.end_date}</td>
                    <td className="px-4 py-3 text-foreground">{r.days || leaveDaysCount(r.start_date, r.end_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${LEAVE_STATUS_STYLES[r.status]}`}>
                        {leaveStatusLabel(r.status)}
                      </span>
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-muted-foreground">{r.approver_comment || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      {r.status === "pending" && (
                        <button type="button" onClick={() => cancelRequest(r)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Withdraw request">
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ---- All Requests: approver view ----------------------------------------
const AllRequests = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [decision, setDecision] = useState({}); // id -> { comment }

  const load = async () => {
    setLoading(true);
    try {
      const recs = await pb.collection("leave_requests").getFullList({
        sort: "-created",
        expand: "staff,approver",
      });
      setRequests(recs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    return (requests || []).filter((r) => statusFilter === "all" || r.status === statusFilter);
  }, [requests, statusFilter]);

  const decide = async (r, status) => {
    const comment = decision[r.id]?.comment?.trim() || "";
    try {
      const rec = await pb.collection("leave_requests").update(r.id, {
        status,
        approver: user.id,
        approver_comment: comment,
        updated_by: user.id,
      });
      setRequests((prev) => (prev || []).map((x) => (x.id === r.id ? { ...x, ...rec } : x)));
      toast.success(status === "approved" ? "Leave request approved." : "Leave request rejected.");
      setDecision((d) => ({ ...d, [r.id]: { comment: "" } }));
    } catch (e) {
      toast.error("Could not update the request.");
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status</label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-muted-foreground">Showing {filtered.length} of {(requests || []).length} requests</p>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-md" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No leave requests to show.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((r) => (
            <li key={r.id} className="rounded-md border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    {r.expand?.staff?.name || r.expand?.staff?.email || "Staff"}
                    <span className="ml-2 rounded-full border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {leaveTypeLabel(r.leave_type)}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.start_date} → {r.end_date} · {r.days || leaveDaysCount(r.start_date, r.end_date)} day(s)
                  </p>
                  {r.reason && <p className="mt-2 text-sm text-foreground">{r.reason}</p>}
                  {r.approver_comment && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      <span className="font-semibold">Approver note:</span> {r.approver_comment}
                    </p>
                  )}
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${LEAVE_STATUS_STYLES[r.status]}`}>
                  {leaveStatusLabel(r.status)}
                </span>
              </div>

              {r.status === "pending" && (
                <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
                  <Input
                    placeholder="Optional comment…"
                    value={decision[r.id]?.comment || ""}
                    onChange={(e) => setDecision((d) => ({ ...d, [r.id]: { comment: e.target.value } }))}
                    className="sm:max-w-xs"
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" onClick={() => decide(r, "approved")}>
                      <Check className="mr-1.5 h-4 w-4" /> Approve
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => decide(r, "rejected")}>
                      <X className="mr-1.5 h-4 w-4" /> Reject
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ---- Settings: standard start time + leave allocation (admin) -----------
const WORKING_DAY_OPTIONS = [
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
  { id: "sun", label: "Sun" },
];

const SettingsTab = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    standard_start_time: "08:00",
    annual_leave_allocation: 21,
    absence_cutoff_time: "18:00",
    working_days: ["mon", "tue", "wed", "thu", "fri"],
  });

  const load = async () => {
    const s = await fetchSettings();
    setSettings(s);
    const wd = Array.isArray(s.working_days) ? s.working_days : [];
    setForm({
      standard_start_time: s.standard_start_time || "08:00",
      annual_leave_allocation: Number(s.annual_leave_allocation) || 21,
      absence_cutoff_time: s.absence_cutoff_time || "18:00",
      working_days: wd.length ? wd : ["mon", "tue", "wed", "thu", "fri"],
    });
  };

  useEffect(() => { load(); }, []);

  const toggleDay = (id) => {
    setForm((f) => ({
      ...f,
      working_days: f.working_days.includes(id)
        ? f.working_days.filter((d) => d !== id)
        : [...f.working_days, id],
    }));
  };

  const save = async (e) => {
    e.preventDefault();
    if (!/^\d{2}:\d{2}$/.test(form.standard_start_time)) return toast.error("Start time must be HH:MM (e.g. 08:00).");
    if (!/^\d{2}:\d{2}$/.test(form.absence_cutoff_time)) return toast.error("Cutoff time must be HH:MM (e.g. 18:00).");
    if (form.working_days.length === 0) return toast.error("Select at least one working day.");
    setSaving(true);
    const payload = {
      standard_start_time: form.standard_start_time,
      annual_leave_allocation: Number(form.annual_leave_allocation),
      absence_cutoff_time: form.absence_cutoff_time,
      working_days: form.working_days,
      updated_by: user?.id,
    };
    try {
      let rec;
      if (settings?.id) {
        rec = await pb.collection("attendance_settings").update(settings.id, payload);
      } else {
        rec = await pb.collection("attendance_settings").create(payload);
      }
      setSettings(rec);
      toast.success("Settings saved.");
    } catch (e) {
      toast.error("Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="max-w-lg rounded-md border border-border bg-card p-6">
      <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Attendance & leave settings</p>
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="st-time">Standard expected start time</Label>
          <Input id="st-time" type="time" required value={form.standard_start_time} onChange={(e) => setForm((f) => ({ ...f, standard_start_time: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Clock-ins after this time are flagged as "Late". Set in the server's timezone.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="st-alloc">Annual leave allocation (days/year)</Label>
          <Input id="st-alloc" type="number" min={0} max={365} required value={form.annual_leave_allocation} onChange={(e) => setForm((f) => ({ ...f, annual_leave_allocation: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Used to calculate each staff member's remaining leave balance.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="st-cutoff">Automatic absent-detection cutoff time</Label>
          <Input id="st-cutoff" type="time" required value={form.absence_cutoff_time} onChange={(e) => setForm((f) => ({ ...f, absence_cutoff_time: e.target.value }))} />
          <p className="text-xs text-muted-foreground">After this time each day, any staff member with no clock-in and no approved leave is auto-marked "Absent".</p>
        </div>
        <div className="space-y-2">
          <Label>Working days</Label>
          <div className="flex flex-wrap gap-2">
            {WORKING_DAY_OPTIONS.map((d) => {
              const active = form.working_days.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDay(d.id)}
                  className={`rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">The auto absent-detection only runs on selected working days. Non-working days are never marked absent.</p>
        </div>
      </div>
      <div className="mt-6">
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <SettingsIcon className="mr-2 h-4 w-4" /> Save settings
        </Button>
      </div>
    </form>
  );
};

export default LeavePage;

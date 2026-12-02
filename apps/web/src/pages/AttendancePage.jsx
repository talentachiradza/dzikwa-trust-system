import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Printer, Plus, Trash2, MapPin, Pencil, X, Check, ShieldCheck, MessageSquareWarning } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  canManageAttendance,
  canManageTimeSettings,
  roleLabel,
  attendanceStatusLabel,
  ATTENDANCE_STATUS_STYLES,
  locationStatusLabel,
  LOCATION_STATUS_STYLES,
} from "@/lib/roles";
import PageHeader from "@/components/PageHeader";
import ClockWidget from "@/components/ClockWidget";
import NoticeWidget from "@/components/NoticeWidget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  dayKey,
  formatTime,
  formatHours,
  leaveCoversDay,
  isWeekend,
} from "@/lib/timeAttendance";

const monthLabel = (d) =>
  new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

// Resolve a record's status, falling back to the legacy derivation for any
// pre-migration rows that somehow lack the field.
const recStatus = (r) => r?.status || (r?.is_late ? "late" : r ? "present" : "absent");

const KpiCard = ({ label, value, caption, highlight = false }) => (
  <div className={highlight ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground" : "kpi-card rounded-md border border-border bg-card p-5"}>
    <p className={highlight ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65" : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"}>{label}</p>
    <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
    {caption && <p className={highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"}>{caption}</p>
    }
  </div>
);

const AttendancePage = () => {
  const { user } = useAuth();
  const isManager = canManageAttendance(user?.role);
  const isAdmin = canManageTimeSettings(user?.role);

  // Trigger the automated absent-detection job on mount (idempotent). This is
  // the daily trigger in environments with no cron — it also runs on PB boot.
  useEffect(() => {
    pb
      .send("/api/attendance/run-absence-check", { method: "GET" })
      .catch(() => {});
  }, []);

  return (
    <div>
      <Helmet>
        <title>Time &amp; Attendance — Dzikwa Trust Management System</title>
        <meta name="description" content="Daily staff time clock with clock in/out, hours worked, late-arrival flags, automatic absent detection, and a per-staff monthly attendance summary." />
      </Helmet>

      <PageHeader
        kicker={`Cross-cutting module · Time & Attendance · ${roleLabel(user?.role)}`}
        title="Time & Attendance"
        description="Clock in and out each day, track hours worked and late arrivals, and review your monthly attendance summary. Missed working days are auto-marked absent after the daily cutoff."
      />

      <ClockWidget />

      <NoticeWidget />

      <Tabs defaultValue="mine">
        <TabsList className="flex-wrap">
          <TabsTrigger value="mine">My Attendance</TabsTrigger>
          {isManager && <TabsTrigger value="log">Attendance Log</TabsTrigger>}
          {isManager && <TabsTrigger value="summary">Monthly Summary</TabsTrigger>}
          {isAdmin && <TabsTrigger value="locations">Approved Locations</TabsTrigger>}
        </TabsList>

        <TabsContent value="mine" className="mt-6">
          <MyAttendance userId={user?.id} />
        </TabsContent>

        {isManager && (
          <TabsContent value="log" className="mt-6">
            <AttendanceLog />
          </TabsContent>
        )}

        {isManager && (
          <TabsContent value="summary" className="mt-6">
            <MonthlySummary />
          </TabsContent>
        )}

        {isAdmin && (
          <TabsContent value="locations" className="mt-6">
            <LocationsTab adminId={user?.id} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};

// ---- My Attendance: own records + monthly summary -----------------------
const MyAttendance = ({ userId }) => {
  const [records, setRecords] = useState(null);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(currentMonth);

  const load = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [y, m] = month.split("-").map(Number);
      const start = dayKey(new Date(y, m - 1, 1));
      const end = dayKey(new Date(y, m, 0));
      const [recs, noticeRecs] = await Promise.all([
        pb.collection("attendance_clock").getFullList({
          filter: pb.filter("staff = {:id} && date >= {:s} && date <= {:e}", { id: userId, s: start, e: end }),
          sort: "-date",
          expand: "matched_location",
        }),
        pb.collection("attendance_notices").getFullList({
          filter: pb.filter("staff = {:id} && date >= {:s} && date <= {:e}", { id: userId, s: start, e: end }),
          sort: "-date",
        }).catch(() => []),
      ]);
      setRecords(recs);
      setNotices(noticeRecs);
    } catch (e) {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [userId, month]);

  const noticeByDate = useMemo(() => {
    const m = {};
    for (const n of notices) m[String(n.date || "").slice(0, 10)] = n;
    return m;
  }, [notices]);

  const summary = useMemo(() => {
    const recs = records || [];
    const present = recs.filter((r) => recStatus(r) === "present").length;
    const late = recs.filter((r) => recStatus(r) === "late").length;
    const absent = recs.filter((r) => recStatus(r) === "absent").length;
    const onLeave = recs.filter((r) => recStatus(r) === "on_leave").length;
    const totalHours = recs.reduce((acc, r) => acc + (Number(r.hours_worked) || 0), 0);
    return { present, late, absent, onLeave, totalHours };
  }, [records]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Monthly summary</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight">
            {monthLabel(new Date(month.split("-")[0], month.split("-")[1] - 1, 1))}
          </h2>
        </div>
        <Input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="w-44"
        />
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Days present" value={summary.present} caption="clocked in on time" highlight />
            <KpiCard label="Days late" value={summary.late} caption="arrivals after start" />
            <KpiCard label="On leave" value={summary.onLeave} caption="approved leave" />
            <KpiCard label="Days absent" value={summary.absent} caption="no clock-in / no leave" />
            <KpiCard label="Total hours" value={formatHours(summary.totalHours)} caption="worked this month" />
          </>
        )}
      </div>

      <div className="mb-4 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Daily records</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Your attendance history</h2>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
      ) : (records || []).length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No attendance records for this month yet. Use the clock above to record your day.
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Clock in</th>
                  <th className="px-4 py-3 font-semibold">Clock out</th>
                  <th className="px-4 py-3 font-semibold">Hours</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Your notice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(records || []).map((r) => {
                  const st = recStatus(r);
                  const notice = noticeByDate[String(r.date || "").slice(0, 10)];
                  const excusedLateOrAbsent = notice?.excused && (st === "late" || st === "absent");
                  return (
                    <tr key={r.id} className={`transition-colors hover:bg-muted/40 ${excusedLateOrAbsent ? "bg-primary/[0.04]" : ""}`}>
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {new Date(r.date + "T00:00:00").toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatTime(r.clock_in)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.clock_out ? formatTime(r.clock_out) : "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {st === "absent" || st === "on_leave" ? "—" : r.clock_out ? formatHours(r.hours_worked) : "In progress"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ATTENDANCE_STATUS_STYLES[st] || ""}`}>
                          {attendanceStatusLabel(st)}
                        </span>
                        {excusedLateOrAbsent && (
                          <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            <ShieldCheck className="h-3 w-3" /> Excused
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <LocationCell status={r.location_status} name={r.expand?.matched_location?.name} />
                      </td>
                      <td className="px-4 py-3">
                        <NoticeCell notice={notice} canReview={false} onReview={() => {}} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ---- Attendance Log: all staff, admin/exec only -------------------------
const NOTICE_STATUS_LABEL = {
  running_late: "Late notice",
  will_be_absent: "Absence notice",
};
const NOTICE_STATUS_STYLE = {
  running_late: "bg-amber-100 text-amber-700 border-amber-200",
  will_be_absent: "bg-destructive/10 text-destructive border-destructive/25",
};

const AttendanceLog = () => {
  const { user } = useAuth();
  const [staff, setStaff] = useState([]);
  const [records, setRecords] = useState(null);
  const [leave, setLeave] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [from, setFrom] = useState(dayKey(firstOfMonth));
  const [to, setTo] = useState(dayKey(today));
  const [staffFilter, setStaffFilter] = useState("all");
  const [reviewing, setReviewing] = useState(null); // notice record being reviewed
  const [reviewNote, setReviewNote] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [staffRows, recs, leaveRecs, noticeRecs] = await Promise.all([
        pb.collection("users").getFullList({ sort: "name" }).catch(() => []),
        pb.collection("attendance_clock").getFullList({
          filter: pb.filter("date >= {:s} && date <= {:e}", { s: from, e: to }),
          sort: "-date",
          expand: "staff,matched_location",
        }).catch(() => []),
        pb.collection("leave_requests").getFullList({
          filter: pb.filter("status = 'approved' && start_date <= {:e} && end_date >= {:s}", { s: from, e: to }),
          sort: "-start_date",
          expand: "staff",
        }).catch(() => []),
        pb.collection("attendance_notices").getFullList({
          filter: pb.filter("date >= {:s} && date <= {:e}", { s: from, e: to }),
          sort: "-date",
          expand: "staff,excused_by,reviewed_by",
        }).catch(() => []),
      ]);
      setStaff(staffRows);
      setRecords(recs);
      setLeave(leaveRecs);
      setNotices(noticeRecs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [from, to]);

  const reloadNotices = async () => {
    try {
      const noticeRecs = await pb.collection("attendance_notices").getFullList({
        filter: pb.filter("date >= {:s} && date <= {:e}", { s: from, e: to }),
        sort: "-date",
        expand: "staff,excused_by,reviewed_by",
      });
      setNotices(noticeRecs);
    } catch (_) {}
  };

  const openReview = (notice) => {
    setReviewing(notice);
    setReviewNote(notice.excused_note || "");
  };
  const closeReview = () => { setReviewing(null); setReviewNote(""); };

  const submitReview = async (excused) => {
    if (!reviewing) return;
    setReviewBusy(true);
    try {
      await pb.collection("attendance_notices").update(reviewing.id, {
        reviewed: true,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        excused: excused,
        excused_by: excused ? user.id : null,
        excused_at: excused ? new Date().toISOString() : null,
        excused_note: reviewNote.trim(),
        updated_by: user.id,
      });
      toast.success(excused ? "Notice marked as Excused." : "Notice acknowledged.");
      closeReview();
      reloadNotices();
    } catch (e) {
      toast.error("Could not update the notice.");
    } finally {
      setReviewBusy(false);
    }
  };

  const rows = useMemo(() => {
    if (!records) return [];
    const start = new Date(from + "T00:00:00");
    const end = new Date(to + "T00:00:00");
    if (end < start) return [];
    const days = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (isWeekend(d)) continue;
      days.push(dayKey(d));
    }
    const targetStaff = staffFilter === "all" ? staff : staff.filter((s) => s.id === staffFilter);
    const recByStaffDate = {};
    for (const r of records) {
      recByStaffDate[`${r.staff}_${String(r.date || "").slice(0, 10)}`] = r;
    }
    const noticeByStaffDate = {};
    for (const n of notices) {
      noticeByStaffDate[`${n.staff}_${String(n.date || "").slice(0, 10)}`] = n;
    }
    const out = [];
    for (const s of targetStaff) {
      for (const dk of days) {
        const rec = recByStaffDate[`${s.id}_${dk}`];
        const onLeave = leave.some((l) => l.staff === s.id && leaveCoversDay(l, dk));
        const notice = noticeByStaffDate[`${s.id}_${dk}`];
        let status = "absent";
        if (rec) status = recStatus(rec);
        else if (onLeave) status = "on_leave";
        out.push({
          key: `${s.id}_${dk}`,
          staffName: s.name || s.email,
          date: dk,
          clockIn: rec?.clock_in,
          clockOut: rec?.clock_out,
          hours: rec?.hours_worked,
          status,
          locationStatus: rec?.location_status,
          locationName: rec?.expand?.matched_location?.name,
          notice,
          excused: notice?.excused === true,
        });
      }
    }
    out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.staffName.localeCompare(b.staffName)));
    return out;
  }, [records, leave, notices, staff, staffFilter, from, to]);

  const totals = useMemo(() => {
    const present = rows.filter((r) => r.status === "present" || r.status === "late").length;
    const late = rows.filter((r) => r.status === "late").length;
    const onLeave = rows.filter((r) => r.status === "on_leave").length;
    const absent = rows.filter((r) => r.status === "absent").length;
    const hours = rows.reduce((acc, r) => acc + (Number(r.hours) || 0), 0);
    const excusedLate = rows.filter((r) => r.status === "late" && r.excused).length;
    const excusedAbsent = rows.filter((r) => r.status === "absent" && r.excused).length;
    return { present, late, onLeave, absent, hours, excusedLate, excusedAbsent };
  }, [rows]);

  return (
    <div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">From</label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">To</label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Staff member</label>
          <Select value={staffFilter} onValueChange={setStaffFilter}>
            <SelectTrigger><SelectValue placeholder="All staff" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All staff</SelectItem>
              {staff.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <p className="text-xs text-muted-foreground">Showing {rows.length} day-records</p>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Present" value={totals.present} caption="clock-in records" highlight />
            <KpiCard label="Late" value={totals.late} caption={`${totals.excusedLate} excused`} />
            <KpiCard label="On leave" value={totals.onLeave} caption="approved leave" />
            <KpiCard label="Absent" value={totals.absent} caption={`${totals.excusedAbsent} excused`} />
            <KpiCard label="Total hours" value={formatHours(totals.hours)} caption="across all staff" />
          </>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No attendance records in this range.
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Staff</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Clock in</th>
                  <th className="px-4 py-3 font-semibold">Clock out</th>
                  <th className="px-4 py-3 font-semibold">Hours</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Prior notice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const excusedLateOrAbsent = r.excused && (r.status === "late" || r.status === "absent");
                  return (
                    <tr key={r.key} className={`transition-colors hover:bg-muted/40 ${excusedLateOrAbsent ? "bg-primary/[0.04]" : ""}`}>
                      <td className="px-4 py-3 font-semibold text-foreground">{r.staffName}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(r.date + "T00:00:00").toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{r.clockIn ? formatTime(r.clockIn) : "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.clockOut ? formatTime(r.clockOut) : "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{r.clockOut ? formatHours(r.hours) : r.status === "present" || r.status === "late" ? "In progress" : "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ATTENDANCE_STATUS_STYLES[r.status] || ""}`}>
                          {attendanceStatusLabel(r.status)}
                        </span>
                        {excusedLateOrAbsent && (
                          <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            <ShieldCheck className="h-3 w-3" /> Excused
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <LocationCell status={r.locationStatus} name={r.locationName} />
                      </td>
                      <td className="px-4 py-3">
                        <NoticeCell
                          notice={r.notice}
                          canReview={canManageAttendance(user?.role)}
                          onReview={() => r.notice && openReview(r.notice)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reviewing && (
        <Dialog open onOpenChange={(o) => { if (!o) closeReview(); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Review late / absence notice</DialogTitle>
              <DialogDescription>
                {reviewing.expand?.staff?.name || reviewing.expand?.staff?.email || "Staff"} ·{" "}
                {String(reviewing.date || "").slice(0, 10)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Expected status</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {NOTICE_STATUS_LABEL[reviewing.expected_status] || reviewing.expected_status}
                  {reviewing.expected_status === "running_late" && reviewing.expected_arrival ? ` · ETA ${reviewing.expected_arrival}` : ""}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Reason</p>
                <p className="mt-0.5 text-foreground">{reviewing.reason}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Submitted</p>
                <p className="mt-0.5 text-muted-foreground">
                  {new Date(reviewing.created).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              {reviewing.excused_note && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Existing admin note</p>
                  <p className="mt-0.5 text-foreground">{reviewing.excused_note}</p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="rv-note">Admin note (optional)</Label>
                <Textarea
                  id="rv-note"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional note visible to the staff member…"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={closeReview}>Close</Button>
              <Button
                type="button"
                variant="outline"
                disabled={reviewBusy}
                onClick={() => submitReview(false)}
              >
                {reviewBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Acknowledge
              </Button>
              <Button
                type="button"
                disabled={reviewBusy}
                onClick={() => submitReview(true)}
              >
                {reviewBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <ShieldCheck className="mr-2 h-4 w-4" /> Mark as Excused
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

// ---- Monthly Summary: all staff, admin/exec, printable ------------------
const MonthlySummary = () => {
  const [staff, setStaff] = useState([]);
  const [records, setRecords] = useState(null);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(currentMonth);

  const load = async () => {
    setLoading(true);
    try {
      const [y, m] = month.split("-").map(Number);
      const start = dayKey(new Date(y, m - 1, 1));
      const end = dayKey(new Date(y, m, 0));
      const [staffRows, recs, noticeRecs] = await Promise.all([
        pb.collection("users").getFullList({ sort: "name" }).catch(() => []),
        pb.collection("attendance_clock").getFullList({
          filter: pb.filter("date >= {:s} && date <= {:e}", { s: start, e: end }),
          sort: "staff,-date",
        }).catch(() => []),
        pb.collection("attendance_notices").getFullList({
          filter: pb.filter("date >= {:s} && date <= {:e}", { s: start, e: end }),
        }).catch(() => []),
      ]);
      setStaff(staffRows);
      setRecords(recs);
      setNotices(noticeRecs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [month]);

  const rows = useMemo(() => {
    const byStaff = {};
    for (const r of records || []) {
      const sid = r.staff;
      if (!byStaff[sid]) byStaff[sid] = { present: 0, late: 0, absent: 0, on_leave: 0, hours: 0, excused: 0 };
      const st = recStatus(r);
      if (st === "present") byStaff[sid].present += 1;
      else if (st === "late") byStaff[sid].late += 1;
      else if (st === "absent") byStaff[sid].absent += 1;
      else if (st === "on_leave") byStaff[sid].on_leave += 1;
      byStaff[sid].hours += Number(r.hours_worked) || 0;
    }
    // Excused late/absent days per staff, from linked notices.
    const excusedByStaff = {};
    for (const n of notices || []) {
      if (n.excused !== true) continue;
      const sid = n.staff;
      const dk = String(n.date || "").slice(0, 10);
      const rec = (records || []).find((r) => r.staff === sid && String(r.date || "").slice(0, 10) === dk);
      const st = rec ? recStatus(rec) : null;
      if (st === "late" || st === "absent") {
        excusedByStaff[sid] = (excusedByStaff[sid] || 0) + 1;
      }
    }
    return staff.map((s) => ({
      id: s.id,
      name: s.name || s.email,
      role: s.role,
      excused: excusedByStaff[s.id] || 0,
      ...(byStaff[s.id] || { present: 0, late: 0, absent: 0, on_leave: 0, hours: 0, excused: 0 }),
    }));
  }, [staff, records, notices]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        present: acc.present + r.present,
        late: acc.late + r.late,
        absent: acc.absent + r.absent,
        on_leave: acc.on_leave + r.on_leave,
        hours: acc.hours + r.hours,
        excused: acc.excused + (r.excused || 0),
      }),
      { present: 0, late: 0, absent: 0, on_leave: 0, hours: 0, excused: 0 },
    );
  }, [rows]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">All staff · monthly summary</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight">
            {monthLabel(new Date(month.split("-")[0], month.split("-")[1] - 1, 1))}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Per-staff totals for the selected month. Use your browser's print dialog to export this as a PDF for performance reviews or payroll-adjacent records.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-44"
          />
          <Button type="button" variant="outline" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> Print / Export
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No staff to summarise.
        </div>
      ) : (
        <div className="print-area overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Staff member</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 text-center font-semibold">Present</th>
                  <th className="px-4 py-3 text-center font-semibold">Late</th>
                  <th className="px-4 py-3 text-center font-semibold">Absent</th>
                  <th className="px-4 py-3 text-center font-semibold">On leave</th>
                  <th className="px-4 py-3 text-center font-semibold">Excused</th>
                  <th className="px-4 py-3 text-center font-semibold">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3 font-semibold text-foreground">{r.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{roleLabel(r.role)}</td>
                    <td className="px-4 py-3 text-center font-semibold text-foreground">{r.present}</td>
                    <td className="px-4 py-3 text-center text-foreground">{r.late}</td>
                    <td className="px-4 py-3 text-center text-foreground">{r.absent}</td>
                    <td className="px-4 py-3 text-center text-foreground">{r.on_leave}</td>
                    <td className="px-4 py-3 text-center">
                      {r.excused > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          <ShieldCheck className="h-3 w-3" /> {r.excused}
                        </span>
                      ) : (
                        <span className="text-foreground">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-foreground">{formatHours(r.hours)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/30 text-sm font-bold text-foreground">
                  <td className="px-4 py-3" colSpan={2}>Totals ({rows.length} staff)</td>
                  <td className="px-4 py-3 text-center">{totals.present}</td>
                  <td className="px-4 py-3 text-center">{totals.late}</td>
                  <td className="px-4 py-3 text-center">{totals.absent}</td>
                  <td className="px-4 py-3 text-center">{totals.on_leave}</td>
                  <td className="px-4 py-3 text-center">{totals.excused}</td>
                  <td className="px-4 py-3 text-center">{formatHours(totals.hours)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ---- Location cell: verified / field-exempt badge ----------------------
const LocationCell = ({ status, name }) => {
  if (!status) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className="inline-flex flex-col">
      <span className={`inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${LOCATION_STATUS_STYLES[status] || "border-border bg-muted text-muted-foreground"}`}>
        <MapPin className="h-3 w-3" />
        {locationStatusLabel(status)}
      </span>
      {status === "verified" && name && (
        <span className="mt-0.5 text-[10px] text-muted-foreground">{name}</span>
      )}
      {status === "field_exempt" && (
        <span className="mt-0.5 text-[10px] text-muted-foreground">Location not verified — field exempt</span>
      )}
    </span>
  );
};

// ---- Notice cell: prior notice badge + reason + excused/review state ----
const NoticeCell = ({ notice, canReview, onReview }) => {
  if (!notice) return <span className="text-xs text-muted-foreground">—</span>;
  const excused = notice.excused === true;
  return (
    <span className="inline-flex flex-col gap-1">
      <span className="inline-flex flex-wrap items-center gap-1">
        <span className={`inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${NOTICE_STATUS_STYLE[notice.expected_status] || "border-border bg-muted text-muted-foreground"}`}>
          <MessageSquareWarning className="h-3 w-3" />
          {NOTICE_STATUS_LABEL[notice.expected_status] || notice.expected_status}
        </span>
        {excused ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            <ShieldCheck className="h-3 w-3" /> Excused
          </span>
        ) : notice.reviewed ? (
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            Reviewed
          </span>
        ) : (
          <span className="rounded-full border border-amber-200 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
            Awaiting review
          </span>
        )}
      </span>
      <span className="max-w-[220px] truncate text-[11px] text-muted-foreground" title={notice.reason}>
        “{notice.reason}”
      </span>
      {canReview && (
        <button
          type="button"
          onClick={onReview}
          className="w-fit text-[11px] font-semibold text-primary hover:underline"
        >
          {notice.reviewed ? "View / update" : "Review"}
        </button>
      )}
    </span>
  );
};

// ---- Approved Locations tab (admin-only) -------------------------------
const EMPTY_LOC = {
  name: "",
  latitude: "",
  longitude: "",
  radius_meters: 150,
  temporary: false,
  valid_from: "",
  valid_to: "",
  notes: "",
};

const LocationsTab = ({ adminId }) => {
  const [locations, setLocations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // record being edited, or null
  const [form, setForm] = useState(EMPTY_LOC);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const recs = await pb.collection("approved_locations").getFullList({ sort: "name" });
      setLocations(recs);
    } catch (e) {
      setLocations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startEdit = (rec) => {
    setEditing(rec);
    setForm({
      name: rec.name || "",
      latitude: rec.latitude ?? "",
      longitude: rec.longitude ?? "",
      radius_meters: rec.radius_meters ?? 150,
      temporary: rec.temporary === true,
      valid_from: rec.valid_from ? String(rec.valid_from).slice(0, 10) : "",
      valid_to: rec.valid_to ? String(rec.valid_to).slice(0, 10) : "",
      notes: rec.notes || "",
    });
  };

  const startAdd = () => {
    setEditing("new");
    setForm(EMPTY_LOC);
  };

  const cancel = () => { setEditing(null); setForm(EMPTY_LOC); };

  const save = async (e) => {
    e.preventDefault();
    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    const radius = parseInt(form.radius_meters, 10);
    if (!form.name.trim()) return toast.error("Location name is required.");
    if (Number.isNaN(lat) || lat < -90 || lat > 90) return toast.error("Latitude must be a number between -90 and 90.");
    if (Number.isNaN(lng) || lng < -180 || lng > 180) return toast.error("Longitude must be a number between -180 and 180.");
    if (Number.isNaN(radius) || radius < 1) return toast.error("Radius must be at least 1 metre.");
    if (form.temporary && form.valid_to && form.valid_from && form.valid_to < form.valid_from) {
      return toast.error("Valid-to date cannot be before valid-from.");
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      latitude: lat,
      longitude: lng,
      radius_meters: radius,
      temporary: form.temporary,
      valid_from: form.temporary && form.valid_from ? form.valid_from : null,
      valid_to: form.temporary && form.valid_to ? form.valid_to : null,
      notes: form.notes.trim(),
      updated_by: adminId,
    };
    try {
      if (editing === "new") {
        payload.created_by = adminId;
        await pb.collection("approved_locations").create(payload);
        toast.success("Approved location added.");
      } else {
        await pb.collection("approved_locations").update(editing.id, payload);
        toast.success("Approved location updated.");
      }
      setEditing(null);
      setForm(EMPTY_LOC);
      load();
    } catch (err) {
      toast.error("Could not save the location.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (rec) => {
    if (!window.confirm(`Remove "${rec.name}"? Staff assigned to it will lose this clock-in location.`)) return;
    try {
      await pb.collection("approved_locations").delete(rec.id);
      toast.success("Location removed.");
      load();
    } catch (e) {
      toast.error("Could not remove the location.");
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Geofence · admin-managed</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight">Approved work locations</h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            Staff may only clock in or out from within the radius of an approved location assigned to them.
            Temporary locations are valid only inside their date range and apply to everyone (e.g. a one-off event).
            RefoSec staff are field-exempt by default and are not geofenced.
          </p>
        </div>
        {editing === null && (
          <Button type="button" onClick={startAdd}>
            <Plus className="mr-2 h-4 w-4" /> Add location
          </Button>
        )}
      </div>

      {editing !== null && (
        <form onSubmit={save} className="mb-8 rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            {editing === "new" ? "New approved location" : "Edit approved location"}
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2 lg:col-span-3">
              <Label htmlFor="loc-name">Location name *</Label>
              <Input id="loc-name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Dzikwa Trust Activity Centre" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="loc-lat">Latitude *</Label>
              <Input id="loc-lat" required type="number" step="any" value={form.latitude} onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))} placeholder="-17.803627" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="loc-lng">Longitude *</Label>
              <Input id="loc-lng" required type="number" step="any" value={form.longitude} onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))} placeholder="30.9283271" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="loc-radius">Allowed radius (metres) *</Label>
              <Input id="loc-radius" required type="number" min={1} value={form.radius_meters} onChange={(e) => setForm((f) => ({ ...f, radius_meters: e.target.value }))} />
            </div>
            <div className="space-y-2 lg:col-span-3">
              <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={form.temporary}
                  onChange={(e) => setForm((f) => ({ ...f, temporary: e.target.checked }))}
                  className="h-4 w-4 rounded border-border"
                />
                Temporary location (valid only for a date range, applies to all staff)
              </label>
            </div>
            {form.temporary && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="loc-from">Valid from</Label>
                  <Input id="loc-from" type="date" value={form.valid_from} onChange={(e) => setForm((f) => ({ ...f, valid_from: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="loc-to">Valid to</Label>
                  <Input id="loc-to" type="date" value={form.valid_to} onChange={(e) => setForm((f) => ({ ...f, valid_to: e.target.value }))} />
                </div>
              </>
            )}
            <div className="space-y-2 lg:col-span-3">
              <Label htmlFor="loc-notes">Notes</Label>
              <Input id="loc-notes" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Address or description" />
            </div>
          </div>
          <div className="mt-6 flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Check className="mr-2 h-4 w-4" /> {editing === "new" ? "Add location" : "Save changes"}
            </Button>
            <Button type="button" variant="outline" onClick={cancel}>
              <X className="mr-2 h-4 w-4" /> Cancel
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}</div>
      ) : (locations || []).length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No approved locations yet. Add one to enable geofenced clock-in.
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Coordinates</th>
                  <th className="px-4 py-3 font-semibold">Radius</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(locations || []).map((loc) => (
                  <tr key={loc.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{loc.name}</p>
                      {loc.notes && <p className="text-xs text-muted-foreground">{loc.notes}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {Number(loc.latitude).toFixed(6)}, {Number(loc.longitude).toFixed(6)}
                    </td>
                    <td className="px-4 py-3 text-foreground">{loc.radius_meters} m</td>
                    <td className="px-4 py-3">
                      {loc.temporary ? (
                        <span className="rounded-full border border-amber-200 bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                          Temporary · {String(loc.valid_from || "").slice(0, 10)} → {String(loc.valid_to || "").slice(0, 10)}
                        </span>
                      ) : (
                        <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">Permanent</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => startEdit(loc)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" aria-label="Edit location">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => remove(loc)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Remove location">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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

export default AttendancePage;

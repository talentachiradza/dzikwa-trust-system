import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Plus, TrendingDown, TrendingUp, CalendarCheck, GraduationCap, Laptop } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteEducation, educationLevelLabel, programmeEnrolled } from "@/lib/roles";
import { initials } from "@/lib/beneficiaries";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Edu4TalentModule from "@/components/edu4talent/Edu4TalentModule";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import ChartCard, {
  CHART_TEAL,
  CHART_TEAL_LIGHT,
  CHART_TICK,
  CHART_GRID,
  CHART_CURSOR,
  NoChartData,
  ChartFrame,
  lastMonths,
  monthKeyOf,
} from "@/components/ChartCard";

const BeneficiarySelect = ({ beneficiaries, value, onChange, placeholder = "Select beneficiary" }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {beneficiaries.map((b) => (
        <SelectItem key={b.id} value={b.id}>
          {b.full_name} · {b.beneficiary_id}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

const LevelList = ({ beneficiaries, attendance, academic, level, loading }) => {
  if (loading) {
    return <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>;
  }
  return (
    <div>
      <div className="mb-4 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{level} Education</p>
        <h3 className="mt-1 text-lg font-extrabold tracking-tight">{beneficiaries.length} children in {level.toLowerCase()}</h3>
      </div>
      {beneficiaries.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No children are recorded at the {level.toLowerCase()} level yet. Set a child's education level from their record.
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
          {beneficiaries.map((b) => {
            const att = attendance.filter((a) => a.beneficiary === b.id);
            const present = att.filter((a) => a.status === "present").length;
            const ac = academic.filter((r) => r.beneficiary === b.id);
            return (
              <li key={b.id}>
                <Link to={`/beneficiaries/${b.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50">
                  <Avatar className="h-9 w-9">
                    {b.photo && <AvatarImage src={pb.files.getURL(b, b.photo, { thumb: "200x200" })} alt={b.full_name} />}
                    <AvatarFallback className="bg-secondary text-xs font-bold text-secondary-foreground">{initials(b.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{b.full_name}</p>
                    <p className="truncate text-xs text-muted-foreground">{b.beneficiary_id} · {b.school || "No school"} · {b.grade || "—"}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-semibold text-foreground">{att.length ? `${Math.round((present / att.length) * 100)}%` : "—"}</p>
                    <p className="text-[11px] text-muted-foreground">{att.length} attendance · {ac.length} results</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const KpiCard = ({ label, value, caption, icon: Icon, highlight = false }) => (
  <div
    className={
      highlight
        ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground"
        : "kpi-card rounded-md border border-border bg-card p-5"
    }
  >
    <div className="flex items-center justify-between">
      <p
        className={
          highlight
            ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65"
            : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
        }
      >
        {label}
      </p>
      {Icon && (
        <Icon className={highlight ? "h-4 w-4 text-white/70" : "h-4 w-4 text-accent"} strokeWidth={1.8} />
      )}
    </div>
    <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
    {caption && (
      <p className={highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"}>
        {caption}
      </p>
    )}
  </div>
);

const EducationModule = ({ enrolled, allBeneficiaries }) => {
  const { user } = useAuth();
  const canWrite = canWriteEducation(user?.role);

  const [beneficiaries] = useState(enrolled);
  const [attendance, setAttendance] = useState([]);
  const [academic, setAcademic] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("attendance").getFullList({ sort: "-date", expand: "beneficiary" }),
      pb.collection("academic_results").getFullList({ sort: "-created", expand: "beneficiary" }),
    ])
      .then(([att, ac]) => {
        setAttendance(att);
        setAcademic(ac);
      })
      .catch(() => toast.error("Could not load education data."))
      .finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  // --- Overview computations ---
  const stats = useMemo(() => {
    const levels = { primary: 0, secondary: 0, higher: 0, unset: 0 };
    let ictCount = 0;
    for (const b of beneficiaries) {
      const lvl = b.education_level;
      if (levels[lvl] !== undefined) levels[lvl] += 1;
      else levels.unset += 1;
      if (b.ict_participation) ictCount += 1;
    }

    const now = new Date();
    const monthAtt = attendance.filter((a) => {
      const d = new Date(a.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const present = monthAtt.filter((a) => a.status === "present").length;
    const rate = monthAtt.length ? Math.round((present / monthAtt.length) * 100) : null;

    // Attendance rate trend — last 6 months, present % of marks that month.
    const months6 = lastMonths(6);
    const attendanceTrend = months6.map((m) => {
      const marks = attendance.filter((a) => monthKeyOf(a.date) === m.key);
      const pres = marks.filter((a) => a.status === "present").length;
      return {
        name: m.label,
        rate: marks.length ? Math.round((pres / marks.length) * 100) : null,
        marks: marks.length,
      };
    });
    const hasAttendanceHistory = attendance.length > 0;

    // Beneficiaries per education level — for the level bar chart.
    const levelData = [
      { name: "Primary", count: levels.primary },
      { name: "Secondary", count: levels.secondary },
      { name: "Advanced / Higher", count: levels.higher },
    ];
    const hasLevelData = levels.primary + levels.secondary + levels.higher > 0;

    return {
      total: beneficiaries.length,
      primary: levels.primary,
      secondary: levels.secondary,
      higher: levels.higher,
      unset: levels.unset,
      ict: ictCount,
      attendanceRate: rate,
      attendanceMarks: monthAtt.length,
      attendanceTrend,
      hasAttendanceHistory,
      levelData,
      hasLevelData,
    };
  }, [beneficiaries, attendance]);

  // --- Declining performance flags ---
  const declines = useMemo(() => {
    const byBeneficiary = {};
    for (const r of academic) {
      const bid = r.beneficiary;
      if (!byBeneficiary[bid]) byBeneficiary[bid] = { id: bid, name: r.expand?.beneficiary?.full_name, beneficiary_id: r.expand?.beneficiary?.beneficiary_id, terms: {} };
      const term = r.term;
      if (!byBeneficiary[bid].terms[term]) byBeneficiary[bid].terms[term] = { sum: 0, count: 0, created: r.created };
      const score = Number(r.score);
      if (!Number.isNaN(score)) byBeneficiary[bid].terms[term].sum += score;
      byBeneficiary[bid].terms[term].count += 1;
      if (r.created > byBeneficiary[bid].terms[term].created) byBeneficiary[bid].terms[term].created = r.created;
    }
    const flags = [];
    for (const b of Object.values(byBeneficiary)) {
      const terms = Object.entries(b.terms)
        .map(([name, t]) => ({ name, avg: t.count ? t.sum / t.count : 0, created: t.created }))
        .sort((a, z) => (a.created < z.created ? 1 : -1));
      if (terms.length < 2) continue;
      const latest = terms[0];
      const prev = terms[1];
      if (latest.avg < prev.avg) {
        flags.push({ ...b, latestTerm: latest.name, prevTerm: prev.name, latestAvg: latest.avg, prevAvg: prev.avg, delta: prev.avg - latest.avg });
      }
    }
    return flags.sort((a, z) => z.delta - a.delta);
  }, [academic]);

  // --- Attendance form ---
  const [attForm, setAttForm] = useState({ beneficiary: "", date: new Date().toISOString().slice(0, 10), status: "present", notes: "" });
  const [attSaving, setAttSaving] = useState(false);

  const submitAttendance = async (e) => {
    e.preventDefault();
    if (!attForm.beneficiary) return toast.error("Select a beneficiary first.");
    setAttSaving(true);
    try {
      const rec = await pb.collection("attendance").create({
        beneficiary: attForm.beneficiary,
        date: attForm.date,
        status: attForm.status,
        notes: attForm.notes,
      });
      const expanded = await pb.collection("attendance").getOne(rec.id, { expand: "beneficiary" });
      setAttendance((prev) => [expanded, ...prev]);
      toast.success("Attendance marked.");
      setAttForm((f) => ({ ...f, notes: "" }));
    } catch (err) {
      toast.error("Could not save attendance.");
    } finally {
      setAttSaving(false);
    }
  };

  // --- Academic form ---
  const [acForm, setAcForm] = useState({ beneficiary: "", term: "", subject: "", score: "", grade: "", notes: "" });
  const [acSaving, setAcSaving] = useState(false);

  const submitAcademic = async (e) => {
    e.preventDefault();
    if (!acForm.beneficiary) return toast.error("Select a beneficiary first.");
    if (!acForm.term.trim() || !acForm.subject.trim()) return toast.error("Term and subject are required.");
    setAcSaving(true);
    try {
      const rec = await pb.collection("academic_results").create({
        beneficiary: acForm.beneficiary,
        term: acForm.term.trim(),
        subject: acForm.subject.trim(),
        score: acForm.score === "" ? null : Number(acForm.score),
        grade: acForm.grade.trim(),
        notes: acForm.notes.trim(),
      });
      const expanded = await pb.collection("academic_results").getOne(rec.id, { expand: "beneficiary" });
      setAcademic((prev) => [expanded, ...prev]);
      toast.success("Academic result recorded.");
      setAcForm({ beneficiary: "", term: "", subject: "", score: "", grade: "", notes: "" });
    } catch (err) {
      toast.error("Could not save the result.");
    } finally {
      setAcSaving(false);
    }
  };

  return (
    <div className="mt-10">
      <div className="mb-6 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Education module</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Attendance, assessments & academic tracking</h2>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="primary">Primary</TabsTrigger>
          <TabsTrigger value="secondary">Secondary</TabsTrigger>
          <TabsTrigger value="advanced">Advanced / Higher</TabsTrigger>
          <TabsTrigger value="ict">ICT / Digital</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="academic">Academic results</TabsTrigger>
          <TabsTrigger value="edu4talent">Edu4Talent</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard label="Enrolled in Education" value={stats.total} caption="active + inactive" icon={GraduationCap} highlight />
                <KpiCard label="Primary" value={stats.primary} caption="children" />
                <KpiCard label="Secondary" value={stats.secondary} caption="children" />
                <KpiCard label="Higher / Tertiary" value={stats.higher} caption="children" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard
                  label="Attendance rate"
                  value={stats.attendanceRate === null ? "—" : `${stats.attendanceRate}%`}
                  caption={`${stats.attendanceMarks} marks this month`}
                  icon={CalendarCheck}
                />
                <KpiCard label="ICT / e-learning" value={stats.ict} caption="children participating" icon={Laptop} />
                <KpiCard label="Level not set" value={stats.unset} caption="records to update" />
                <KpiCard label="Performance flags" value={declines.length} caption="declined between terms" icon={TrendingDown} />
              </div>

              {/* Charts */}
              <div className="mt-8 grid gap-6 lg:grid-cols-2">
                <ChartCard
                  kicker="Attendance"
                  title="Attendance rate trend (last 6 months)"
                  subtitle="Present marks as a percentage of all marks logged each month."
                >
                  {!stats.hasAttendanceHistory ? (
                    <NoChartData label="No attendance marks yet — the trend will appear here once attendance is recorded." />
                  ) : (
                    <ChartFrame minWidth={420} height={260}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={stats.attendanceTrend} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                          <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <YAxis domain={[0, 100]} tick={CHART_TICK} axisLine={false} tickLine={false} unit="%" />
                          <Tooltip cursor={{ stroke: CHART_CURSOR }} formatter={(v) => (v === null ? "No marks" : `${v}%`)} />
                          <Line type="monotone" dataKey="rate" name="Attendance rate" stroke={CHART_TEAL} strokeWidth={2.5} dot={{ r: 3, fill: CHART_TEAL }} activeDot={{ r: 5 }} connectNulls />
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartFrame>
                  )}
                </ChartCard>

                <ChartCard
                  kicker="Enrolment"
                  title="Beneficiaries per education level"
                  subtitle="Number of enrolled children at each level of education."
                >
                  {!stats.hasLevelData ? (
                    <NoChartData label="No education levels set yet — assign a level from each child's record to populate this chart." />
                  ) : (
                    <ChartFrame minWidth={360} height={260}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.levelData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                          <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <Tooltip cursor={{ fill: CHART_CURSOR }} />
                          <Bar dataKey="count" name="Children" fill={CHART_TEAL_LIGHT} radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartFrame>
                  )}
                </ChartCard>
              </div>

              {/* Declining performance flags */}
              <div className="mt-8">
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Follow-up</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Declining academic performance</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Children whose average score dropped between their two most recent recorded terms.
                  </p>
                </div>
                {declines.length === 0 ? (
                  <div className="flex flex-col items-center rounded-md border border-dashed border-border bg-card p-8 text-center">
                    <TrendingUp className="mb-2 h-6 w-6 text-accent" strokeWidth={1.5} />
                    <p className="text-sm text-muted-foreground">No declines detected. Record results across two terms to surface flags here.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                    {declines.map((d) => (
                      <li key={d.id}>
                        <Link to={`/beneficiaries/${d.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                            <TrendingDown className="h-4 w-4" strokeWidth={2} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">{d.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {d.beneficiary_id} · {d.prevTerm} → {d.latestTerm}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-destructive">−{d.delta.toFixed(1)} pts</p>
                            <p className="text-xs text-muted-foreground">
                              {d.prevAvg.toFixed(0)}% → {d.latestAvg.toFixed(0)}%
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </TabsContent>

        {/* Attendance */}
        <TabsContent value="attendance" className="mt-6">
          {canWrite && (
            <form onSubmit={submitAttendance} className="mb-8 rounded-md border border-border bg-card p-6">
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Mark attendance</p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2 lg:col-span-2">
                  <Label>Beneficiary *</Label>
                  <BeneficiarySelect beneficiaries={beneficiaries} value={attForm.beneficiary} onChange={(v) => setAttForm((f) => ({ ...f, beneficiary: v }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="att-date">Date *</Label>
                  <Input id="att-date" type="date" required value={attForm.date} onChange={(e) => setAttForm((f) => ({ ...f, date: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Status *</Label>
                  <Select value={attForm.status} onValueChange={(v) => setAttForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="present">Present</SelectItem>
                      <SelectItem value="absent">Absent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-4">
                  <Label htmlFor="att-notes">Notes</Label>
                  <Input id="att-notes" value={attForm.notes} onChange={(e) => setAttForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Reason for absence, follow-up…" />
                </div>
              </div>
              <div className="mt-5">
                <Button type="submit" disabled={attSaving}>
                  {attSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Plus className="mr-2 h-4 w-4" /> Mark attendance
                </Button>
              </div>
            </form>
          )}

          <div className="mb-4 border-b border-border pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">History</p>
            <h3 className="mt-1 text-lg font-extrabold tracking-tight">Recent attendance marks</h3>
          </div>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : attendance.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No attendance recorded yet.
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Beneficiary</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {attendance.slice(0, 30).map((a) => (
                      <tr key={a.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3">
                          <Link to={`/beneficiaries/${a.beneficiary}`} className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              {a.expand?.beneficiary?.photo && (
                                <AvatarImage src={pb.files.getURL(a.expand.beneficiary, a.expand.beneficiary.photo, { thumb: "200x200" })} alt={a.expand.beneficiary.full_name} />
                              )}
                              <AvatarFallback className="bg-secondary text-[10px] font-bold text-secondary-foreground">
                                {initials(a.expand?.beneficiary?.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-semibold text-foreground hover:underline">{a.expand?.beneficiary?.full_name || "—"}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{formatDate(a.date)}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${a.status === "present" ? "bg-primary/10 text-primary border-primary/25" : "bg-destructive/10 text-destructive border-destructive/25"}`}>
                            {a.status === "present" ? "Present" : "Absent"}
                          </span>
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-muted-foreground">{a.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Academic results */}
        <TabsContent value="academic" className="mt-6">
          {canWrite && (
            <form onSubmit={submitAcademic} className="mb-8 rounded-md border border-border bg-card p-6">
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Record academic result</p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2 lg:col-span-2">
                  <Label>Beneficiary *</Label>
                  <BeneficiarySelect beneficiaries={beneficiaries} value={acForm.beneficiary} onChange={(v) => setAcForm((f) => ({ ...f, beneficiary: v }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ac-term">Term *</Label>
                  <Input id="ac-term" required value={acForm.term} onChange={(e) => setAcForm((f) => ({ ...f, term: e.target.value }))} placeholder="e.g. 2025 T2" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ac-subject">Subject *</Label>
                  <Input id="ac-subject" required value={acForm.subject} onChange={(e) => setAcForm((f) => ({ ...f, subject: e.target.value }))} placeholder="e.g. Mathematics" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ac-score">Score (%)</Label>
                  <Input id="ac-score" type="number" min="0" max="100" value={acForm.score} onChange={(e) => setAcForm((f) => ({ ...f, score: e.target.value }))} placeholder="0 – 100" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ac-grade">Grade</Label>
                  <Input id="ac-grade" value={acForm.grade} onChange={(e) => setAcForm((f) => ({ ...f, grade: e.target.value }))} placeholder="e.g. A, B, C" />
                </div>
                <div className="space-y-2 lg:col-span-3">
                  <Label htmlFor="ac-notes">Notes</Label>
                  <Input id="ac-notes" value={acForm.notes} onChange={(e) => setAcForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Context, teacher feedback…" />
                </div>
              </div>
              <div className="mt-5">
                <Button type="submit" disabled={acSaving}>
                  {acSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Plus className="mr-2 h-4 w-4" /> Save result
                </Button>
              </div>
            </form>
          )}

          <div className="mb-4 border-b border-border pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Records</p>
            <h3 className="mt-1 text-lg font-extrabold tracking-tight">Academic results by term</h3>
          </div>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : academic.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No academic results recorded yet.
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Beneficiary</th>
                      <th className="px-4 py-3 font-semibold">Term</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Score</th>
                      <th className="px-4 py-3 font-semibold">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {academic.map((r) => (
                      <tr key={r.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3">
                          <Link to={`/beneficiaries/${r.beneficiary}`} className="font-semibold text-foreground hover:underline">
                            {r.expand?.beneficiary?.full_name || "—"}
                          </Link>
                          <p className="font-mono text-[11px] text-muted-foreground">{r.expand?.beneficiary?.beneficiary_id}</p>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{r.term}</td>
                        <td className="px-4 py-3">{r.subject}</td>
                        <td className="px-4 py-3 font-semibold">{r.score != null && r.score !== "" ? `${r.score}%` : "—"}</td>
                        <td className="px-4 py-3">{r.grade || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Primary Education */}
        <TabsContent value="primary" className="mt-6">
          <LevelList beneficiaries={beneficiaries.filter((b) => b.education_level === "primary")} attendance={attendance} academic={academic} level="Primary" loading={loading} />
        </TabsContent>

        {/* Secondary Education */}
        <TabsContent value="secondary" className="mt-6">
          <LevelList beneficiaries={beneficiaries.filter((b) => b.education_level === "secondary")} attendance={attendance} academic={academic} level="Secondary" loading={loading} />
        </TabsContent>

        {/* Advanced / Higher */}
        <TabsContent value="advanced" className="mt-6">
          <LevelList beneficiaries={beneficiaries.filter((b) => b.education_level === "higher")} attendance={attendance} academic={academic} level="Advanced / Higher" loading={loading} />
        </TabsContent>

        {/* ICT / Digital Literacy / E-Learning */}
        <TabsContent value="ict" className="mt-6">
          <div className="mb-4 border-b border-border pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">ICT / Digital Literacy / E-Learning</p>
            <h3 className="mt-1 text-lg font-extrabold tracking-tight">Children participating in ICT &amp; e-learning</h3>
          </div>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : beneficiaries.filter((b) => b.ict_participation).length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No children are flagged for ICT / e-learning participation yet. Toggle it from a beneficiary's record.
            </div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
              {beneficiaries.filter((b) => b.ict_participation).map((b) => (
                <li key={b.id}>
                  <Link to={`/beneficiaries/${b.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50">
                    <Avatar className="h-9 w-9">
                      {b.photo && <AvatarImage src={pb.files.getURL(b, b.photo, { thumb: "200x200" })} alt={b.full_name} />}
                      <AvatarFallback className="bg-secondary text-xs font-bold text-secondary-foreground">{initials(b.full_name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{b.full_name}</p>
                      <p className="truncate text-xs text-muted-foreground">{b.beneficiary_id} · {b.school || "No school"} · {educationLevelLabel(b.education_level)}</p>
                    </div>
                    {b.ict_notes && <p className="hidden max-w-[260px] truncate text-xs text-muted-foreground sm:block">{b.ict_notes}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        {/* Edu4Talent (migrated from top-level into Education) */}
        <TabsContent value="edu4talent" className="mt-6">
          <Edu4TalentModule enrolled={(allBeneficiaries || beneficiaries).filter((b) => programmeEnrolled(b, "edu4talent"))} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EducationModule;

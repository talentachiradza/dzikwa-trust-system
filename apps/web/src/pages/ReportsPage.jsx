import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import {
  Users,
  GraduationCap,
  HeartPulse,
  Wallet,
  TreePine,
  FolderKanban,
  ArrowRight,
  ArrowDown,
  Printer,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  PROGRAMMES,
  programmeOptionLabel,
  programmeEnrolled,
  canViewHealthcare,
  canViewDonorReport,
  canViewFinance,
  roleLabel,
} from "@/lib/roles";
import { formatCurrency, formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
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

const TEAL = "#06636B";
const TEAL_LIGHT = "#0A8A90";
const SLATE = "#94a3b8";
const AMBER = "#b45309";
const RED = "#b91c1c";
const GREEN = "#15803d";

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
        <Icon
          className={highlight ? "h-4 w-4 text-white/70" : "h-4 w-4 text-accent"}
          strokeWidth={1.8}
        />
      )}
    </div>
    <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
    {caption && (
      <p
        className={
          highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"
        }
      >
        {caption}
      </p>
    )}
  </div>
);

const PROJECT_STATUS_META = {
  on_track: { label: "On track", color: GREEN },
  needs_attention: { label: "Needs attention", color: AMBER },
  delayed: { label: "Delayed", color: RED },
  completed: { label: "Completed", color: SLATE },
};

// Activity sources for the donor-report "activities delivered / beneficiaries
// reached" flow. Each entry maps a collection to its programme and the field
// that carries the reach count (if any).
const ACTIVITY_SOURCES = [
  { collection: "attendance", programme: "education", reachField: null, countAsActivity: true },
  { collection: "mentoring_sessions", programme: "education", reachField: null, countAsActivity: true },
  { collection: "training_records", programme: "education", reachField: null, countAsActivity: true },
  { collection: "opportunity_history", programme: "education", reachField: null, countAsActivity: true },
  { collection: "healthcare_activities", programme: "wellbeing", reachField: "beneficiaries_reached", restricted: true },
  { collection: "girls_empowerment_sessions", programme: "wellbeing", reachField: "participants" },
  { collection: "performing_arts_sessions", programme: "arts_sports", reachField: "participants" },
  { collection: "sports_activities", programme: "arts_sports", reachField: "participants" },
  { collection: "field_trips", programme: "arts_sports", reachField: "participants" },
  { collection: "nutrition_activities", programme: "nutrition", reachField: "beneficiaries_reached" },
  { collection: "reforestation_events", programme: "refosec", reachField: "participants" },
  { collection: "agriculture_projects", programme: "refosec", reachField: "participants" },
  { collection: "livestock_records", programme: "refosec", reachField: "beneficiaries_involved" },
];

const ReportsPage = () => {
  const { user } = useAuth();
  const role = user?.role;
  const showDonorReport = canViewDonorReport(role);

  const [data, setData] = useState({
    beneficiaries: [],
    attendance: [],
    academic: [],
    nutrition: [],
    healthcare: [],
    girls: [],
    arts: [],
    mentoring: [],
    training: [],
    oppHistory: [],
    reforestation: [],
    agriculture: [],
    livestock: [],
    sports: [],
    trips: [],
    donations: [],
    projects: [],
    budgets: [],
    expenditures: [],
    indicators: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const set = (key) => (rows) => !cancelled && setData((d) => ({ ...d, [key]: rows }));
    const safe = (key, p) => p.then(set(key)).catch(() => set(key)([]));

    const reqs = [
      safe("beneficiaries", pb.collection("beneficiaries").getFullList({ sort: "-created" })),
      safe("attendance", pb.collection("attendance").getFullList({ sort: "-date" })),
      safe("academic", pb.collection("academic_results").getFullList({ sort: "-created" })),
      safe("nutrition", pb.collection("nutrition_activities").getFullList({ sort: "-date" })),
      safe("girls", pb.collection("girls_empowerment_sessions").getFullList({ sort: "-date" })),
      safe("arts", pb.collection("performing_arts_sessions").getFullList({ sort: "-date" })),
      safe("mentoring", pb.collection("mentoring_sessions").getFullList({ sort: "-date" })),
      safe("training", pb.collection("training_records").getFullList({ sort: "-date" })),
      safe("oppHistory", pb.collection("opportunity_history").getFullList({ sort: "-date" })),
      safe("reforestation", pb.collection("reforestation_events").getFullList({ sort: "-date" })),
      safe("agriculture", pb.collection("agriculture_projects").getFullList({ sort: "-date" })),
      safe("livestock", pb.collection("livestock_records").getFullList({ sort: "-date" })),
      safe("sports", pb.collection("sports_activities").getFullList({ sort: "-date" })),
      safe("trips", pb.collection("field_trips").getFullList({ sort: "-date" })),
      safe("donations", pb.collection("donations").getFullList({ sort: "-date", expand: "donor" })),
      safe("projects", pb.collection("projects").getFullList({ sort: "project_name" })),
      safe("budgets", pb.collection("budgets").getFullList({ sort: "-created" })),
      safe("expenditures", pb.collection("expenditures").getFullList({ sort: "-date" })),
      safe("indicators", pb.collection("indicators").getFullList({ sort: "programme" })),
    ];
    if (canViewHealthcare(role)) {
      safe("healthcare", pb.collection("healthcare_activities").getFullList({ sort: "-date" }));
    }
    Promise.all(reqs)
      .then(() => { if (!cancelled) setError(""); })
      .catch(() => { if (!cancelled) setError("Could not load some report data."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [role]);

  // ---- Executive Dashboard aggregations ----
  const exec = useMemo(() => {
    const active = data.beneficiaries.filter((b) => b.status === "active");
    const perProgramme = PROGRAMMES.map((p) => ({
      name: p.name,
      count: active.filter((b) => programmeEnrolled(b, p.id)).length,
    }));

    const now = new Date();
    const inMonth = (d) => {
      if (!d) return false;
      const dt = new Date(d);
      return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
    };
    const inYear = (d) => {
      if (!d) return false;
      const dt = new Date(d);
      return dt.getFullYear() === now.getFullYear();
    };

    const monthAtt = data.attendance.filter((a) => inMonth(a.date));
    const present = monthAtt.filter((a) => a.status === "present").length;
    const attRate = monthAtt.length ? Math.round((present / monthAtt.length) * 100) : null;

    const wellbeingMonth =
      data.girls.filter((g) => inMonth(g.date)).length +
      (canViewHealthcare(role) ? data.healthcare.filter((h) => inMonth(h.date)).length : 0);

    const treesPlanted = data.reforestation.reduce((acc, r) => acc + (Number(r.trees_planted) || 0), 0);
    const treesSurviving = data.reforestation.reduce((acc, r) => acc + (Number(r.trees_surviving) || 0), 0);
    const survivalRate = treesPlanted ? Math.round((treesSurviving / treesPlanted) * 100) : null;

    const yearDonations = data.donations.filter((d) => inYear(d.date));
    const totalDonationsYear = yearDonations.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);

    const activeProjects = data.projects.filter((p) => p.status === "on_track" || p.status === "needs_attention").length;
    const delayedProjects = data.projects.filter((p) => p.status === "delayed").length;
    const completedProjects = data.projects.filter((p) => p.status === "completed").length;

    const projectsByStatus = Object.keys(PROJECT_STATUS_META).map((k) => ({
      name: PROJECT_STATUS_META[k].label,
      value: data.projects.filter((p) => p.status === k).length,
      color: PROJECT_STATUS_META[k].color,
    })).filter((s) => s.value > 0);

    // donations by month — rolling last 12 months from current month
    const months12 = lastMonths(12);
    const donationsByMonth = months12.map((m) => ({
      name: m.label,
      amount: data.donations
        .filter((d) => monthKeyOf(d.date) === m.key)
        .reduce((acc, d) => acc + (Number(d.amount) || 0), 0),
    }));

    // total beneficiaries over time — cumulative count by enrollment month,
    // rolling last 12 months. Uses enrollment_date when present, falls back
    // to the record creation date.
    const benEnrolled = (b) => monthKeyOf(b.enrollment_date || b.created);
    const beneficiariesOverTime = months12.map((m, idx) => {
      const cumulative = data.beneficiaries.filter((b) => {
        const k = benEnrolled(b);
        return k && k <= m.key;
      }).length;
      // month-over-month new enrollments for context
      const newThisMonth = data.beneficiaries.filter((b) => benEnrolled(b) === m.key).length;
      return { name: m.label, total: cumulative, new: newThisMonth };
    });
    const hasEnrollmentDates = data.beneficiaries.some((b) => b.enrollment_date || b.created);

    // ---- Finance summary (only populated for finance roles; server rules
    // return empty arrays for everyone else) ----
    const totalBudget = data.budgets.reduce((acc, b) => acc + (Number(b.total_amount) || 0), 0);
    const totalSpent = data.expenditures.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const overBudgetIds = new Set();
    for (const b of data.budgets) {
      const spent = data.expenditures
        .filter((e) => e.project === b.project)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      if (spent > (Number(b.total_amount) || 0)) overBudgetIds.add(b.project);
    }

    // ---- M&E summary: on-track vs behind indicators ----
    const meCtx = {
      attendance: data.attendance,
      academic: data.academic,
      nutrition: data.nutrition,
      healthcare: data.healthcare,
      girls: data.girls,
      arts: data.arts,
      mentoring: data.mentoring,
      training: data.training,
      oppHistory: data.oppHistory,
      reforestation: data.reforestation,
    };
    const avgArr = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const meActual = (ind) => {
      switch (ind.data_source) {
        case "attendance_present_count":
          return meCtx.attendance.filter((a) => a.status === "present").length;
        case "attendance_rate": {
          const t = meCtx.attendance.length;
          return t ? Math.round((meCtx.attendance.filter((a) => a.status === "present").length / t) * 100) : null;
        }
        case "trees_planted":
          return meCtx.reforestation.reduce((acc, r) => acc + (Number(r.trees_planted) || 0), 0);
        case "trees_surviving":
          return meCtx.reforestation.reduce((acc, r) => acc + (Number(r.trees_surviving) || 0), 0);
        case "nutrition_reached":
          return meCtx.nutrition.reduce((acc, n) => acc + (Number(n.beneficiaries_reached) || 0), 0);
        case "placements_count":
          return meCtx.oppHistory.filter((h) => h.outcome === "placed" || h.outcome === "completed").length;
        case "mentoring_sessions_count":
          return meCtx.mentoring.length;
        case "training_completed_count":
          return meCtx.training.filter((t) => t.status === "completed").length;
        case "healthcare_activities_count":
          return meCtx.healthcare.length;
        case "academic_improved_count": {
          const byBen = {};
          for (const r of meCtx.academic) {
            const id = r.beneficiary;
            (byBen[id] = byBen[id] || {})[r.term] = (byBen[id][r.term] || []).concat([Number(r.score) || 0]);
          }
          let count = 0;
          for (const id of Object.keys(byBen)) {
            const terms = Object.keys(byBen[id]).sort();
            if (terms.length < 2) continue;
            if (avgArr(byBen[id][terms[terms.length - 1]]) > avgArr(byBen[id][terms[terms.length - 2]])) count += 1;
          }
          return count;
        }
        case "manual":
          return Number(ind.manual_actual) || 0;
        default:
          return null;
      }
    };
    let meOnTrack = 0;
    let meBehind = 0;
    let meTotal = 0;
    for (const ind of data.indicators) {
      const actual = meActual(ind);
      const target = Number(ind.target_value) || 0;
      if (actual === null || actual === undefined || target <= 0) continue;
      meTotal += 1;
      if (actual >= target) meOnTrack += 1;
      else meBehind += 1;
    }

    return {
      activeCount: active.length,
      totalBeneficiaries: data.beneficiaries.length,
      perProgramme,
      attRate,
      attMarks: monthAtt.length,
      wellbeingMonth,
      treesPlanted,
      treesSurviving,
      survivalRate,
      totalDonationsYear,
      donationCountYear: yearDonations.length,
      activeProjects,
      delayedProjects,
      completedProjects,
      totalProjects: data.projects.length,
      projectsByStatus,
      donationsByMonth,
      beneficiariesOverTime,
      hasEnrollmentDates,
      totalBudget,
      totalSpent,
      overBudgetCount: overBudgetIds.size,
      meTotal,
      meOnTrack,
      meBehind,
    };
  }, [data, role]);

  // ---- Donor Report filters + aggregations ----
  const thisYear = new Date().getFullYear();
  const [fromDate, setFromDate] = useState(`${thisYear}-01-01`);
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportProgramme, setReportProgramme] = useState("all");

  const donor = useMemo(() => {
    const from = fromDate ? new Date(fromDate + "T00:00:00") : null;
    const to = toDate ? new Date(toDate + "T23:59:59") : null;
    const inRange = (d) => {
      if (!d) return false;
      const dt = new Date(d);
      if (from && dt < from) return false;
      if (to && dt > to) return false;
      return true;
    };

    const programmeMatch = (p) => reportProgramme === "all" || p === reportProgramme;

    // Funding received — donations in range, optionally filtered by programme.
    // "unrestricted" donations count toward "all" only.
    const donationsInRange = data.donations.filter((d) => inRange(d.date) && programmeMatch(d.programme));
    const fundingReceived = donationsInRange.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);

    // Activities delivered + beneficiaries reached across activity sources.
    let activitiesDelivered = 0;
    let beneficiariesReached = 0;
    const perProgrammeBreakdown = {};
    PROGRAMMES.forEach((p) => {
      perProgrammeBreakdown[p.id] = { name: p.name, funding: 0, activities: 0, reached: 0 };
    });

    // funding per programme
    for (const d of donationsInRange) {
      const key = d.programme;
      if (perProgrammeBreakdown[key]) perProgrammeBreakdown[key].funding += Number(d.amount) || 0;
    }

    const sourceData = {
      attendance: data.attendance,
      nutrition_activities: data.nutrition,
      healthcare_activities: data.healthcare,
      girls_empowerment_sessions: data.girls,
      performing_arts_sessions: data.arts,
      sports_activities: data.sports,
      field_trips: data.trips,
      mentoring_sessions: data.mentoring,
      training_records: data.training,
      opportunity_history: data.oppHistory,
      reforestation_events: data.reforestation,
      agriculture_projects: data.agriculture,
      livestock_records: data.livestock,
    };

    for (const src of ACTIVITY_SOURCES) {
      if (src.restricted && !canViewHealthcare(role)) continue;
      if (!programmeMatch(src.programme)) continue;
      const rows = (sourceData[src.collection] || []).filter((r) => inRange(r.date));
      activitiesDelivered += rows.length;
      const reached = src.reachField
        ? rows.reduce((acc, r) => acc + (Number(r[src.reachField]) || 0), 0)
        : rows.length; // no count field → each record represents one beneficiary
      beneficiariesReached += reached;
      if (perProgrammeBreakdown[src.programme]) {
        perProgrammeBreakdown[src.programme].activities += rows.length;
        perProgrammeBreakdown[src.programme].reached += reached;
      }
    }

    return {
      fundingReceived,
      donationCount: donationsInRange.length,
      activitiesDelivered,
      beneficiariesReached,
      breakdown: Object.values(perProgrammeBreakdown),
    };
  }, [data, fromDate, toDate, reportProgramme, role]);

  const handleExportPdf = () => {
    toast.success("Opening the print dialog — choose “Save as PDF” to export.");
    setTimeout(() => window.print(), 300);
  };

  const firstName = (user?.name || "").split(" ")[0] || "there";

  return (
    <div>
      <Helmet>
        <title>Reports &amp; Dashboards — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="Executive dashboard and donor report for Dzikwa Trust — beneficiaries, programmes, donations, projects and impact at a glance."
        />
      </Helmet>

      <PageHeader
        kicker={`Reports & Dashboards · ${roleLabel(role)}`}
        title="Reports & Dashboards"
        description={
          role === "board"
            ? `${firstName}, here is the read-only executive overview of Dzikwa Trust across all four programmes.`
            : "An executive overview across all four programmes, plus a filterable donor report that traces funding to activities to beneficiaries reached."
        }
      />

      {error && (
        <p className="no-print mb-6 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Tabs defaultValue="executive">
        <TabsList className="no-print flex-wrap">
          <TabsTrigger value="executive">Executive Dashboard</TabsTrigger>
          {showDonorReport && <TabsTrigger value="donor">Donor Report</TabsTrigger>}
        </TabsList>

        {/* ---------- Executive Dashboard ---------- */}
        <TabsContent value="executive" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-md" />
              ))}
            </div>
          ) : (
            <div className="space-y-10">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard
                  label="Active beneficiaries"
                  value={exec.activeCount}
                  caption={`${exec.totalBeneficiaries} total in registry`}
                  icon={Users}
                  highlight
                />
                <KpiCard
                  label="Education attendance"
                  value={exec.attRate === null ? "—" : `${exec.attRate}%`}
                  caption={`${exec.attMarks} marks this month`}
                  icon={GraduationCap}
                />
                <KpiCard
                  label="Wellbeing activities"
                  value={exec.wellbeingMonth}
                  caption="nutrition, healthcare, girls & arts this month"
                  icon={HeartPulse}
                />
                <KpiCard
                  label="Donations this year"
                  value={formatCurrency(exec.totalDonationsYear)}
                  caption={`${exec.donationCountYear} donations received`}
                  icon={Wallet}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard
                  label="Trees planted"
                  value={exec.treesPlanted}
                  caption="all reforestation events"
                  icon={TreePine}
                />
                <KpiCard
                  label="Trees surviving"
                  value={exec.treesSurviving}
                  caption={exec.survivalRate === null ? "no survival data yet" : `${exec.survivalRate}% survival rate`}
                  icon={TreePine}
                />
                <KpiCard
                  label="Active projects"
                  value={exec.activeProjects}
                  caption="on track or needs attention"
                  icon={FolderKanban}
                />
                <KpiCard
                  label="Delayed projects"
                  value={exec.delayedProjects}
                  caption={`${exec.completedProjects} completed · ${exec.totalProjects} total`}
                  icon={FolderKanban}
                />
              </div>

              {/* Charts */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-md border border-border bg-card p-6">
                  <div className="mb-4 border-b border-border pb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Beneficiaries
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">
                      Active children per programme
                    </h3>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={exec.perProgramme} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(187 14% 85%)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: "hsl(187 10% 42%)" }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "hsl(187 10% 42%)" }} axisLine={false} tickLine={false} />
                        <Tooltip cursor={{ fill: "hsl(183 28% 92%)" }} />
                        <Bar dataKey="count" name="Active children" fill={TEAL} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className="rounded-md border border-border bg-card p-6">
                  <div className="mb-4 border-b border-border pb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Projects
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">Projects by status</h3>
                  </div>
                  {exec.projectsByStatus.length === 0 ? (
                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                      No projects on record.
                    </div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={exec.projectsByStatus}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={85}
                            paddingAngle={2}
                          >
                            {exec.projectsByStatus.map((s) => (
                              <Cell key={s.name} fill={s.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>

                <section className="rounded-md border border-border bg-card p-6 lg:col-span-2">
                  <div className="mb-4 border-b border-border pb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Registry growth
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">
                      Total beneficiaries over time (last 12 months)
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Cumulative count of enrolled children, month by month, based on enrollment dates.
                    </p>
                  </div>
                  {!exec.hasEnrollmentDates ? (
                    <NoChartData label="No beneficiaries with enrollment dates yet — the growth trend will appear here once children are enrolled." />
                  ) : (
                    <ChartFrame minWidth={560} height={280}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={exec.beneficiariesOverTime} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                          <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <Tooltip cursor={{ stroke: CHART_CURSOR }} />
                          <Line type="monotone" dataKey="total" name="Total beneficiaries" stroke={CHART_TEAL} strokeWidth={2.5} dot={{ r: 3, fill: CHART_TEAL }} activeDot={{ r: 5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartFrame>
                  )}
                </section>

                <section className="rounded-md border border-border bg-card p-6 lg:col-span-2">
                  <div className="mb-4 border-b border-border pb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Funding
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">
                      Donations received by month (last 12 months)
                    </h3>
                  </div>
                  <ChartFrame minWidth={560} height={280}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={exec.donationsByMonth} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                        <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} />
                        <YAxis tick={CHART_TICK} axisLine={false} tickLine={false} />
                        <Tooltip cursor={{ fill: CHART_CURSOR }} formatter={(v) => formatCurrency(v)} />
                        <Bar dataKey="amount" name="Donations" fill={CHART_TEAL_LIGHT} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartFrame>
                </section>
              </div>

              {/* Finance & M&E summary widgets */}
              <div className="grid gap-6 lg:grid-cols-2">
                {canViewFinance(role) ? (
                  <section className="rounded-md border border-border bg-card p-6">
                    <div className="mb-4 border-b border-border pb-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Finance</p>
                      <h3 className="mt-1 text-lg font-extrabold tracking-tight">Budget &amp; spend summary</h3>
                    </div>
                    <div className="kpi-mini-grid grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-2xl font-black tracking-tight">{formatCurrency(exec.totalBudget)}</p>
                        <p className="text-[11px] text-muted-foreground">Total budget</p>
                      </div>
                      <div>
                        <p className="text-2xl font-black tracking-tight">{formatCurrency(exec.totalSpent)}</p>
                        <p className="text-[11px] text-muted-foreground">Total spent</p>
                      </div>
                      <div>
                        <p className={`text-2xl font-black tracking-tight ${exec.overBudgetCount > 0 ? "text-destructive" : ""}`}>{exec.overBudgetCount}</p>
                        <p className="text-[11px] text-muted-foreground">Over-budget projects</p>
                      </div>
                    </div>
                  </section>
                ) : (
                  <section className="rounded-md border border-dashed border-border bg-card/50 p-6">
                    <div className="flex items-center gap-2 text-accent">
                      <Wallet className="h-5 w-5" strokeWidth={1.8} />
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">Finance</p>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Detailed budgets and expenditure are restricted to Finance Staff, Admin and Executive Management.
                    </p>
                  </section>
                )}

                <section className="rounded-md border border-border bg-card p-6">
                  <div className="mb-4 border-b border-border pb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Monitoring &amp; Evaluation</p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">Indicators at a glance</h3>
                  </div>
                  {exec.meTotal === 0 ? (
                    <p className="text-sm text-muted-foreground">No indicators with targets defined yet.</p>
                  ) : (
                    <div className="kpi-mini-grid grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-2xl font-black tracking-tight text-primary">{exec.meOnTrack}</p>
                        <p className="text-[11px] text-muted-foreground">On track</p>
                      </div>
                      <div>
                        <p className="text-2xl font-black tracking-tight text-amber-600">{exec.meBehind}</p>
                        <p className="text-[11px] text-muted-foreground">Behind target</p>
                      </div>
                      <div>
                        <p className="text-2xl font-black tracking-tight">{exec.meTotal}</p>
                        <p className="text-[11px] text-muted-foreground">Total indicators</p>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* Programme summary table */}
              <section className="overflow-hidden rounded-md border border-border bg-card">
                <div className="border-b border-border px-5 py-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                    Programme summary
                  </p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">At a glance</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        <th className="px-5 py-3 font-semibold">Programme</th>
                        <th className="px-5 py-3 font-semibold">Active children</th>
                        <th className="px-5 py-3 font-semibold">Trees planted</th>
                        <th className="px-5 py-3 font-semibold">Trees surviving</th>
                        <th className="px-5 py-3 font-semibold">Projects</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {PROGRAMMES.map((p) => {
                        const count = exec.perProgramme.find((x) => x.name === p.name)?.count || 0;
                        const trees = p.id === "refosec" ? exec.treesPlanted : "—";
                        const surviving = p.id === "refosec" ? exec.treesSurviving : "—";
                        const projects = data.projects.filter((pr) => pr.programme === p.id).length;
                        return (
                          <tr key={p.id} className="hover:bg-muted/40">
                            <td className="px-5 py-3 font-semibold text-foreground">{p.name}</td>
                            <td className="px-5 py-3">{count}</td>
                            <td className="px-5 py-3">{trees}</td>
                            <td className="px-5 py-3">{surviving}</td>
                            <td className="px-5 py-3">{projects}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </TabsContent>

        {/* ---------- Donor Report ---------- */}
        {showDonorReport && (
          <TabsContent value="donor" className="mt-6">
            {/* Filters — hidden in print */}
            <div className="no-print mb-8 rounded-md border border-border bg-card p-6">
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                Filter the donor report
              </p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="dr-from">From date</Label>
                  <Input id="dr-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dr-to">To date</Label>
                  <Input id="dr-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Programme</Label>
                  <Select value={reportProgramme} onValueChange={setReportProgramme}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All programmes</SelectItem>
                      <SelectItem value="education">Education</SelectItem>
                      <SelectItem value="wellbeing">Wellbeing</SelectItem>
                      <SelectItem value="arts_sports">Arts &amp; Sports</SelectItem>
                      <SelectItem value="nutrition">Nutrition — Dzikwa Kitchen</SelectItem>
                      <SelectItem value="refosec">RefoSec</SelectItem>
                      <SelectItem value="unrestricted">Unrestricted</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button type="button" onClick={handleExportPdf} className="w-full">
                    <Printer className="mr-2 h-4 w-4" /> Export as PDF
                  </Button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-md" />
                ))}
              </div>
            ) : (
              <div className="print-area space-y-8">
                {/* Print-only report header */}
                <div className="hidden print:block mb-6 border-b border-black pb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gray-600">
                    Dzikwa Trust · Donor Report
                  </p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight">
                    {reportProgramme === "all" ? "All programmes" : programmeOptionLabel(reportProgramme)}
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    {formatDate(fromDate)} — {formatDate(toDate)} · Generated {formatDate(new Date())}
                  </p>
                </div>

                {/* Visual flow: Funding → Activities → Beneficiaries */}
                <section>
                  <div className="mb-4 border-b border-border pb-3 no-print">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Impact flow
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">
                      Funding received → Activities delivered → Beneficiaries reached
                    </h3>
                  </div>
                  <div className="grid items-stretch gap-4 md:grid-cols-3">
                    {/* Funding */}
                    <div className="kpi-card rounded-md bg-primary p-6 text-primary-foreground">
                      <div className="flex items-center gap-2">
                        <Wallet className="h-5 w-5 text-white/70" strokeWidth={1.8} />
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65">
                          Funding received
                        </p>
                      </div>
                      <p className="mt-3 text-3xl font-black tracking-tight">
                        {formatCurrency(donor.fundingReceived)}
                      </p>
                      <p className="mt-1 text-xs text-white/70">
                        {donor.donationCount} donations in range
                      </p>
                    </div>

                    {/* Arrow + Activities */}
                    <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
                      <div className="flex items-center justify-center text-accent md:hidden">
                        <ArrowDown className="h-6 w-6" />
                      </div>
                      <div className="hidden items-center justify-center text-accent md:flex">
                        <ArrowRight className="h-8 w-8" />
                      </div>
                      <div className="kpi-card flex-1 rounded-md border border-border bg-card p-6">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-5 w-5 text-accent" strokeWidth={1.8} />
                          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                            Activities delivered
                          </p>
                        </div>
                        <p className="mt-3 text-3xl font-black tracking-tight">{donor.activitiesDelivered}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          sessions, events & records logged
                        </p>
                      </div>
                    </div>

                    {/* Arrow + Beneficiaries */}
                    <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
                      <div className="flex items-center justify-center text-accent md:hidden">
                        <ArrowDown className="h-6 w-6" />
                      </div>
                      <div className="hidden items-center justify-center text-accent md:flex">
                        <ArrowRight className="h-8 w-8" />
                      </div>
                      <div className="kpi-card flex-1 rounded-md border border-border bg-card p-6">
                        <div className="flex items-center gap-2">
                          <Users className="h-5 w-5 text-accent" strokeWidth={1.8} />
                          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                            Beneficiaries reached
                          </p>
                        </div>
                        <p className="mt-3 text-3xl font-black tracking-tight">{donor.beneficiariesReached}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          children & community members
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Per-programme breakdown */}
                <section className="overflow-hidden rounded-md border border-border bg-card">
                  <div className="border-b border-border px-5 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Breakdown by programme
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">
                      {reportProgramme === "all" ? "All programmes" : programmeOptionLabel(reportProgramme)} ·{" "}
                      {formatDate(fromDate)} — {formatDate(toDate)}
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                          <th className="px-5 py-3 font-semibold">Programme</th>
                          <th className="px-5 py-3 font-semibold">Funding received</th>
                          <th className="px-5 py-3 font-semibold">Activities delivered</th>
                          <th className="px-5 py-3 font-semibold">Beneficiaries reached</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {donor.breakdown.map((row) => (
                          <tr key={row.name} className="hover:bg-muted/40">
                            <td className="px-5 py-3 font-semibold text-foreground">{row.name}</td>
                            <td className="px-5 py-3 font-bold text-foreground">{formatCurrency(row.funding)}</td>
                            <td className="px-5 py-3">{row.activities}</td>
                            <td className="px-5 py-3">{row.reached}</td>
                          </tr>
                        ))}
                        <tr className="border-t-2 border-border bg-muted/30 font-bold">
                          <td className="px-5 py-3 text-foreground">Total</td>
                          <td className="px-5 py-3 text-foreground">{formatCurrency(donor.fundingReceived)}</td>
                          <td className="px-5 py-3 text-foreground">{donor.activitiesDelivered}</td>
                          <td className="px-5 py-3 text-foreground">{donor.beneficiariesReached}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Donations list */}
                <section className="overflow-hidden rounded-md border border-border bg-card">
                  <div className="border-b border-border px-5 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                      Donations in range
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">
                      {donor.donationCount} donations
                    </h3>
                  </div>
                  {donor.donationCount === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                      No donations fall within the selected range and programme.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                            <th className="px-5 py-3 font-semibold">Donor</th>
                            <th className="px-5 py-3 font-semibold">Amount</th>
                            <th className="px-5 py-3 font-semibold">Date</th>
                            <th className="px-5 py-3 font-semibold">Programme</th>
                            <th className="px-5 py-3 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {data.donations
                            .filter((d) => {
                              const from = fromDate ? new Date(fromDate + "T00:00:00") : null;
                              const to = toDate ? new Date(toDate + "T23:59:59") : null;
                              if (!d.date) return false;
                              const dt = new Date(d.date);
                              if (from && dt < from) return false;
                              if (to && dt > to) return false;
                              return reportProgramme === "all" || d.programme === reportProgramme;
                            })
                            .map((d) => (
                              <tr key={d.id} className="hover:bg-muted/40">
                                <td className="px-5 py-3 font-semibold text-foreground">
                                  {d.expand?.donor?.donor_name || "—"}
                                </td>
                                <td className="px-5 py-3 font-bold text-foreground">
                                  {formatCurrency(d.amount, { currency: d.currency || "USD" })}
                                </td>
                                <td className="px-5 py-3">{formatDate(d.date)}</td>
                                <td className="px-5 py-3">{programmeOptionLabel(d.programme)}</td>
                                <td className="px-5 py-3 capitalize text-muted-foreground">{d.status}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};

export default ReportsPage;

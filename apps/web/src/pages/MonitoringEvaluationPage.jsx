import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import {
  Loader2,
  Plus,
  Target,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Trash2,
  ArrowRight,
  ArrowDown,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  PROGRAMMES,
  programmeOptionLabel,
  canManageIndicators,
  canViewHealthcare,
  indicatorDataSourceLabel,
  INDICATOR_DATA_SOURCES,
} from "@/lib/roles";
import { formatNumber, formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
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
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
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
} from "@/components/ChartCard";

// ---- actual-value computation from existing module data ----
// Each indicator's `data_source` maps to a function over the pooled data.
const buildActuals = (ctx) => ({
  attendance_present_count: () =>
    ctx.attendance.filter((a) => a.status === "present").length,
  attendance_rate: () => {
    const total = ctx.attendance.length;
    if (!total) return null;
    return Math.round((ctx.attendance.filter((a) => a.status === "present").length / total) * 100);
  },
  trees_planted: () =>
    ctx.reforestation.reduce((acc, r) => acc + (Number(r.trees_planted) || 0), 0),
  trees_surviving: () =>
    ctx.reforestation.reduce((acc, r) => acc + (Number(r.trees_surviving) || 0), 0),
  nutrition_reached: () =>
    ctx.nutrition.reduce((acc, n) => acc + (Number(n.beneficiaries_reached) || 0), 0),
  placements_count: () =>
    ctx.oppHistory.filter((h) => h.outcome === "placed" || h.outcome === "completed").length,
  mentoring_sessions_count: () => ctx.mentoring.length,
  training_completed_count: () =>
    ctx.training.filter((t) => t.status === "completed").length,
  healthcare_activities_count: () => ctx.healthcare.length,
  academic_improved_count: () => {
    // beneficiaries whose latest-term score improved on the previous term,
    // per subject averaged.
    const byBen = {};
    for (const r of ctx.academic) {
      const id = r.beneficiary;
      (byBen[id] = byBen[id] || {})[r.term] = (byBen[id][r.term] || []).concat([Number(r.score) || 0]);
    }
    let count = 0;
    for (const id of Object.keys(byBen)) {
      const terms = Object.keys(byBen[id]).sort();
      if (terms.length < 2) continue;
      const prev = avg(byBen[id][terms[terms.length - 2]]);
      const last = avg(byBen[id][terms[terms.length - 1]]);
      if (last > prev) count += 1;
    }
    return count;
  },
  manual: (ind) => Number(ind.manual_actual) || 0,
});

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

// ---- results-chain computation per programme ----
const buildChainSteps = (programme, ctx) => {
  switch (programme) {
    case "education":
      return {
        activity: ctx.attendance.length,
        activityLabel: "Attendance marks logged",
        output: new Set(ctx.attendance.filter((a) => a.status === "present").map((a) => a.beneficiary)).size,
        outputLabel: "Children reached (present)",
        outcome: (() => {
          const total = ctx.attendance.length;
          return total ? `${Math.round((ctx.attendance.filter((a) => a.status === "present").length / total) * 100)}%` : "—";
        })(),
        outcomeLabel: "Attendance rate",
      };
    case "wellbeing":
      return {
        activity: ctx.nutrition.length + ctx.girls.length + ctx.arts.length + ctx.healthcare.length,
        activityLabel: "Wellbeing activities delivered",
        output: ctx.nutrition.reduce((acc, n) => acc + (Number(n.beneficiaries_reached) || 0), 0),
        outputLabel: "Children reached (nutrition)",
        outcome: ctx.healthcare.filter((h) => h.follow_up_status === "completed").length,
        outcomeLabel: "Healthcare follow-ups completed",
      };
    case "edu4talent":
      return {
        activity: ctx.mentoring.length + ctx.training.length,
        activityLabel: "Mentoring & training sessions",
        output: ctx.oppHistory.filter((h) => h.outcome === "placed" || h.outcome === "completed").length,
        outputLabel: "Placements secured",
        outcome: ctx.training.filter((t) => t.status === "completed").length,
        outcomeLabel: "Training courses completed",
      };
    case "refosec":
      return {
        activity: ctx.reforestation.length,
        activityLabel: "Planting events held",
        output: ctx.reforestation.reduce((acc, r) => acc + (Number(r.trees_planted) || 0), 0),
        outputLabel: "Trees planted",
        outcome: ctx.reforestation.reduce((acc, r) => acc + (Number(r.trees_surviving) || 0), 0),
        outcomeLabel: "Trees surviving at follow-up",
      };
    default:
      return null;
  }
};

const MonitoringEvaluationPage = () => {
  const { user } = useAuth();
  const canManage = canManageIndicators(user?.role);
  const role = user?.role;

  const [indicators, setIndicators] = useState(null);
  const [chains, setChains] = useState(null);
  const [ctx, setCtx] = useState({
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
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [activeProgramme, setActiveProgramme] = useState("education");
  const [editingChain, setEditingChain] = useState(false);

  const loadData = () => {
    setLoading(true);
    const set = (key) => (rows) => setCtx((d) => ({ ...d, [key]: rows }));
    const safe = (key, p) => p.then(set(key)).catch(() => set(key)([]));
    Promise.all([
      pb.collection("indicators").getFullList({ sort: "programme,name" }).then(setIndicators).catch(() => setIndicators([])),
      pb.collection("results_chains").getFullList({ sort: "programme" }).then(setChains).catch(() => setChains([])),
      safe("attendance", pb.collection("attendance").getFullList({ sort: "-date" })),
      safe("academic", pb.collection("academic_results").getFullList({ sort: "-created" })),
      safe("nutrition", pb.collection("nutrition_activities").getFullList({ sort: "-date" })),
      safe("girls", pb.collection("girls_empowerment_sessions").getFullList({ sort: "-date" })),
      safe("arts", pb.collection("performing_arts_sessions").getFullList({ sort: "-date" })),
      safe("mentoring", pb.collection("mentoring_sessions").getFullList({ sort: "-date" })),
      safe("training", pb.collection("training_records").getFullList({ sort: "-date" })),
      safe("oppHistory", pb.collection("opportunity_history").getFullList({ sort: "-date" })),
      safe("reforestation", pb.collection("reforestation_events").getFullList({ sort: "-date" })),
    ]).finally(() => setLoading(false));
    if (canViewHealthcare(role)) {
      pb.collection("healthcare_activities").getFullList({ sort: "-date" }).then(set("healthcare")).catch(() => set("healthcare")([]));
    }
  };

  useEffect(loadData, [role]);

  const compute = useMemo(() => buildActuals(ctx), [ctx]);

  const indicatorActual = (ind) => {
    const fn = compute[ind.data_source];
    if (!fn) return null;
    return fn(ind);
  };

  // ---- indicator form ----
  const [iForm, setIForm] = useState({
    programme: "education",
    name: "",
    description: "",
    target_value: "",
    unit: "",
    data_source: "manual",
    manual_actual: "",
    period_start: "",
    period_end: "",
    period_label: String(new Date().getFullYear()),
  });

  const submitIndicator = async (e) => {
    e.preventDefault();
    if (!iForm.name.trim()) return toast.error("Indicator name is required.");
    setSaving((s) => ({ ...s, indicators: true }));
    try {
      const rec = await pb.collection("indicators").create({
        programme: iForm.programme,
        name: iForm.name.trim(),
        description: iForm.description.trim(),
        target_value: iForm.target_value === "" ? null : Number(iForm.target_value),
        unit: iForm.unit.trim(),
        data_source: iForm.data_source,
        manual_actual: iForm.manual_actual === "" ? null : Number(iForm.manual_actual),
        period_start: iForm.period_start || null,
        period_end: iForm.period_end || null,
        period_label: iForm.period_label.trim(),
      });
      setIndicators((prev) => (prev === null ? [rec] : [...(prev || []), rec].sort((a, b) => (a.programme < b.programme ? -1 : 1))));
      toast.success("Indicator created.");
      setIForm({
        programme: "education",
        name: "",
        description: "",
        target_value: "",
        unit: "",
        data_source: "manual",
        manual_actual: "",
        period_start: "",
        period_end: "",
        period_label: String(new Date().getFullYear()),
      });
    } catch (err) {
      toast.error("Could not create the indicator.");
    } finally {
      setSaving((s) => ({ ...s, indicators: false }));
    }
  };

  const updateManualActual = async (ind, value) => {
    try {
      const updated = await pb.collection("indicators").update(ind.id, { manual_actual: value === "" ? null : Number(value) });
      setIndicators((prev) => (prev || []).map((x) => (x.id === ind.id ? updated : x)));
    } catch (err) {
      toast.error("Could not update the actual value.");
    }
  };

  const deleteIndicator = async (ind) => {
    try {
      await pb.collection("indicators").delete(ind.id);
      setIndicators((prev) => (prev || []).filter((x) => x.id !== ind.id));
      toast.success("Indicator removed.");
    } catch (err) {
      toast.error("Could not remove the indicator.");
    }
  };

  // ---- results chain editing ----
  const chainFor = (programme) => (chains || []).find((c) => c.programme === programme) || null;
  const [cForm, setCForm] = useState({ period_label: "", input_description: "", impact_text: "" });

  const startEditChain = (programme) => {
    const existing = chainFor(programme);
    setCForm({
      period_label: existing?.period_label || String(new Date().getFullYear()),
      input_description: existing?.input_description || "",
      impact_text: existing?.impact_text || "",
    });
    setEditingChain(programme);
  };

  const saveChain = async (e) => {
    e.preventDefault();
    const programme = editingChain;
    if (!programme) return;
    setSaving((s) => ({ ...s, chains: true }));
    try {
      const existing = chainFor(programme);
      let rec;
      if (existing) {
        rec = await pb.collection("results_chains").update(existing.id, {
          period_label: cForm.period_label.trim(),
          input_description: cForm.input_description.trim(),
          impact_text: cForm.impact_text.trim(),
        });
      } else {
        rec = await pb.collection("results_chains").create({
          programme,
          period_label: cForm.period_label.trim(),
          input_description: cForm.input_description.trim(),
          impact_text: cForm.impact_text.trim(),
        });
      }
      setChains((prev) => {
        const list = (prev || []).filter((c) => c.programme !== programme);
        return [...list, rec].sort((a, b) => (a.programme < b.programme ? -1 : 1));
      });
      toast.success("Results chain saved.");
      setEditingChain(false);
    } catch (err) {
      toast.error("Could not save the results chain.");
    } finally {
      setSaving((s) => ({ ...s, chains: false }));
    }
  };

  const firstName = (user?.name || "").split(" ")[0] || "there";

  return (
    <div>
      <Helmet>
        <title>Monitoring &amp; Evaluation — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="M&E indicators with target vs actual scorecards and a results-chain view per programme, pulling actuals automatically from existing module data."
        />
      </Helmet>

      <PageHeader
        kicker="M&E module · Indicators & Results Chain"
        title="Monitoring & Evaluation"
        description={`${firstName}, track indicators against targets and trace each programme's results chain. Actuals are pulled automatically from data already logged in other modules.`}
      />

      <Tabs defaultValue="dashboard">
        <TabsList className="flex-wrap">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="indicators">Indicators</TabsTrigger>
          <TabsTrigger value="results-chain">Results Chain</TabsTrigger>
        </TabsList>

        {/* ---------- Dashboard: indicator scorecards ---------- */}
        <TabsContent value="dashboard" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-md" />)}
            </div>
          ) : (indicators || []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No indicators defined yet. M&E Staff can add them in the Indicators tab.</div>
          ) : (
            <div className="space-y-8">
              {PROGRAMMES.map((p) => {
                const list = (indicators || []).filter((i) => i.programme === p.id);
                if (list.length === 0) return null;
                return (
                  <section key={p.id}>
                    <div className="mb-4 border-b border-border pb-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{p.name}</p>
                      <h3 className="mt-1 text-lg font-extrabold tracking-tight">Indicator scorecards</h3>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {list.map((ind) => {
                        const actual = indicatorActual(ind);
                        const target = Number(ind.target_value) || 0;
                        const hasActual = actual !== null && actual !== undefined;
                        const onTrack = hasActual && target > 0 && actual >= target;
                        const behind = hasActual && target > 0 && actual < target;
                        const pct = hasActual && target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
                        return (
                          <div key={ind.id} className="kpi-card rounded-md border border-border bg-card p-5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-bold leading-snug text-foreground">{ind.name}</p>
                              {hasActual && target > 0 && (
                                onTrack ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                                    <CheckCircle2 className="h-3 w-3" /> On track
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                                    <AlertCircle className="h-3 w-3" /> Behind
                                  </span>
                                )
                              )}
                            </div>
                            {ind.description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ind.description}</p>}
                            <div className="mt-4 flex items-end justify-between">
                              <div>
                                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Actual</p>
                                <p className={`text-2xl font-black tracking-tight ${behind ? "text-amber-600" : "text-foreground"}`}>
                                  {hasActual ? formatNumber(actual) : "—"}
                                  {ind.unit && <span className="ml-1 text-sm font-semibold text-muted-foreground">{ind.unit}</span>}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Target</p>
                                <p className="text-2xl font-black tracking-tight text-muted-foreground">
                                  {target || "—"}
                                  {ind.unit && <span className="ml-1 text-sm font-semibold">{ind.unit}</span>}
                                </p>
                              </div>
                            </div>
                            {hasActual && target > 0 && (
                              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                                <div className={`h-full rounded-full ${onTrack ? "bg-primary" : "bg-amber-500"}`} style={{ width: `${pct}%` }} />
                              </div>
                            )}
                            {ind.period_label && <p className="mt-3 text-[11px] text-muted-foreground">Period: {ind.period_label}</p>}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ---------- Indicators management ---------- */}
        <TabsContent value="indicators" className="mt-6">
          {canManage && (
            <form onSubmit={submitIndicator} className="mb-8 rounded-md border border-border bg-card p-6">
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Define indicator</p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label>Programme *</Label>
                  <Select value={iForm.programme} onValueChange={(v) => setIForm((f) => ({ ...f, programme: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PROGRAMMES.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="i-name">Indicator name *</Label><Input id="i-name" required value={iForm.name} onChange={(e) => setIForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Trees surviving 6 months after planting" /></div>
                <div className="space-y-2"><Label htmlFor="i-target">Target value</Label><Input id="i-target" type="number" min="0" step="0.01" value={iForm.target_value} onChange={(e) => setIForm((f) => ({ ...f, target_value: e.target.value }))} placeholder="e.g. 150" /></div>
                <div className="space-y-2"><Label htmlFor="i-unit">Unit</Label><Input id="i-unit" value={iForm.unit} onChange={(e) => setIForm((f) => ({ ...f, unit: e.target.value }))} placeholder="e.g. trees, %, students" /></div>
                <div className="space-y-2">
                  <Label>Data source</Label>
                  <Select value={iForm.data_source} onValueChange={(v) => setIForm((f) => ({ ...f, data_source: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.keys(INDICATOR_DATA_SOURCES).map((k) => (
                        <SelectItem key={k} value={k}>{INDICATOR_DATA_SOURCES[k]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {iForm.data_source === "manual" && (
                  <div className="space-y-2"><Label htmlFor="i-manual">Manual actual value</Label><Input id="i-manual" type="number" min="0" step="0.01" value={iForm.manual_actual} onChange={(e) => setIForm((f) => ({ ...f, manual_actual: e.target.value }))} placeholder="Current actual" /></div>
                )}
                <div className="space-y-2"><Label htmlFor="i-plabel">Period label</Label><Input id="i-plabel" value={iForm.period_label} onChange={(e) => setIForm((f) => ({ ...f, period_label: e.target.value }))} placeholder="e.g. 2026" /></div>
                <div className="space-y-2"><Label htmlFor="i-pstart">Period start</Label><Input id="i-pstart" type="date" value={iForm.period_start} onChange={(e) => setIForm((f) => ({ ...f, period_start: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="i-pend">Period end</Label><Input id="i-pend" type="date" value={iForm.period_end} onChange={(e) => setIForm((f) => ({ ...f, period_end: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="i-desc">Description</Label><Textarea id="i-desc" rows={2} value={iForm.description} onChange={(e) => setIForm((f) => ({ ...f, description: e.target.value }))} /></div>
              </div>
              <div className="mt-5">
                <Button type="submit" disabled={saving.indicators}>
                  {saving.indicators && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Plus className="mr-2 h-4 w-4" /> Create indicator
                </Button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-md" />)}</div>
          ) : (indicators || []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No indicators defined yet.</div>
          ) : (
            <div className="space-y-6">
              {PROGRAMMES.map((p) => {
                const list = (indicators || []).filter((i) => i.programme === p.id);
                if (list.length === 0) return null;
                return (
                  <section key={p.id}>
                    <div className="mb-3 border-b border-border pb-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{p.name}</p>
                    </div>
                    <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                      {list.map((ind) => {
                        const actual = indicatorActual(ind);
                        const target = Number(ind.target_value) || 0;
                        const hasActual = actual !== null && actual !== undefined;
                        return (
                          <li key={ind.id} className="px-4 py-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground">{ind.name}</p>
                                {ind.description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ind.description}</p>}
                                <p className="mt-2 text-[11px] text-muted-foreground">
                                  Target: <span className="font-semibold text-foreground">{target || "—"}{ind.unit ? ` ${ind.unit}` : ""}</span> · {indicatorDataSourceLabel(ind.data_source)}
                                  {ind.period_label && ` · ${ind.period_label}`}
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                {ind.data_source === "manual" && canManage ? (
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    defaultValue={ind.manual_actual ?? ""}
                                    onBlur={(e) => updateManualActual(ind, e.target.value)}
                                    placeholder="Actual"
                                    className="w-28"
                                  />
                                ) : (
                                  <div className="text-right">
                                    <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Actual</p>
                                    <p className="text-lg font-black tracking-tight text-foreground">
                                      {hasActual ? formatNumber(actual) : "—"}{ind.unit ? <span className="ml-1 text-xs font-semibold text-muted-foreground">{ind.unit}</span> : null}
                                    </p>
                                  </div>
                                )}
                                {canManage && (
                                  <button type="button" onClick={() => deleteIndicator(ind)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Remove indicator">
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ---------- Results Chain ---------- */}
        <TabsContent value="results-chain" className="mt-6">
          <div className="mb-6 max-w-md space-y-2">
            <Label>Programme</Label>
            <Select value={activeProgramme} onValueChange={(v) => { setActiveProgramme(v); setEditingChain(false); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROGRAMMES.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <Skeleton className="h-48 w-full rounded-md" />
          ) : (
            <div className="space-y-6">
              {(() => {
                const chain = chainFor(activeProgramme);
                const steps = buildChainSteps(activeProgramme, ctx);
                if (!steps) return null;
                const StepCard = ({ label, value, accent = false, isText = false, className = "" }) => (
                  <div
                    className={
                      accent
                        ? `kpi-card min-w-0 rounded-md bg-primary p-5 text-primary-foreground ${className}`
                        : `kpi-card min-w-0 rounded-md border border-border bg-card p-5 ${className}`
                    }
                  >
                    <p className={accent ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65" : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"}>{label}</p>
                    {isText ? (
                      <p
                        className="mt-2 text-sm font-medium leading-relaxed text-primary-foreground"
                        style={{ wordBreak: "normal", overflowWrap: "break-word" }}
                      >
                        {value || (canManage ? "Not set" : "—")}
                      </p>
                    ) : (
                      <p className={accent ? "mt-2 text-2xl font-black tracking-tight" : "mt-2 text-2xl font-black tracking-tight text-foreground"}>{value}</p>
                    )}
                  </div>
                );
                const ChainArrow = () => (
                  <div className="flex shrink-0 self-stretch items-center justify-center text-accent">
                    <ArrowRight className="hidden h-6 w-6 md:block" strokeWidth={2} />
                    <ArrowDown className="h-6 w-6 md:hidden" strokeWidth={2} />
                  </div>
                );
                return (
                  <div className="flex flex-col gap-3 md:flex-row md:items-stretch">
                    <StepCard label="Input" value={chain?.input_description || ""} accent isText className="md:flex-1" />
                    <ChainArrow />
                    <StepCard label="Activity" value={formatNumber(steps.activity)} className="md:flex-1" />
                    <ChainArrow />
                    <StepCard label="Output" value={formatNumber(steps.output)} className="md:flex-1" />
                    <ChainArrow />
                    <StepCard label="Outcome" value={steps.outcome} className="md:flex-1" />
                    <ChainArrow />
                    <StepCard label="Impact" value={chain?.impact_text || ""} accent isText className="md:flex-1" />
                  </div>
                );
              })()}

              {/* Step labels legend */}
              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-5">
                {(() => {
                  const steps = buildChainSteps(activeProgramme, ctx);
                  if (!steps) return null;
                  return (
                    <>
                      <p><span className="font-semibold text-foreground">Input:</span> resources invested (manual)</p>
                      <p><span className="font-semibold text-foreground">Activity:</span> {steps.activityLabel}</p>
                      <p><span className="font-semibold text-foreground">Output:</span> {steps.outputLabel}</p>
                      <p><span className="font-semibold text-foreground">Outcome:</span> {steps.outcomeLabel}</p>
                      <p><span className="font-semibold text-foreground">Impact:</span> described by M&E (manual)</p>
                    </>
                  );
                })()}
              </div>

              {/* Target vs actual chart — complements the results chain */}
              {(() => {
                const list = (indicators || []).filter((i) => i.programme === activeProgramme);
                const chartData = list.map((ind) => {
                  const actual = indicatorActual(ind);
                  const shortName = ind.name.length > 16 ? `${ind.name.slice(0, 14)}…` : ind.name;
                  return {
                    name: shortName,
                    target: Number(ind.target_value) || 0,
                    actual: actual === null || actual === undefined ? 0 : actual,
                    hasActual: actual !== null && actual !== undefined,
                  };
                });
                return (
                  <ChartCard
                    kicker="Indicators"
                    title={`Target vs actual — ${programmeOptionLabel(activeProgramme)}`}
                    subtitle="Key indicators for this programme, comparing target against current actual."
                  >
                    {chartData.length === 0 ? (
                      <NoChartData label="No indicators defined for this programme yet — add them in the Indicators tab to populate this chart." />
                    ) : (
                      <ChartFrame minWidth={520} height={300}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                            <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} angle={-12} textAnchor="end" height={50} interval={0} />
                            <YAxis allowDecimals={false} tick={CHART_TICK} axisLine={false} tickLine={false} />
                            <Tooltip cursor={{ fill: CHART_CURSOR }} />
                            <Legend wrapperStyle={{ fontSize: 12, fontFamily: "Poppins, ui-sans-serif, system-ui, sans-serif" }} />
                            <Bar dataKey="target" name="Target" fill={CHART_TEAL} radius={[4, 4, 0, 0]} />
                            <Bar dataKey="actual" name="Actual" fill={CHART_TEAL_LIGHT} radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </ChartFrame>
                    )}
                  </ChartCard>
                );
              })()}

              {/* Edit input + impact */}
              {canManage && (
                editingChain === activeProgramme ? (
                  <form onSubmit={saveChain} className="rounded-md border border-border bg-card p-6">
                    <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Edit results chain — {programmeOptionLabel(activeProgramme)}</p>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2"><Label htmlFor="c-plabel">Period label</Label><Input id="c-plabel" value={cForm.period_label} onChange={(e) => setCForm((f) => ({ ...f, period_label: e.target.value }))} /></div>
                      <div className="space-y-2"><Label htmlFor="c-input">Input description</Label><Textarea id="c-input" rows={2} value={cForm.input_description} onChange={(e) => setCForm((f) => ({ ...f, input_description: e.target.value }))} placeholder="Resources invested (e.g. seedlings, fees, materials)" /></div>
                      <div className="space-y-2 sm:col-span-2"><Label htmlFor="c-impact">Impact text</Label><Textarea id="c-impact" rows={3} value={cForm.impact_text} onChange={(e) => setCForm((f) => ({ ...f, impact_text: e.target.value }))} placeholder="The longer-term change this programme creates…" /></div>
                    </div>
                    <div className="mt-5 flex gap-3">
                      <Button type="submit" disabled={saving.chains}>
                        {saving.chains && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save chain
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setEditingChain(false)}>Cancel</Button>
                    </div>
                  </form>
                ) : (
                  <Button type="button" variant="outline" onClick={() => startEditChain(activeProgramme)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit Input &amp; Impact text
                  </Button>
                )
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MonitoringEvaluationPage;

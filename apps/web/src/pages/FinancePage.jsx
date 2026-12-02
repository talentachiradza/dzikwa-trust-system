import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import {
  Loader2,
  Plus,
  Wallet,
  TrendingDown,
  AlertTriangle,
  Trash2,
  Search,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  canWriteFinance,
  programmeOptionLabel,
  budgetCategoryLabel,
  BUDGET_CATEGORIES,
} from "@/lib/roles";
import { formatCurrency, formatDate } from "@/lib/format";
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
  LineChart,
  Line,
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
  lastMonths,
  monthKeyOf,
} from "@/components/ChartCard";

const KpiCard = ({ label, value, caption, icon: Icon, highlight = false, danger = false }) => (
  <div
    className={
      danger
        ? "kpi-card rounded-md border border-destructive/40 bg-destructive/5 p-5"
        : highlight
          ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground"
          : "kpi-card rounded-md border border-border bg-card p-5"
    }
  >
    <div className="flex items-center justify-between">
      <p
        className={
          danger
            ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-destructive"
            : highlight
              ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65"
              : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
        }
      >
        {label}
      </p>
      {Icon && (
        <Icon
          className={
            danger
              ? "h-4 w-4 text-destructive"
              : highlight
                ? "h-4 w-4 text-white/70"
                : "h-4 w-4 text-accent"
          }
          strokeWidth={1.8}
        />
      )}
    </div>
    <p
      className={
        danger
          ? "mt-2 text-3xl font-black tracking-tight text-destructive"
          : "mt-2 text-3xl font-black tracking-tight"
      }
    >
      {value}
    </p>
    {caption && (
      <p
        className={
          danger
            ? "mt-1 text-xs text-destructive/80"
            : highlight
              ? "mt-1 text-xs text-white/70"
              : "mt-1 text-xs text-muted-foreground"
        }
      >
        {caption}
      </p>
    )}
  </div>
);

const FormShell = ({ title, onSubmit, isSaving, submitLabel, children }) => (
  <form onSubmit={onSubmit} className="mb-8 rounded-md border border-border bg-card p-6">
    <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{title}</p>
    {children}
    <div className="mt-5">
      <Button type="submit" disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        <Plus className="mr-2 h-4 w-4" /> {submitLabel}
      </Button>
    </div>
  </form>
);

const FinancePage = () => {
  const { user } = useAuth();
  const canWrite = canWriteFinance(user?.role);

  const [projects, setProjects] = useState(null);
  const [budgets, setBudgets] = useState(null);
  const [expenditures, setExpenditures] = useState(null);
  const [donations, setDonations] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [expQuery, setExpQuery] = useState("");
  const [activeProject, setActiveProject] = useState("");

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("projects").getFullList({ sort: "project_name" }).then(setProjects).catch(() => setProjects([])),
      pb.collection("budgets").getFullList({ sort: "-created", expand: "project" }).then(setBudgets).catch(() => setBudgets([])),
      pb.collection("expenditures").getFullList({ sort: "-date", expand: "project,budget,approved_by" }).then(setExpenditures).catch(() => setExpenditures([])),
      pb.collection("donations").getFullList({ sort: "-date", expand: "donor" }).then(setDonations).catch(() => setDonations([])),
      pb.collection("users").getFullList({ sort: "name" }).then(setStaff).catch(() => setStaff([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const projectById = useMemo(() => {
    const m = {};
    for (const p of projects || []) m[p.id] = p;
    return m;
  }, [projects]);

  const budgetByProject = useMemo(() => {
    const m = {};
    for (const b of budgets || []) m[b.project] = b;
    return m;
  }, [budgets]);

  // ---- Finance dashboard aggregations ----
  const stats = useMemo(() => {
    const now = new Date();
    const inYear = (d) => {
      if (!d) return false;
      return new Date(d).getFullYear() === now.getFullYear();
    };
    const activeProjects = (projects || []).filter(
      (p) => p.status === "on_track" || p.status === "needs_attention" || p.status === "delayed",
    );
    const totalBudget = (budgets || []).reduce((acc, b) => acc + (Number(b.total_amount) || 0), 0);
    const spentThisYear = (expenditures || [])
      .filter((e) => inYear(e.date))
      .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const totalSpent = (expenditures || []).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);

    const spendByProgramme = {};
    for (const e of expenditures || []) {
      const prog = projectById[e.project]?.programme;
      if (!prog) continue;
      spendByProgramme[prog] = (spendByProgramme[prog] || 0) + (Number(e.amount) || 0);
    }

    const overBudget = [];
    for (const p of activeProjects) {
      const b = budgetByProject[p.id];
      if (!b) continue;
      const spent = (expenditures || [])
        .filter((e) => e.project === p.id)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      if (spent > Number(b.total_amount) || 0) {
        overBudget.push({ project: p, budget: Number(b.total_amount) || 0, spent });
      }
    }

    const maxSpend = Math.max(1, ...Object.values(spendByProgramme));

    // Budget vs actual spend per active project — for the dashboard chart.
    const budgetVsActual = activeProjects.map((p) => {
      const b = budgetByProject[p.id];
      const budgetTotal = b ? Number(b.total_amount) || 0 : 0;
      const spent = (expenditures || [])
        .filter((e) => e.project === p.id)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      const shortName = p.project_name.length > 18 ? `${p.project_name.slice(0, 16)}…` : p.project_name;
      return { name: shortName, budget: budgetTotal, spent };
    });

    // Total expenditure by month — rolling last 12 months.
    const months12 = lastMonths(12);
    const expenditureByMonth = months12.map((m) => ({
      name: m.label,
      amount: (expenditures || [])
        .filter((e) => monthKeyOf(e.date) === m.key)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0),
    }));
    const hasExpenditure = (expenditures || []).length > 0;

    return {
      activeCount: activeProjects.length,
      totalBudget,
      spentThisYear,
      totalSpent,
      spendByProgramme,
      maxSpend,
      overBudget,
      budgetVsActual,
      expenditureByMonth,
      hasExpenditure,
    };
  }, [projects, budgets, expenditures, projectById, budgetByProject]);

  // ---- budget form (with line items) ----
  const emptyLine = { category: "materials", amount: "", description: "" };
  const [bForm, setBForm] = useState({
    project: "",
    total_amount: "",
    currency: "USD",
    period_start: "",
    period_end: "",
    notes: "",
    line_items: [{ ...emptyLine }],
  });

  const setLine = (i, field, value) =>
    setBForm((f) => ({
      ...f,
      line_items: f.line_items.map((li, idx) => (idx === i ? { ...li, [field]: value } : li)),
    }));

  const addLine = () => setBForm((f) => ({ ...f, line_items: [...f.line_items, { ...emptyLine }] }));
  const removeLine = (i) =>
    setBForm((f) => ({ ...f, line_items: f.line_items.filter((_, idx) => idx !== i) }));

  const submitBudget = async (e) => {
    e.preventDefault();
    if (!bForm.project) return toast.error("Select a project first.");
    if (bForm.total_amount === "" || Number(bForm.total_amount) <= 0)
      return toast.error("Enter a valid total budget amount.");
    if (budgetByProject[bForm.project])
      return toast.error("A budget already exists for that project. Edit it instead.");
    const line_items = bForm.line_items
      .filter((li) => li.amount !== "" && Number(li.amount) > 0)
      .map((li) => ({
        category: li.category,
        amount: Number(li.amount),
        description: li.description.trim(),
      }));
    setSaving((s) => ({ ...s, budgets: true }));
    try {
      const rec = await pb.collection("budgets").create({
        project: bForm.project,
        total_amount: Number(bForm.total_amount),
        currency: bForm.currency,
        period_start: bForm.period_start || null,
        period_end: bForm.period_end || null,
        line_items,
        notes: bForm.notes.trim(),
      });
      const expanded = await pb.collection("budgets").getOne(rec.id, { expand: "project" });
      setBudgets((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Budget saved.");
      setBForm({
        project: "",
        total_amount: "",
        currency: "USD",
        period_start: "",
        period_end: "",
        notes: "",
        line_items: [{ ...emptyLine }],
      });
    } catch (err) {
      toast.error("Could not save the budget.");
    } finally {
      setSaving((s) => ({ ...s, budgets: false }));
    }
  };

  // ---- expenditure form ----
  const [eForm, setEForm] = useState({
    project: "",
    budget: "",
    date: new Date().toISOString().slice(0, 10),
    amount: "",
    currency: "USD",
    category: "materials",
    description: "",
    approved_by: "",
    receipt: null,
    notes: "",
  });

  const submitExpenditure = async (e) => {
    e.preventDefault();
    if (!eForm.project) return toast.error("Select a project first.");
    if (eForm.amount === "" || Number(eForm.amount) <= 0)
      return toast.error("Enter a valid amount.");
    setSaving((s) => ({ ...s, expenditures: true }));
    try {
      const fd = new FormData();
      fd.append("project", eForm.project);
      if (eForm.budget) fd.append("budget", eForm.budget);
      fd.append("date", eForm.date);
      fd.append("amount", Number(eForm.amount));
      fd.append("currency", eForm.currency);
      fd.append("category", eForm.category);
      fd.append("description", eForm.description.trim());
      if (eForm.approved_by) fd.append("approved_by", eForm.approved_by);
      if (eForm.receipt) fd.append("receipt", eForm.receipt);
      fd.append("notes", eForm.notes.trim());
      const rec = await pb.collection("expenditures").create(fd);
      const expanded = await pb
        .collection("expenditures")
        .getOne(rec.id, { expand: "project,budget,approved_by" });
      setExpenditures((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Expenditure recorded.");
      setEForm({
        project: "",
        budget: "",
        date: new Date().toISOString().slice(0, 10),
        amount: "",
        currency: "USD",
        category: "materials",
        description: "",
        approved_by: "",
        receipt: null,
        notes: "",
      });
      const fileInput = document.getElementById("exp-receipt");
      if (fileInput) fileInput.value = "";
    } catch (err) {
      toast.error("Could not record the expenditure.");
    } finally {
      setSaving((s) => ({ ...s, expenditures: false }));
    }
  };

  const deleteExpenditure = async (id) => {
    try {
      await pb.collection("expenditures").delete(id);
      setExpenditures((prev) => (prev || []).filter((x) => x.id !== id));
      toast.success("Expenditure removed.");
    } catch (err) {
      toast.error("Could not remove the expenditure.");
    }
  };

  const filteredExp = useMemo(() => {
    const q = expQuery.trim().toLowerCase();
    if (!q) return expenditures || [];
    return (expenditures || []).filter((x) => {
      const pname = x.expand?.project?.project_name || "";
      return [pname, x.description, x.category, x.notes].filter(Boolean).some((f) => f.toLowerCase().includes(q));
    });
  }, [expenditures, expQuery]);

  // ---- project finance view ----
  const activeProjectRecord = useMemo(
    () => (projects || []).find((p) => p.id === activeProject) || null,
    [projects, activeProject],
  );

  const projectFinance = useMemo(() => {
    if (!activeProjectRecord) return null;
    const budget = budgetByProject[activeProjectRecord.id];
    const budgetTotal = budget ? Number(budget.total_amount) || 0 : 0;
    const lineItems = budget?.line_items || [];
    const exps = (expenditures || []).filter((e) => e.project === activeProjectRecord.id);
    const spent = exps.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const remaining = budgetTotal - spent;
    const pct = budgetTotal ? Math.min(100, Math.round((spent / budgetTotal) * 100)) : 0;

    const spendByCat = {};
    for (const e of exps) {
      const c = e.category || "other";
      spendByCat[c] = (spendByCat[c] || 0) + (Number(e.amount) || 0);
    }
    const budgetByCat = {};
    for (const li of lineItems) {
      const c = li.category || "other";
      budgetByCat[c] = (budgetByCat[c] || 0) + (Number(li.amount) || 0);
    }

    const programmeDonations = (donations || []).filter((d) => d.programme === activeProjectRecord.programme);
    const fundingReceived = programmeDonations.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);

    return {
      budget,
      budgetTotal,
      lineItems,
      exps,
      spent,
      remaining,
      pct,
      spendByCat,
      budgetByCat,
      programmeDonations,
      fundingReceived,
    };
  }, [activeProjectRecord, budgetByProject, expenditures, donations]);

  const firstName = (user?.name || "").split(" ")[0] || "there";

  return (
    <div>
      <Helmet>
        <title>Finance — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="Budgets, expenditure and budget-vs-actual tracking per project, with donor funding linked from the Donors module."
        />
      </Helmet>

      <PageHeader
        kicker="Finance module · Budgets & Expenditure"
        title="Finance"
        description={`${firstName}, track budgets and expenditure per project, with donor funding and budget-vs-actual in one place. Restricted to Finance Staff, Admin and Executive Management.`}
      />

      <Tabs defaultValue="dashboard">
        <TabsList className="flex-wrap">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="budgets">Budgets</TabsTrigger>
          <TabsTrigger value="expenditure">Expenditure</TabsTrigger>
          <TabsTrigger value="project">Project Finance</TabsTrigger>
        </TabsList>

        {/* ---------- Dashboard ---------- */}
        <TabsContent value="dashboard" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-md" />
              ))}
            </div>
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard
                  label="Total budget"
                  value={formatCurrency(stats.totalBudget)}
                  caption={`${stats.activeCount} active projects`}
                  icon={Wallet}
                  highlight
                />
                <KpiCard
                  label="Spent this year"
                  value={formatCurrency(stats.spentThisYear)}
                  caption={`${formatCurrency(stats.totalSpent)} all-time`}
                  icon={TrendingDown}
                />
                <KpiCard
                  label="Over-budget projects"
                  value={stats.overBudget.length}
                  caption="spend exceeds budget"
                  icon={AlertTriangle}
                  danger={stats.overBudget.length > 0}
                />
                <KpiCard
                  label="Active projects"
                  value={stats.activeCount}
                  caption="with budgets tracked here"
                  icon={Wallet}
                />
              </div>

              {/* Charts */}
              <div className="grid gap-6 lg:grid-cols-2">
                <ChartCard
                  kicker="Budget vs actual"
                  title="Budget vs actual spend per active project"
                  subtitle="Allocated budget against actual expenditure for each active project."
                >
                  {stats.budgetVsActual.length === 0 ? (
                    <NoChartData label="No active projects with budgets yet — the comparison will appear here once budgets are set." />
                  ) : (
                    <ChartFrame minWidth={520} height={280}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.budgetVsActual} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                          <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} angle={-12} textAnchor="end" height={50} interval={0} />
                          <YAxis tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <Tooltip cursor={{ fill: CHART_CURSOR }} formatter={(v) => formatCurrency(v)} />
                          <Legend wrapperStyle={{ fontSize: 12, fontFamily: "Poppins, ui-sans-serif, system-ui, sans-serif" }} />
                          <Bar dataKey="budget" name="Budget" fill={CHART_TEAL} radius={[4, 4, 0, 0]} />
                          <Bar dataKey="spent" name="Actual spend" fill={CHART_TEAL_LIGHT} radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartFrame>
                  )}
                </ChartCard>

                <ChartCard
                  kicker="Expenditure trend"
                  title="Total expenditure by month (last 12 months)"
                  subtitle="Sum of all recorded expenditure, month by month."
                >
                  {!stats.hasExpenditure ? (
                    <NoChartData label="No expenditure recorded yet — the trend will appear here once expenditure is logged." />
                  ) : (
                    <ChartFrame minWidth={520} height={280}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={stats.expenditureByMonth} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                          <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <YAxis tick={CHART_TICK} axisLine={false} tickLine={false} />
                          <Tooltip cursor={{ stroke: CHART_CURSOR }} formatter={(v) => formatCurrency(v)} />
                          <Line type="monotone" dataKey="amount" name="Expenditure" stroke={CHART_TEAL} strokeWidth={2.5} dot={{ r: 3, fill: CHART_TEAL }} activeDot={{ r: 5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartFrame>
                  )}
                </ChartCard>
              </div>

              <section>
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Spend by programme</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Expenditure across the four programmes</h3>
                </div>
                {Object.keys(stats.spendByProgramme).length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">No expenditure recorded yet.</div>
                ) : (
                  <ul className="space-y-3">
                    {["education", "wellbeing", "edu4talent", "refosec"].map((p) => {
                      const total = stats.spendByProgramme[p] || 0;
                      return (
                        <li key={p}>
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span className="font-semibold text-foreground">{programmeOptionLabel(p)}</span>
                            <span className="font-bold text-foreground">{formatCurrency(total)}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${(total / stats.maxSpend) * 100}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section>
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-destructive">Over budget</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Projects flagged in red</h3>
                </div>
                {stats.overBudget.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">No projects are currently over budget.</div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-md border border-destructive/30 bg-card">
                    {stats.overBudget.map(({ project, budget, spent }) => (
                      <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div>
                          <p className="text-sm font-bold text-foreground">{project.project_name}</p>
                          <p className="text-xs text-muted-foreground">{programmeOptionLabel(project.programme)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-destructive">{formatCurrency(spent)} / {formatCurrency(budget)}</p>
                          <p className="text-xs text-destructive/80">{formatCurrency(spent - budget)} over budget</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </TabsContent>

        {/* ---------- Budgets ---------- */}
        <TabsContent value="budgets" className="mt-6">
          {canWrite && (
            <FormShell title="Add budget" onSubmit={submitBudget} isSaving={saving.budgets} submitLabel="Save budget">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label>Project *</Label>
                  <Select value={bForm.project} onValueChange={(v) => setBForm((f) => ({ ...f, project: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                    <SelectContent>
                      {(projects || []).map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.project_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="b-total">Total budget amount *</Label><Input id="b-total" type="number" min="0" step="0.01" required value={bForm.total_amount} onChange={(e) => setBForm((f) => ({ ...f, total_amount: e.target.value }))} placeholder="e.g. 18000" /></div>
                <div className="space-y-2"><Label htmlFor="b-currency">Currency</Label><Input id="b-currency" value={bForm.currency} onChange={(e) => setBForm((f) => ({ ...f, currency: e.target.value }))} placeholder="USD" /></div>
                <div className="space-y-2"><Label htmlFor="b-start">Budget period start</Label><Input id="b-start" type="date" value={bForm.period_start} onChange={(e) => setBForm((f) => ({ ...f, period_start: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="b-end">Budget period end</Label><Input id="b-end" type="date" value={bForm.period_end} onChange={(e) => setBForm((f) => ({ ...f, period_end: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="b-notes">Notes</Label><Textarea id="b-notes" rows={2} value={bForm.notes} onChange={(e) => setBForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>

              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <Label>Category breakdown (line items)</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addLine}>
                    <Plus className="mr-1.5 h-4 w-4" /> Add line
                  </Button>
                </div>
                <div className="space-y-3">
                  {bForm.line_items.map((li, i) => (
                    <div key={i} className="grid gap-3 rounded-md border border-border bg-muted/30 p-3 sm:grid-cols-[160px_140px_1fr_auto]">
                      <Select value={li.category} onValueChange={(v) => setLine(i, "category", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.keys(BUDGET_CATEGORIES).map((c) => (
                            <SelectItem key={c} value={c}>{BUDGET_CATEGORIES[c]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input type="number" min="0" step="0.01" value={li.amount} onChange={(e) => setLine(i, "amount", e.target.value)} placeholder="Amount" />
                      <Input value={li.description} onChange={(e) => setLine(i, "description", e.target.value)} placeholder="Description" />
                      <Button type="button" variant="ghost" size="icon" onClick={() => removeLine(i)} disabled={bForm.line_items.length === 1} aria-label="Remove line">
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </FormShell>
          )}

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-md" />)}</div>
          ) : (budgets || []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No budgets recorded yet.</div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
              {(budgets || []).map((b) => {
                const proj = b.expand?.project || projectById[b.project];
                const spent = (expenditures || []).filter((e) => e.project === b.project).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
                const total = Number(b.total_amount) || 0;
                const pct = total ? Math.min(100, Math.round((spent / total) * 100)) : 0;
                const over = spent > total;
                return (
                  <li key={b.id} className="px-4 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground">{proj?.project_name || "—"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {programmeOptionLabel(proj?.programme)} · {formatCurrency(total, { currency: b.currency || "USD" })}
                          {b.period_start && ` · ${formatDate(b.period_start)}${b.period_end ? ` → ${formatDate(b.period_end)}` : ""}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-sm font-bold ${over ? "text-destructive" : "text-foreground"}`}>{formatCurrency(spent, { currency: b.currency || "USD" })} spent</p>
                        <p className="text-xs text-muted-foreground">{pct}% of budget</p>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                      <div className={`h-full rounded-full ${over ? "bg-destructive" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                    </div>
                    {Array.isArray(b.line_items) && b.line_items.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {b.line_items.map((li, i) => (
                          <span key={i} className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                            {budgetCategoryLabel(li.category)}: {formatCurrency(li.amount, { currency: b.currency || "USD" })}
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        {/* ---------- Expenditure ---------- */}
        <TabsContent value="expenditure" className="mt-6">
          {canWrite && (
            <FormShell title="Record expenditure" onSubmit={submitExpenditure} isSaving={saving.expenditures} submitLabel="Save expenditure">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label>Project *</Label>
                  <Select value={eForm.project} onValueChange={(v) => setEForm((f) => ({ ...f, project: v, budget: budgetByProject[v]?.id || "" }))}>
                    <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                    <SelectContent>
                      {(projects || []).map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.project_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Linked budget</Label>
                  <Select value={eForm.budget || "none"} onValueChange={(v) => setEForm((f) => ({ ...f, budget: v === "none" ? "" : v }))} disabled={!eForm.project || !budgetByProject[eForm.project]}>
                    <SelectTrigger><SelectValue placeholder="Auto from project" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {eForm.project && budgetByProject[eForm.project] && (
                        <SelectItem value={budgetByProject[eForm.project].id}>{formatCurrency(budgetByProject[eForm.project].total_amount)}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="e-date">Date *</Label><Input id="e-date" type="date" required value={eForm.date} onChange={(e) => setEForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="e-amount">Amount *</Label><Input id="e-amount" type="number" min="0" step="0.01" required value={eForm.amount} onChange={(e) => setEForm((f) => ({ ...f, amount: e.target.value }))} placeholder="e.g. 4500" /></div>
                <div className="space-y-2"><Label htmlFor="e-currency">Currency</Label><Input id="e-currency" value={eForm.currency} onChange={(e) => setEForm((f) => ({ ...f, currency: e.target.value }))} placeholder="USD" /></div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={eForm.category} onValueChange={(v) => setEForm((f) => ({ ...f, category: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.keys(BUDGET_CATEGORIES).map((c) => (
                        <SelectItem key={c} value={c}>{BUDGET_CATEGORIES[c]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Approved by</Label>
                  <Select value={eForm.approved_by || "none"} onValueChange={(v) => setEForm((f) => ({ ...f, approved_by: v === "none" ? "" : v }))}>
                    <SelectTrigger><SelectValue placeholder="Select approver" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {staff.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="exp-receipt">Receipt / document</Label><Input id="exp-receipt" type="file" onChange={(e) => setEForm((f) => ({ ...f, receipt: e.target.files?.[0] || null }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="e-desc">Description</Label><Input id="e-desc" value={eForm.description} onChange={(e) => setEForm((f) => ({ ...f, description: e.target.value }))} placeholder="What was the expense for?" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="e-notes">Notes</Label><Textarea id="e-notes" rows={2} value={eForm.notes} onChange={(e) => setEForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}

          <div className="mb-4 relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={expQuery} onChange={(e) => setExpQuery(e.target.value)} placeholder="Search project, description, category…" className="pl-9" />
          </div>

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : filteredExp.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">{expQuery ? "No expenditure matches your search." : "No expenditure recorded yet."}</div>
          ) : (
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Project</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">Description</th>
                      <th className="px-4 py-3 font-semibold">Approved by</th>
                      <th className="px-4 py-3 font-semibold">Receipt</th>
                      {canWrite && <th className="px-4 py-3" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredExp.map((x) => (
                      <tr key={x.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3 font-semibold text-foreground">{x.expand?.project?.project_name || "—"}</td>
                        <td className="px-4 py-3 font-bold text-foreground">{formatCurrency(x.amount, { currency: x.currency || "USD" })}</td>
                        <td className="px-4 py-3">{formatDate(x.date)}</td>
                        <td className="px-4 py-3 capitalize">{budgetCategoryLabel(x.category)}</td>
                        <td className="px-4 py-3 text-muted-foreground">{x.description || "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{x.expand?.approved_by?.name || x.expand?.approved_by?.email || "—"}</td>
                        <td className="px-4 py-3">
                          {x.receipt ? (
                            <a href={pb.files.getURL(x, x.receipt)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                              <FileText className="h-3.5 w-3.5" /> View
                            </a>
                          ) : "—"}
                        </td>
                        {canWrite && (
                          <td className="px-4 py-3">
                            <button type="button" onClick={() => deleteExpenditure(x.id)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Remove expenditure">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ---------- Project Finance ---------- */}
        <TabsContent value="project" className="mt-6">
          <div className="mb-6 max-w-md space-y-2">
            <Label>Project</Label>
            <Select value={activeProject || "none"} onValueChange={(v) => setActiveProject(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select a project" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Select a project —</SelectItem>
                {(projects || []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.project_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!activeProjectRecord || !projectFinance ? (
            <div className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              Select a project above to see donor funding, budget and actual spend in one place.
            </div>
          ) : (
            <div className="space-y-8">
              <div className="rounded-md border border-border bg-card p-6">
                <div className="border-b border-border pb-4">
                  <p className="text-sm font-bold text-foreground">{activeProjectRecord.project_name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {programmeOptionLabel(activeProjectRecord.programme)} · status {activeProjectRecord.status.replace(/_/g, " ")}
                  </p>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <div className="kpi-card rounded-md bg-primary/10 p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Donor funding received</p>
                    <p className="mt-2 text-2xl font-black tracking-tight text-primary">{formatCurrency(projectFinance.fundingReceived)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{projectFinance.programmeDonations.length} donations to {programmeOptionLabel(activeProjectRecord.programme)}</p>
                  </div>
                  <div className="kpi-card rounded-md border border-border p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Budget allocated</p>
                    <p className="mt-2 text-2xl font-black tracking-tight">{formatCurrency(projectFinance.budgetTotal)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{projectFinance.budget ? "tracked budget" : "no budget set"}</p>
                  </div>
                  <div className="kpi-card rounded-md border border-border p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Actual spend</p>
                    <p className="mt-2 text-2xl font-black tracking-tight">{formatCurrency(projectFinance.spent)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {projectFinance.remaining >= 0 ? `${formatCurrency(projectFinance.remaining)} remaining` : `${formatCurrency(Math.abs(projectFinance.remaining))} over budget`}
                    </p>
                  </div>
                </div>

                {projectFinance.budget && (
                  <div className="mt-6">
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-semibold text-foreground">Budget vs actual</span>
                      <span className={`font-bold ${projectFinance.remaining < 0 ? "text-destructive" : "text-foreground"}`}>{projectFinance.pct}%</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-muted">
                      <div className={`h-full rounded-full ${projectFinance.remaining < 0 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${projectFinance.pct}%` }} />
                    </div>
                  </div>
                )}
              </div>

              {projectFinance.budget && (
                <section className="overflow-hidden rounded-md border border-border bg-card">
                  <div className="border-b border-border px-5 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Budget vs actual by category</p>
                    <h3 className="mt-1 text-lg font-extrabold tracking-tight">Line-item breakdown</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                          <th className="px-5 py-3 font-semibold">Category</th>
                          <th className="px-5 py-3 font-semibold">Budgeted</th>
                          <th className="px-5 py-3 font-semibold">Spent</th>
                          <th className="px-5 py-3 font-semibold">Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {Object.keys(BUDGET_CATEGORIES).map((c) => {
                          const bud = projectFinance.budgetByCat[c] || 0;
                          const sp = projectFinance.spendByCat[c] || 0;
                          return (
                            <tr key={c} className="hover:bg-muted/40">
                              <td className="px-5 py-3 font-semibold text-foreground">{BUDGET_CATEGORIES[c]}</td>
                              <td className="px-5 py-3">{formatCurrency(bud)}</td>
                              <td className="px-5 py-3 font-semibold">{formatCurrency(sp)}</td>
                              <td className={`px-5 py-3 font-semibold ${sp > bud ? "text-destructive" : "text-foreground"}`}>{formatCurrency(bud - sp)}</td>
                            </tr>
                          );
                        })}
                        <tr className="border-t-2 border-border bg-muted/30 font-bold">
                          <td className="px-5 py-3 text-foreground">Total</td>
                          <td className="px-5 py-3 text-foreground">{formatCurrency(projectFinance.budgetTotal)}</td>
                          <td className="px-5 py-3 text-foreground">{formatCurrency(projectFinance.spent)}</td>
                          <td className={`px-5 py-3 text-foreground ${projectFinance.remaining < 0 ? "text-destructive" : ""}`}>{formatCurrency(projectFinance.remaining)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <section className="overflow-hidden rounded-md border border-border bg-card">
                <div className="border-b border-border px-5 py-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Donor funding</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Donations designated to {programmeOptionLabel(activeProjectRecord.programme)}</h3>
                </div>
                {projectFinance.programmeDonations.length === 0 ? (
                  <div className="p-6 text-center text-sm text-muted-foreground">No donations designated to this programme yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                          <th className="px-5 py-3 font-semibold">Donor</th>
                          <th className="px-5 py-3 font-semibold">Amount</th>
                          <th className="px-5 py-3 font-semibold">Date</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {projectFinance.programmeDonations.map((d) => (
                          <tr key={d.id} className="hover:bg-muted/40">
                            <td className="px-5 py-3 font-semibold text-foreground">{d.expand?.donor?.donor_name || "—"}</td>
                            <td className="px-5 py-3 font-bold text-foreground">{formatCurrency(d.amount, { currency: d.currency || "USD" })}</td>
                            <td className="px-5 py-3">{formatDate(d.date)}</td>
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
      </Tabs>
    </div>
  );
};

export default FinancePage;

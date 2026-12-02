import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Plus, FolderKanban, CheckCircle2, Circle, Trash2, CalendarDays, User2, Search } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteProjects, programmeOptionLabel } from "@/lib/roles";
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

const KpiCard = ({ label, value, caption, icon: Icon, highlight = false }) => (
  <div className={highlight ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground" : "kpi-card rounded-md border border-border bg-card p-5"}>
    <div className="flex items-center justify-between">
      <p className={highlight ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65" : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"}>{label}</p>
      {Icon && <Icon className={highlight ? "h-4 w-4 text-white/70" : "h-4 w-4 text-accent"} strokeWidth={1.8} />}
    </div>
    <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
    {caption && <p className={highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"}>{caption}</p>}
  </div>
);

const FormShell = ({ title, onSubmit, isSaving, children }) => (
  <form onSubmit={onSubmit} className="mb-8 rounded-md border border-border bg-card p-6">
    <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{title}</p>
    {children}
    <div className="mt-5">
      <Button type="submit" disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        <Plus className="mr-2 h-4 w-4" /> Save project
      </Button>
    </div>
  </form>
);

const STATUS_META = {
  on_track: { label: "On track", style: "bg-primary/10 text-primary border-primary/25" },
  needs_attention: { label: "Needs attention", style: "bg-accent/10 text-accent border-accent/25" },
  delayed: { label: "Delayed", style: "bg-destructive/10 text-destructive border-destructive/25" },
  completed: { label: "Completed", style: "bg-muted text-muted-foreground border-border" },
};

const ProjectsPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteProjects(user?.role);

  const [projects, setProjects] = useState(null);
  const [milestones, setMilestones] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [filterProgramme, setFilterProgramme] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [activeProject, setActiveProject] = useState("");

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("projects").getFullList({ sort: "project_name", expand: "responsible_staff" }).then(setProjects).catch(() => setProjects([])),
      pb.collection("project_milestones").getFullList({ sort: "created" }).then(setMilestones).catch(() => setMilestones([])),
      pb.collection("users").getFullList({ sort: "name" }).then(setStaff).catch(() => setStaff([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const stats = useMemo(() => {
    const list = projects || [];
    const onTrack = list.filter((p) => p.status === "on_track").length;
    const needs = list.filter((p) => p.status === "needs_attention").length;
    const delayed = list.filter((p) => p.status === "delayed").length;
    const budget = list.reduce((acc, p) => acc + (Number(p.budget) || 0), 0);
    return { total: list.length, onTrack, needs, delayed, budget };
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (projects || []).filter((p) => {
      if (filterProgramme !== "all" && p.programme !== filterProgramme) return false;
      if (filterStatus !== "all" && p.status !== filterStatus) return false;
      if (!q) return true;
      return [p.project_name, p.objective, p.notes].filter(Boolean).some((f) => f.toLowerCase().includes(q));
    });
  }, [projects, filterProgramme, filterStatus, query]);

  const milestonesByProject = useMemo(() => {
    const m = {};
    for (const ms of milestones || []) {
      (m[ms.project] = m[ms.project] || []).push(ms);
    }
    return m;
  }, [milestones]);

  const activeProjectRecord = useMemo(
    () => (projects || []).find((p) => p.id === activeProject) || null,
    [projects, activeProject],
  );

  const submitProject = async (e) => {
    e.preventDefault();
    const f = pForm;
    if (!f.project_name.trim()) return toast.error("Project name is required.");
    setSaving((s) => ({ ...s, projects: true }));
    try {
      const rec = await pb.collection("projects").create({
        project_name: f.project_name.trim(),
        objective: f.objective.trim(),
        programme: f.programme,
        start_date: f.start_date || null,
        end_date: f.end_date || null,
        budget: f.budget === "" ? null : Number(f.budget),
        currency: f.currency,
        responsible_staff: f.responsible_staff || null,
        status: f.status,
        notes: f.notes.trim(),
      });
      const expanded = await pb.collection("projects").getOne(rec.id, { expand: "responsible_staff" });
      setProjects((prev) => (prev === null ? [expanded] : [...(prev || []), expanded].sort((a, b) => a.project_name.localeCompare(b.project_name))));
      toast.success("Project created.");
      setPForm({ project_name: "", objective: "", programme: "education", start_date: "", end_date: "", budget: "", currency: "USD", responsible_staff: "", status: "on_track", notes: "" });
    } catch (err) {
      toast.error("Could not save the project.");
    } finally {
      setSaving((s) => ({ ...s, projects: false }));
    }
  };

  const [pForm, setPForm] = useState({ project_name: "", objective: "", programme: "education", start_date: "", end_date: "", budget: "", currency: "USD", responsible_staff: "", status: "on_track", notes: "" });

  // --- milestone add ---
  const [mForm, setMForm] = useState({ title: "", due_date: "" });
  const submitMilestone = async (e) => {
    e.preventDefault();
    if (!activeProject) return toast.error("Select a project first.");
    if (!mForm.title.trim()) return toast.error("Milestone title is required.");
    setSaving((s) => ({ ...s, milestones: true }));
    try {
      const rec = await pb.collection("project_milestones").create({
        project: activeProject,
        title: mForm.title.trim(),
        done: false,
        due_date: mForm.due_date || null,
      });
      setMilestones((prev) => (prev === null ? [rec] : [...(prev || []), rec]));
      toast.success("Milestone added.");
      setMForm({ title: "", due_date: "" });
    } catch (err) {
      toast.error("Could not add the milestone.");
    } finally {
      setSaving((s) => ({ ...s, milestones: false }));
    }
  };

  const toggleMilestone = async (ms) => {
    try {
      const updated = await pb.collection("project_milestones").update(ms.id, { done: !ms.done });
      setMilestones((prev) => (prev || []).map((x) => (x.id === ms.id ? updated : x)));
    } catch (err) {
      toast.error("Could not update the milestone.");
    }
  };

  const deleteMilestone = async (ms) => {
    try {
      await pb.collection("project_milestones").delete(ms.id);
      setMilestones((prev) => (prev || []).filter((x) => x.id !== ms.id));
      toast.success("Milestone removed.");
    } catch (err) {
      toast.error("Could not remove the milestone.");
    }
  };

  const projectMilestones = milestonesByProject[activeProject] || [];
  const completedMilestones = projectMilestones.filter((m) => m.done).length;

  return (
    <div>
      <Helmet>
        <title>Projects — Dzikwa Trust Management System</title>
        <meta name="description" content="Cross-programme project management with budget, responsible staff, status tracking and milestone checklists." />
      </Helmet>

      <PageHeader
        kicker="Cross-cutting module · Project Management"
        title="Projects"
        description="Projects across all four programmes, with budget, responsible staff, status tracking and a simple milestone checklist."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Total projects" value={stats.total} caption="across all programmes" icon={FolderKanban} highlight />
            <KpiCard label="On track" value={stats.onTrack} caption="progressing as planned" icon={FolderKanban} />
            <KpiCard label="Needs attention / delayed" value={stats.needs + stats.delayed} caption={`${stats.needs} attention · ${stats.delayed} delayed`} icon={FolderKanban} />
            <KpiCard label="Total budget" value={formatCurrency(stats.budget)} caption="allocated across projects" icon={FolderKanban} />
          </>
        )}
      </div>

      <Tabs defaultValue="list">
        <TabsList className="flex-wrap">
          <TabsTrigger value="list">Project list</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
        </TabsList>

        {/* Project list */}
        <TabsContent value="list" className="mt-6">
          {canWrite && (
            <FormShell title="Add project" onSubmit={submitProject} isSaving={saving.projects}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="p-name">Project name *</Label><Input id="p-name" required value={pForm.project_name} onChange={(e) => setPForm((f) => ({ ...f, project_name: e.target.value }))} placeholder="e.g. Back-to-School Fees Drive 2026" /></div>
                <div className="space-y-2">
                  <Label>Programme *</Label>
                  <Select value={pForm.programme} onValueChange={(v) => setPForm((f) => ({ ...f, programme: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="education">Education</SelectItem>
                      <SelectItem value="wellbeing">Wellbeing</SelectItem>
                      <SelectItem value="edu4talent">Edu4Talent</SelectItem>
                      <SelectItem value="refosec">RefoSec</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={pForm.status} onValueChange={(v) => setPForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="on_track">On track</SelectItem><SelectItem value="needs_attention">Needs attention</SelectItem><SelectItem value="delayed">Delayed</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="p-start">Start date</Label><Input id="p-start" type="date" value={pForm.start_date} onChange={(e) => setPForm((f) => ({ ...f, start_date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="p-end">End date</Label><Input id="p-end" type="date" value={pForm.end_date} onChange={(e) => setPForm((f) => ({ ...f, end_date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="p-budget">Budget</Label><Input id="p-budget" type="number" min="0" step="0.01" value={pForm.budget} onChange={(e) => setPForm((f) => ({ ...f, budget: e.target.value }))} placeholder="e.g. 18000" /></div>
                <div className="space-y-2"><Label htmlFor="p-currency">Currency</Label><Input id="p-currency" value={pForm.currency} onChange={(e) => setPForm((f) => ({ ...f, currency: e.target.value }))} placeholder="USD" /></div>
                <div className="space-y-2">
                  <Label>Responsible staff</Label>
                  <Select value={pForm.responsible_staff || "none"} onValueChange={(v) => setPForm((f) => ({ ...f, responsible_staff: v === "none" ? "" : v }))}>
                    <SelectTrigger><SelectValue placeholder="Assign staff member" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Unassigned —</SelectItem>
                      {staff.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="p-obj">Objective</Label><Textarea id="p-obj" rows={2} value={pForm.objective} onChange={(e) => setPForm((f) => ({ ...f, objective: e.target.value }))} placeholder="What the project aims to achieve…" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="p-notes">Notes</Label><Textarea id="p-notes" rows={2} value={pForm.notes} onChange={(e) => setPForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}

          {/* Filters */}
          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Label className="mb-2 block">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search project name or objective…" className="pl-9" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Programme</Label>
              <Select value={filterProgramme} onValueChange={setFilterProgramme}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All programmes</SelectItem>
                  <SelectItem value="education">Education</SelectItem>
                  <SelectItem value="wellbeing">Wellbeing</SelectItem>
                  <SelectItem value="edu4talent">Edu4Talent</SelectItem>
                  <SelectItem value="refosec">RefoSec</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="on_track">On track</SelectItem>
                  <SelectItem value="needs_attention">Needs attention</SelectItem>
                  <SelectItem value="delayed">Delayed</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
              Showing {filtered.length} of {(projects || []).length} projects
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-md" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No projects match these filters.</div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
              {filtered.map((p) => {
                const meta = STATUS_META[p.status] || STATUS_META.on_track;
                const msList = milestonesByProject[p.id] || [];
                const done = msList.filter((m) => m.done).length;
                const pct = msList.length ? Math.round((done / msList.length) * 100) : null;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => { setActiveProject(p.id); }}
                      className="w-full px-4 py-4 text-left transition-colors hover:bg-muted/40"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground">{p.project_name}</p>
                          {p.objective && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{p.objective}</p>}
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">{programmeOptionLabel(p.programme)}</span>
                            {p.start_date && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> {formatDate(p.start_date)}{p.end_date ? ` → ${formatDate(p.end_date)}` : ""}</span>}
                            {p.expand?.responsible_staff && <span className="inline-flex items-center gap-1"><User2 className="h-3 w-3" /> {p.expand.responsible_staff.name || p.expand.responsible_staff.email}</span>}
                            {p.budget ? <span className="font-semibold text-foreground">{formatCurrency(p.budget, { currency: p.currency || "USD" })}</span> : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {pct !== null && (
                            <span className="text-xs font-semibold text-muted-foreground">{done}/{msList.length} milestones · {pct}%</span>
                          )}
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.style}`}>{meta.label}</span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        {/* Milestones */}
        <TabsContent value="milestones" className="mt-6">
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

          {!activeProjectRecord ? (
            <div className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              Select a project above to view and manage its milestone checklist.
            </div>
          ) : (
            <div className="rounded-md border border-border bg-card p-6">
              <div className="mb-6 border-b border-border pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">{activeProjectRecord.project_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {programmeOptionLabel(activeProjectRecord.programme)} · {STATUS_META[activeProjectRecord.status]?.label}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Milestones</p>
                    <p className="text-sm font-semibold text-foreground">{completedMilestones}/{projectMilestones.length} complete</p>
                  </div>
                </div>
                {projectMilestones.length > 0 && (
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${projectMilestones.length ? (completedMilestones / projectMilestones.length) * 100 : 0}%` }} />
                  </div>
                )}
              </div>

              {canWrite && (
                <form onSubmit={submitMilestone} className="mb-6 flex flex-wrap items-end gap-3 rounded-md bg-muted/40 p-4">
                  <div className="min-w-[200px] flex-1 space-y-2">
                    <Label htmlFor="m-title">New milestone</Label>
                    <Input id="m-title" required value={mForm.title} onChange={(e) => setMForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Term 2 fees disbursed" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="m-due">Due date</Label>
                    <Input id="m-due" type="date" value={mForm.due_date} onChange={(e) => setMForm((f) => ({ ...f, due_date: e.target.value }))} />
                  </div>
                  <Button type="submit" disabled={saving.milestones}>
                    {saving.milestones && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Plus className="mr-2 h-4 w-4" /> Add
                  </Button>
                </form>
              )}

              {projectMilestones.length === 0 ? (
                <div className="rounded-md border border-dashed border-border bg-background p-6 text-center text-sm text-muted-foreground">No milestones yet. Add the first checklist item above.</div>
              ) : (
                <ul className="space-y-2">
                  {projectMilestones.map((ms) => (
                    <li key={ms.id} className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleMilestone(ms)}
                        disabled={!canWrite}
                        className="shrink-0 text-primary transition-transform active:scale-95 disabled:cursor-default"
                        aria-label={ms.done ? "Mark incomplete" : "Mark complete"}
                      >
                        {ms.done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm ${ms.done ? "text-muted-foreground line-through" : "font-semibold text-foreground"}`}>{ms.title}</p>
                        {ms.due_date && <p className="text-xs text-muted-foreground">Due {formatDate(ms.due_date)}</p>}
                      </div>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => deleteMilestone(ms)}
                          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Remove milestone"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ProjectsPage;

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Loader2,
  Plus,
  Sparkles,
  Briefcase,
  GraduationCap,
  Users2,
  TreePine,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteEdu4Talent, sponsorshipLabel } from "@/lib/roles";
import { initials } from "@/lib/beneficiaries";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const BeneficiarySelect = ({ beneficiaries, value, onChange }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger>
      <SelectValue placeholder="Select beneficiary" />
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

const ActivityTable = ({ rows, columns, emptyLabel = "No records yet." }) => {
  if (!rows) return <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>;
  if (rows.length === 0) {
    return <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">{emptyLabel}</div>;
  }
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {columns.map((c) => (
                <th key={c.key} className="px-4 py-3 font-semibold">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-muted/40">
                {columns.map((c) => (
                  <td key={c.key} className="px-4 py-3">{c.render ? c.render(r) : (r[c.key] ?? "—")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const FormShell = ({ title, onSubmit, isSaving, children }) => (
  <form onSubmit={onSubmit} className="mb-8 rounded-md border border-border bg-card p-6">
    <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{title}</p>
    {children}
    <div className="mt-5">
      <Button type="submit" disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        <Plus className="mr-2 h-4 w-4" /> Save record
      </Button>
    </div>
  </form>
);

const Edu4TalentModule = ({ enrolled }) => {
  const { user } = useAuth();
  const canWrite = canWriteEdu4Talent(user?.role);

  const [beneficiaries] = useState(enrolled);
  const [mentoring, setMentoring] = useState(null);
  const [training, setTraining] = useState(null);
  const [opportunities, setOpportunities] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("mentoring_sessions").getFullList({ sort: "-date", expand: "beneficiary" }).then(setMentoring).catch(() => setMentoring([])),
      pb.collection("training_records").getFullList({ sort: "-date", expand: "beneficiary" }).then(setTraining).catch(() => setTraining([])),
      pb.collection("opportunities").getFullList({ sort: "-date_posted", expand: "matched_beneficiaries" }).then(setOpportunities).catch(() => setOpportunities([])),
      pb.collection("opportunity_history").getFullList({ sort: "-date", expand: "beneficiary,opportunity" }).then(setHistory).catch(() => setHistory([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const stats = useMemo(() => {
    const sponsorship = { none: 0, partial: 0, full: 0, seeking: 0 };
    for (const b of beneficiaries) {
      const s = b.sponsorship_status || "none";
      if (sponsorship[s] !== undefined) sponsorship[s] += 1;
      else sponsorship.none += 1;
    }
    const openOpps = (opportunities || []).filter((o) => o.status === "open").length;
    const trainingCompleted = (training || []).filter((t) => t.status === "completed").length;
    const placed = (history || []).filter((h) => h.outcome === "placed" || h.outcome === "completed").length;
    return {
      total: beneficiaries.length,
      sponsorship,
      openOpps,
      trainingCompleted,
      placed,
      mentoringCount: (mentoring || []).length,
    };
  }, [beneficiaries, opportunities, training, history, mentoring]);

  const createRecord = (collection, payload, setter) => async (e) => {
    e.preventDefault();
    setSaving((s) => ({ ...s, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      const expanded = await pb.collection(collection).getOne(rec.id, { expand: "beneficiary,opportunity,matched_beneficiaries" });
      setter((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Recorded.");
      return true;
    } catch (err) {
      toast.error("Could not save the record.");
      return false;
    } finally {
      setSaving((s) => ({ ...s, [collection]: false }));
    }
  };

  // --- Mentoring form ---
  const [mForm, setMForm] = useState({ beneficiary: "", date: new Date().toISOString().slice(0, 10), mentor_name: "", topic: "", notes: "" });
  const submitMentoring = async (e) => {
    if (!mForm.beneficiary) return toast.error("Select a beneficiary first.");
    const ok = await createRecord("mentoring_sessions", {
      beneficiary: mForm.beneficiary,
      date: mForm.date,
      mentor_name: mForm.mentor_name.trim(),
      topic: mForm.topic.trim(),
      notes: mForm.notes.trim(),
    }, setMentoring)(e);
    if (ok) setMForm({ beneficiary: "", date: new Date().toISOString().slice(0, 10), mentor_name: "", topic: "", notes: "" });
  };

  // --- Training form ---
  const [tForm, setTForm] = useState({ beneficiary: "", date: new Date().toISOString().slice(0, 10), course_name: "", status: "in_progress", certificate: "", notes: "" });
  const submitTraining = async (e) => {
    if (!tForm.beneficiary) return toast.error("Select a beneficiary first.");
    if (!tForm.course_name.trim()) return toast.error("Course name is required.");
    const ok = await createRecord("training_records", {
      beneficiary: tForm.beneficiary,
      date: tForm.date,
      course_name: tForm.course_name.trim(),
      status: tForm.status,
      certificate: tForm.certificate.trim(),
      notes: tForm.notes.trim(),
    }, setTraining)(e);
    if (ok) setTForm({ beneficiary: "", date: new Date().toISOString().slice(0, 10), course_name: "", status: "in_progress", certificate: "", notes: "" });
  };

  // --- Opportunities form (with matched-beneficiary tagging) ---
  const [oForm, setOForm] = useState({ company_name: "", description: "", required_skills: "", date_posted: new Date().toISOString().slice(0, 10), status: "open", matched: [] });
  const submitOpportunity = async (e) => {
    if (!oForm.company_name.trim()) return toast.error("Company name is required.");
    setSaving((s) => ({ ...s, opportunities: true }));
    try {
      const rec = await pb.collection("opportunities").create({
        company_name: oForm.company_name.trim(),
        description: oForm.description.trim(),
        required_skills: oForm.required_skills.trim(),
        date_posted: oForm.date_posted,
        status: oForm.status,
        matched_beneficiaries: oForm.matched,
      });
      const expanded = await pb.collection("opportunities").getOne(rec.id, { expand: "matched_beneficiaries" });
      setOpportunities((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Opportunity logged.");
      setOForm({ company_name: "", description: "", required_skills: "", date_posted: new Date().toISOString().slice(0, 10), status: "open", matched: [] });
    } catch (err) {
      toast.error("Could not save the opportunity.");
    } finally {
      setSaving((s) => ({ ...s, opportunities: false }));
    }
  };
  const toggleMatch = (id) =>
    setOForm((f) => ({ ...f, matched: f.matched.includes(id) ? f.matched.filter((x) => x !== id) : [...f.matched, id] }));

  // --- Placement (opportunity_history) form ---
  const [hForm, setHForm] = useState({ beneficiary: "", opportunity: "", date: new Date().toISOString().slice(0, 10), placement_type: "internship", outcome: "pending", notes: "" });
  const submitHistory = async (e) => {
    if (!hForm.beneficiary) return toast.error("Select a beneficiary first.");
    const ok = await createRecord("opportunity_history", {
      beneficiary: hForm.beneficiary,
      opportunity: hForm.opportunity || null,
      date: hForm.date,
      placement_type: hForm.placement_type,
      outcome: hForm.outcome,
      notes: hForm.notes.trim(),
    }, setHistory)(e);
    if (ok) setHForm({ beneficiary: "", opportunity: "", date: new Date().toISOString().slice(0, 10), placement_type: "internship", outcome: "pending", notes: "" });
  };

  // --- Career journey ---
  const [journeyId, setJourneyId] = useState("");
  const journeyBen = beneficiaries.find((b) => b.id === journeyId);

  const journey = useMemo(() => {
    if (!journeyBen) return null;
    const stages = [
      { key: "education", label: "Education", icon: GraduationCap, items: [] },
      { key: "mentoring", label: "Mentoring", icon: Users2, items: [] },
      { key: "training", label: "Training", icon: Target, items: [] },
      { key: "internship", label: "Internship", icon: Briefcase, items: [] },
      { key: "employment", label: "Employment / Entrepreneurship", icon: TrendingUp, items: [] },
    ];
    const eduLevel = journeyBen.education_level;
    if (eduLevel) stages[0].items.push({ title: eduLevel.charAt(0).toUpperCase() + eduLevel.slice(1), sub: journeyBen.school || "School on record", date: "" });
    for (const m of mentoring || []) if (m.beneficiary === journeyBen.id) stages[1].items.push({ title: m.topic || "Mentoring session", sub: m.mentor_name || "Mentor", date: m.date });
    for (const t of training || []) if (t.beneficiary === journeyBen.id) stages[2].items.push({ title: t.course_name, sub: t.status === "completed" ? "Completed" : "In progress", date: t.date });
    for (const h of history || []) {
      if (h.beneficiary !== journeyBen.id) continue;
      if (h.placement_type === "internship") stages[3].items.push({ title: h.expand?.opportunity?.company_name || "Internship", sub: outcomeLabel(h.outcome), date: h.date });
      if (h.placement_type === "employment" || h.placement_type === "entrepreneurship") stages[4].items.push({ title: h.expand?.opportunity?.company_name || placementLabel(h.placement_type), sub: outcomeLabel(h.outcome), date: h.date });
    }
    return stages;
  }, [journeyBen, mentoring, training, history]);

  return (
    <div className="mt-10">
      <div className="mb-6 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Edu4Talent module</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Mentorship, training &amp; the talent-to-opportunity pipeline</h2>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="journey">Career journey</TabsTrigger>
          <TabsTrigger value="opportunities">Opportunities</TabsTrigger>
          <TabsTrigger value="mentoring">Mentoring</TabsTrigger>
          <TabsTrigger value="training">Training</TabsTrigger>
          <TabsTrigger value="placements">Placements</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)}</div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard label="Enrolled in Edu4Talent" value={stats.total} caption="children in the pipeline" icon={Sparkles} highlight />
                <KpiCard label="Open opportunities" value={stats.openOpps} caption="corporate-partner placements" icon={Briefcase} />
                <KpiCard label="Training completed" value={stats.trainingCompleted} caption="courses / certifications" icon={Target} />
                <KpiCard label="Placements" value={stats.placed} caption="placed or completed" icon={TrendingUp} />
              </div>
              <div className="mt-8">
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Sponsorship</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Sponsorship status of enrolled children</h3>
                </div>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <KpiCard label="Full" value={stats.sponsorship.full} caption="fully sponsored" />
                  <KpiCard label="Partial" value={stats.sponsorship.partial} caption="partially sponsored" />
                  <KpiCard label="Seeking" value={stats.sponsorship.seeking} caption="awaiting a sponsor" />
                  <KpiCard label="None" value={stats.sponsorship.none} caption="no sponsorship" />
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* Career journey */}
        <TabsContent value="journey" className="mt-6">
          <div className="mb-6 max-w-md space-y-2">
            <Label>Beneficiary</Label>
            <BeneficiarySelect beneficiaries={beneficiaries} value={journeyId} onChange={setJourneyId} />
          </div>

          {!journeyBen ? (
            <div className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              Select a child above to see their career journey — Education → Mentoring → Training → Internship → Employment / Entrepreneurship.
            </div>
          ) : (
            <div className="rounded-md border border-border bg-card p-6">
              <div className="mb-6 flex items-center gap-4 border-b border-border pb-4">
                <Avatar className="h-12 w-12">
                  {journeyBen.photo && <AvatarImage src={pb.files.getURL(journeyBen, journeyBen.photo, { thumb: "200x200" })} alt={journeyBen.full_name} />}
                  <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">{initials(journeyBen.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">{journeyBen.full_name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{journeyBen.beneficiary_id} · {journeyBen.school || "No school"}</p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Sponsorship</p>
                  <p className="text-sm font-semibold text-foreground">{sponsorshipLabel(journeyBen.sponsorship_status)}</p>
                </div>
              </div>

              {(journeyBen.career_interests || journeyBen.skills || journeyBen.talents) && (
                <div className="mb-6 grid gap-3 sm:grid-cols-3">
                  {journeyBen.career_interests && <div className="rounded-md bg-muted/40 p-3"><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Career interests</p><p className="mt-1 text-sm text-foreground">{journeyBen.career_interests}</p></div>}
                  {journeyBen.skills && <div className="rounded-md bg-muted/40 p-3"><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Skills</p><p className="mt-1 text-sm text-foreground">{journeyBen.skills}</p></div>}
                  {journeyBen.talents && <div className="rounded-md bg-muted/40 p-3"><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Talents</p><p className="mt-1 text-sm text-foreground">{journeyBen.talents}</p></div>}
                </div>
              )}

              <ol className="relative space-y-8 before:absolute before:left-[19px] before:top-2 before:h-[calc(100%-1rem)] before:w-px before:bg-border">
                {journey.map((stage) => {
                  const Icon = stage.icon;
                  return (
                    <li key={stage.key} className="relative pl-12">
                      <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary ring-4 ring-card">
                        <Icon className="h-5 w-5" strokeWidth={1.8} />
                      </span>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">{stage.label}</p>
                      {stage.items.length === 0 ? (
                        <p className="mt-1 text-sm text-muted-foreground">Not yet recorded.</p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {stage.items.map((it, i) => (
                            <li key={i} className="rounded-md border border-border bg-background px-3 py-2">
                              <p className="text-sm font-semibold text-foreground">{it.title}</p>
                              <p className="text-xs text-muted-foreground">{it.sub}{it.date ? ` · ${formatDate(it.date)}` : ""}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </TabsContent>

        {/* Opportunities */}
        <TabsContent value="opportunities" className="mt-6">
          {canWrite && (
            <FormShell title="Log corporate-partner opportunity" onSubmit={submitOpportunity} isSaving={saving.opportunities}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="o-company">Company / partner *</Label><Input id="o-company" required value={oForm.company_name} onChange={(e) => setOForm((f) => ({ ...f, company_name: e.target.value }))} placeholder="e.g. Delta Corporation" /></div>
                <div className="space-y-2"><Label htmlFor="o-skills">Required skills</Label><Input id="o-skills" value={oForm.required_skills} onChange={(e) => setOForm((f) => ({ ...f, required_skills: e.target.value }))} placeholder="e.g. Communication, teamwork" /></div>
                <div className="space-y-2"><Label htmlFor="o-date">Date posted</Label><Input id="o-date" type="date" value={oForm.date_posted} onChange={(e) => setOForm((f) => ({ ...f, date_posted: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={oForm.status} onValueChange={(v) => setOForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="open">Open</SelectItem><SelectItem value="closed">Closed</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="o-desc">Opportunity description</Label><Textarea id="o-desc" rows={2} value={oForm.description} onChange={(e) => setOForm((f) => ({ ...f, description: e.target.value }))} placeholder="Role, duration, what the placement involves…" /></div>
                <div className="space-y-2 lg:col-span-3">
                  <Label>Tag matched beneficiaries</Label>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {beneficiaries.map((b) => (
                      <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm transition-colors hover:bg-muted/40">
                        <input type="checkbox" checked={oForm.matched.includes(b.id)} onChange={() => toggleMatch(b.id)} className="h-4 w-4 accent-primary" />
                        <span className="truncate text-foreground">{b.full_name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={opportunities}
            columns={[
              { key: "company_name", label: "Company / partner" },
              { key: "required_skills", label: "Required skills", render: (r) => r.required_skills || "—" },
              { key: "status", label: "Status", render: (r) => <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${r.status === "open" ? "bg-primary/10 text-primary border-primary/25" : "bg-muted text-muted-foreground border-border"}`}>{r.status === "open" ? "Open" : "Closed"}</span> },
              { key: "date_posted", label: "Posted", render: (r) => (r.date_posted ? formatDate(r.date_posted) : "—") },
              { key: "matched_beneficiaries", label: "Matched", render: (r) => (r.expand?.matched_beneficiaries?.length || 0) },
            ]}
            emptyLabel="No opportunities logged yet."
          />
        </TabsContent>

        {/* Mentoring */}
        <TabsContent value="mentoring" className="mt-6">
          {canWrite && (
            <FormShell title="Log mentoring session" onSubmit={submitMentoring} isSaving={saving.mentoring_sessions}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2 lg:col-span-2"><Label>Beneficiary *</Label><BeneficiarySelect beneficiaries={beneficiaries} value={mForm.beneficiary} onChange={(v) => setMForm((f) => ({ ...f, beneficiary: v }))} /></div>
                <div className="space-y-2"><Label htmlFor="m-date">Date *</Label><Input id="m-date" type="date" required value={mForm.date} onChange={(e) => setMForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="m-mentor">Mentor</Label><Input id="m-mentor" value={mForm.mentor_name} onChange={(e) => setMForm((f) => ({ ...f, mentor_name: e.target.value }))} placeholder="Mentor name" /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="m-topic">Topic</Label><Input id="m-topic" value={mForm.topic} onChange={(e) => setMForm((f) => ({ ...f, topic: e.target.value }))} placeholder="e.g. Career pathways in creative arts" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="m-notes">Notes</Label><Textarea id="m-notes" rows={2} value={mForm.notes} onChange={(e) => setMForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={mentoring}
            columns={[
              { key: "beneficiary", label: "Beneficiary", render: (r) => <Link to={`/beneficiaries/${r.beneficiary}`} className="font-semibold text-foreground hover:underline">{r.expand?.beneficiary?.full_name || "—"}</Link> },
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "mentor_name", label: "Mentor", render: (r) => r.mentor_name || "—" },
              { key: "topic", label: "Topic", render: (r) => r.topic || "—" },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>

        {/* Training */}
        <TabsContent value="training" className="mt-6">
          {canWrite && (
            <FormShell title="Record training / certification" onSubmit={submitTraining} isSaving={saving.training_records}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2 lg:col-span-2"><Label>Beneficiary *</Label><BeneficiarySelect beneficiaries={beneficiaries} value={tForm.beneficiary} onChange={(v) => setTForm((f) => ({ ...f, beneficiary: v }))} /></div>
                <div className="space-y-2"><Label htmlFor="t-date">Date</Label><Input id="t-date" type="date" value={tForm.date} onChange={(e) => setTForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="t-course">Course / training *</Label><Input id="t-course" required value={tForm.course_name} onChange={(e) => setTForm((f) => ({ ...f, course_name: e.target.value }))} placeholder="e.g. Sports leadership level 1" /></div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={tForm.status} onValueChange={(v) => setTForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="in_progress">In progress</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="t-cert">Certificate</Label><Input id="t-cert" value={tForm.certificate} onChange={(e) => setTForm((f) => ({ ...f, certificate: e.target.value }))} placeholder="Certificate / award" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="t-notes">Notes</Label><Textarea id="t-notes" rows={2} value={tForm.notes} onChange={(e) => setTForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={training}
            columns={[
              { key: "beneficiary", label: "Beneficiary", render: (r) => <Link to={`/beneficiaries/${r.beneficiary}`} className="font-semibold text-foreground hover:underline">{r.expand?.beneficiary?.full_name || "—"}</Link> },
              { key: "course_name", label: "Course / training" },
              { key: "status", label: "Status", render: (r) => <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${r.status === "completed" ? "bg-primary/10 text-primary border-primary/25" : "bg-accent/10 text-accent border-accent/25"}`}>{r.status === "completed" ? "Completed" : "In progress"}</span> },
              { key: "certificate", label: "Certificate", render: (r) => r.certificate || "—" },
              { key: "date", label: "Date", render: (r) => (r.date ? formatDate(r.date) : "—") },
            ]}
          />
        </TabsContent>

        {/* Placements */}
        <TabsContent value="placements" className="mt-6">
          {canWrite && (
            <FormShell title="Record placement outcome" onSubmit={submitHistory} isSaving={saving.opportunity_history}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label>Beneficiary *</Label><BeneficiarySelect beneficiaries={beneficiaries} value={hForm.beneficiary} onChange={(v) => setHForm((f) => ({ ...f, beneficiary: v }))} /></div>
                <div className="space-y-2">
                  <Label>Opportunity</Label>
                  <Select value={hForm.opportunity} onValueChange={(v) => setHForm((f) => ({ ...f, opportunity: v === "none" ? "" : v }))}>
                    <SelectTrigger><SelectValue placeholder="Link to opportunity (optional)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {(opportunities || []).map((o) => (
                        <SelectItem key={o.id} value={o.id}>{o.company_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="h-date">Date *</Label><Input id="h-date" type="date" required value={hForm.date} onChange={(e) => setHForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Placement type</Label>
                  <Select value={hForm.placement_type} onValueChange={(v) => setHForm((f) => ({ ...f, placement_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="internship">Internship</SelectItem><SelectItem value="employment">Employment</SelectItem><SelectItem value="entrepreneurship">Entrepreneurship</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Outcome</Label>
                  <Select value={hForm.outcome} onValueChange={(v) => setHForm((f) => ({ ...f, outcome: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="pending">Pending</SelectItem><SelectItem value="placed">Placed</SelectItem><SelectItem value="declined">Declined</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="h-notes">Notes</Label><Textarea id="h-notes" rows={2} value={hForm.notes} onChange={(e) => setHForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={history}
            columns={[
              { key: "beneficiary", label: "Beneficiary", render: (r) => <Link to={`/beneficiaries/${r.beneficiary}`} className="font-semibold text-foreground hover:underline">{r.expand?.beneficiary?.full_name || "—"}</Link> },
              { key: "opportunity", label: "Opportunity", render: (r) => r.expand?.opportunity?.company_name || "—" },
              { key: "placement_type", label: "Type", render: (r) => placementLabel(r.placement_type) },
              { key: "outcome", label: "Outcome", render: (r) => <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold capitalize">{r.outcome}</span> },
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

const outcomeLabel = (o) => (o ? o.charAt(0).toUpperCase() + o.slice(1) : "—");
const placementLabel = (p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : "—");

export default Edu4TalentModule;

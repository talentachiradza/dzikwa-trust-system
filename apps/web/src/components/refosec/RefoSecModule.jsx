import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, TreePine, Sprout, Beef, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteRefoSec } from "@/lib/roles";
import { formatDate } from "@/lib/format";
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

const RefoSecModule = () => {
  const { user } = useAuth();
  const canWrite = canWriteRefoSec(user?.role);

  const [reforestation, setReforestation] = useState(null);
  const [agriculture, setAgriculture] = useState(null);
  const [livestock, setLivestock] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("reforestation_events").getFullList({ sort: "-date" }).then(setReforestation).catch(() => setReforestation([])),
      pb.collection("agriculture_projects").getFullList({ sort: "-date" }).then(setAgriculture).catch(() => setAgriculture([])),
      pb.collection("livestock_records").getFullList({ sort: "-date" }).then(setLivestock).catch(() => setLivestock([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const stats = useMemo(() => {
    const treesPlanted = (reforestation || []).reduce((acc, r) => acc + (Number(r.trees_planted) || 0), 0);
    const treesSurviving = (reforestation || []).reduce((acc, r) => acc + (Number(r.trees_surviving) || 0), 0);
    const survivalRate = treesPlanted ? Math.round((treesSurviving / treesPlanted) * 100) : null;
    const activeAgri = (agriculture || []).filter((a) => a.status === "active").length;
    const livestockCount = (livestock || []).reduce((acc, r) => acc + (Number(r.count) || 0), 0);
    return {
      plantingEvents: (reforestation || []).length,
      treesPlanted,
      treesSurviving,
      survivalRate,
      activeAgri,
      agriProjects: (agriculture || []).length,
      livestockRecords: (livestock || []).length,
      livestockCount,
    };
  }, [reforestation, agriculture, livestock]);

  const createRecord = (collection, payload, setter) => async (e) => {
    e.preventDefault();
    setSaving((s) => ({ ...s, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      setter((prev) => (prev === null ? [rec] : [rec, ...prev]));
      toast.success("Recorded.");
      return true;
    } catch (err) {
      toast.error("Could not save the record.");
      return false;
    } finally {
      setSaving((s) => ({ ...s, [collection]: false }));
    }
  };

  // --- Reforestation form ---
  const [rForm, setRForm] = useState({ date: new Date().toISOString().slice(0, 10), location: "", trees_planted: "", species: "", participants: "", follow_up_date: "", trees_surviving: "", notes: "" });
  const submitReforestation = async (e) => {
    if (!rForm.location.trim()) return toast.error("Location is required.");
    const ok = await createRecord("reforestation_events", {
      date: rForm.date,
      location: rForm.location.trim(),
      trees_planted: rForm.trees_planted === "" ? null : Number(rForm.trees_planted),
      species: rForm.species.trim(),
      participants: rForm.participants === "" ? null : Number(rForm.participants),
      follow_up_date: rForm.follow_up_date || null,
      trees_surviving: rForm.trees_surviving === "" ? null : Number(rForm.trees_surviving),
      notes: rForm.notes.trim(),
    }, setReforestation)(e);
    if (ok) setRForm({ date: new Date().toISOString().slice(0, 10), location: "", trees_planted: "", species: "", participants: "", follow_up_date: "", trees_surviving: "", notes: "" });
  };

  // --- Agriculture form ---
  const [aForm, setAForm] = useState({ date: new Date().toISOString().slice(0, 10), location: "", crops: "", participants: "", training_provided: "", harvest_amount: "", resources_used: "", status: "active", notes: "" });
  const submitAgriculture = async (e) => {
    if (!aForm.location.trim()) return toast.error("Location is required.");
    const ok = await createRecord("agriculture_projects", {
      date: aForm.date,
      location: aForm.location.trim(),
      crops: aForm.crops.trim(),
      participants: aForm.participants === "" ? null : Number(aForm.participants),
      training_provided: aForm.training_provided.trim(),
      harvest_amount: aForm.harvest_amount.trim(),
      resources_used: aForm.resources_used.trim(),
      status: aForm.status,
      notes: aForm.notes.trim(),
    }, setAgriculture)(e);
    if (ok) setAForm({ date: new Date().toISOString().slice(0, 10), location: "", crops: "", participants: "", training_provided: "", harvest_amount: "", resources_used: "", status: "active", notes: "" });
  };

  // --- Livestock form ---
  const [lForm, setLForm] = useState({ date: new Date().toISOString().slice(0, 10), livestock_type: "", count: "", location: "", activity: "", beneficiaries_involved: "", notes: "" });
  const submitLivestock = async (e) => {
    if (!lForm.livestock_type.trim()) return toast.error("Livestock type is required.");
    const ok = await createRecord("livestock_records", {
      date: lForm.date,
      livestock_type: lForm.livestock_type.trim(),
      count: lForm.count === "" ? null : Number(lForm.count),
      location: lForm.location.trim(),
      activity: lForm.activity.trim(),
      beneficiaries_involved: lForm.beneficiaries_involved === "" ? null : Number(lForm.beneficiaries_involved),
      notes: lForm.notes.trim(),
    }, setLivestock)(e);
    if (ok) setLForm({ date: new Date().toISOString().slice(0, 10), livestock_type: "", count: "", location: "", activity: "", beneficiaries_involved: "", notes: "" });
  };

  return (
    <div className="mt-10">
      <div className="mb-6 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">RefoSec module</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Reforestation, sustainable agriculture &amp; animal husbandry</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          RefoSec tracks environmental projects at the community level — it is not linked to individual beneficiary records.
        </p>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="reforestation">Reforestation</TabsTrigger>
          <TabsTrigger value="agriculture">Agriculture</TabsTrigger>
          <TabsTrigger value="livestock">Livestock</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)}</div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard label="Trees planted" value={stats.treesPlanted} caption={`across ${stats.plantingEvents} events`} icon={TreePine} highlight />
                <KpiCard label="Trees surviving" value={stats.treesSurviving} caption={stats.survivalRate === null ? "no follow-up yet" : `${stats.survivalRate}% survival rate`} icon={TrendingUp} />
                <KpiCard label="Active agriculture" value={stats.activeAgri} caption={`${stats.agriProjects} total projects`} icon={Sprout} />
                <KpiCard label="Livestock (head)" value={stats.livestockCount} caption={`${stats.livestockRecords} records`} icon={Beef} />
              </div>

              {/* Planting vs survival breakdown */}
              <div className="mt-8">
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Reforestation</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Planted vs surviving by event</h3>
                </div>
                {(reforestation || []).length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No planting events logged yet.</div>
                ) : (
                  <>
                    <ChartCard
                      kicker="Reforestation trend"
                      title="Trees planted vs surviving per event"
                      subtitle="Each planting event in chronological order, comparing trees planted against those surviving at follow-up."
                      className="mb-6"
                    >
                      <ChartFrame minWidth={520} height={280}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[...(reforestation || [])]
                              .sort((a, b) => (a.date < b.date ? -1 : 1))
                              .map((r) => ({
                                name: (r.location || "Event").length > 14 ? `${(r.location || "Event").slice(0, 12)}…` : (r.location || "Event"),
                                planted: Number(r.trees_planted) || 0,
                                surviving: Number(r.trees_surviving) || 0,
                              }))}
                            margin={{ top: 10, right: 10, left: -10, bottom: 20 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                            <XAxis dataKey="name" tick={CHART_TICK} axisLine={false} tickLine={false} angle={-12} textAnchor="end" height={50} interval={0} />
                            <YAxis allowDecimals={false} tick={CHART_TICK} axisLine={false} tickLine={false} />
                            <Tooltip cursor={{ fill: CHART_CURSOR }} />
                            <Legend wrapperStyle={{ fontSize: 12, fontFamily: "Poppins, ui-sans-serif, system-ui, sans-serif" }} />
                            <Bar dataKey="planted" name="Trees planted" fill={CHART_TEAL} radius={[4, 4, 0, 0]} />
                            <Bar dataKey="surviving" name="Trees surviving" fill={CHART_TEAL_LIGHT} radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </ChartFrame>
                    </ChartCard>
                    <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                    {(reforestation || []).map((r) => {
                      const planted = Number(r.trees_planted) || 0;
                      const surviving = Number(r.trees_surviving) || 0;
                      const rate = planted ? Math.round((surviving / planted) * 100) : null;
                      return (
                        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{r.location}</p>
                            <p className="truncate text-xs text-muted-foreground">{formatDate(r.date)} · {r.species || "Species not recorded"}</p>
                          </div>
                          <div className="text-right text-sm">
                            <span className="font-bold text-foreground">{planted}</span>
                            <span className="text-muted-foreground"> planted</span>
                            <span className="mx-2 text-border">→</span>
                            <span className="font-bold text-foreground">{surviving}</span>
                            <span className="text-muted-foreground"> surviving</span>
                            {rate !== null && <span className={`ml-3 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${rate >= 70 ? "bg-primary/10 text-primary border-primary/25" : "bg-destructive/10 text-destructive border-destructive/25"}`}>{rate}%</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  </>
                )}
              </div>
            </>
          )}
        </TabsContent>

        {/* Reforestation */}
        <TabsContent value="reforestation" className="mt-6">
          {canWrite && (
            <FormShell title="Log planting event" onSubmit={submitReforestation} isSaving={saving.reforestation_events}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="r-date">Date *</Label><Input id="r-date" type="date" required value={rForm.date} onChange={(e) => setRForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="r-loc">Location *</Label><Input id="r-loc" required value={rForm.location} onChange={(e) => setRForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Dzivarasekwa 2 catchment" /></div>
                <div className="space-y-2"><Label htmlFor="r-trees">Trees planted</Label><Input id="r-trees" type="number" min="0" value={rForm.trees_planted} onChange={(e) => setRForm((f) => ({ ...f, trees_planted: e.target.value }))} placeholder="e.g. 120" /></div>
                <div className="space-y-2"><Label htmlFor="r-species">Species</Label><Input id="r-species" value={rForm.species} onChange={(e) => setRForm((f) => ({ ...f, species: e.target.value }))} placeholder="e.g. Msasa, Mutowa, Acacia" /></div>
                <div className="space-y-2"><Label htmlFor="r-part">Participants</Label><Input id="r-part" type="number" min="0" value={rForm.participants} onChange={(e) => setRForm((f) => ({ ...f, participants: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="r-follow">Follow-up date</Label><Input id="r-follow" type="date" value={rForm.follow_up_date} onChange={(e) => setRForm((f) => ({ ...f, follow_up_date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="r-surv">Trees surviving at follow-up</Label><Input id="r-surv" type="number" min="0" value={rForm.trees_surviving} onChange={(e) => setRForm((f) => ({ ...f, trees_surviving: e.target.value }))} placeholder="e.g. 96" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="r-notes">Notes</Label><Textarea id="r-notes" rows={2} value={rForm.notes} onChange={(e) => setRForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={reforestation}
            columns={[
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "location", label: "Location" },
              { key: "trees_planted", label: "Planted", render: (r) => r.trees_planted ?? "—" },
              { key: "species", label: "Species", render: (r) => r.species || "—" },
              { key: "participants", label: "Participants", render: (r) => r.participants ?? "—" },
              { key: "follow_up_date", label: "Follow-up", render: (r) => (r.follow_up_date ? formatDate(r.follow_up_date) : "—") },
              { key: "trees_surviving", label: "Surviving", render: (r) => r.trees_surviving ?? "—" },
            ]}
          />
        </TabsContent>

        {/* Agriculture */}
        <TabsContent value="agriculture" className="mt-6">
          {canWrite && (
            <FormShell title="Log agriculture project" onSubmit={submitAgriculture} isSaving={saving.agriculture_projects}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="a-date">Date *</Label><Input id="a-date" type="date" required value={aForm.date} onChange={(e) => setAForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="a-loc">Location *</Label><Input id="a-loc" required value={aForm.location} onChange={(e) => setAForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Community garden, Dzivarasekwa 4" /></div>
                <div className="space-y-2"><Label htmlFor="a-crops">Crops</Label><Input id="a-crops" value={aForm.crops} onChange={(e) => setAForm((f) => ({ ...f, crops: e.target.value }))} placeholder="e.g. Tomatoes, onions, greens" /></div>
                <div className="space-y-2"><Label htmlFor="a-part">Participants</Label><Input id="a-part" type="number" min="0" value={aForm.participants} onChange={(e) => setAForm((f) => ({ ...f, participants: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={aForm.status} onValueChange={(v) => setAForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="a-train">Training provided</Label><Input id="a-train" value={aForm.training_provided} onChange={(e) => setAForm((f) => ({ ...f, training_provided: e.target.value }))} placeholder="e.g. Conservation farming basics" /></div>
                <div className="space-y-2"><Label htmlFor="a-harvest">Harvest amount</Label><Input id="a-harvest" value={aForm.harvest_amount} onChange={(e) => setAForm((f) => ({ ...f, harvest_amount: e.target.value }))} placeholder="e.g. 120 kg tomatoes" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="a-res">Resources used</Label><Input id="a-res" value={aForm.resources_used} onChange={(e) => setAForm((f) => ({ ...f, resources_used: e.target.value }))} placeholder="Seedlings, compost, irrigation kit…" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="a-notes">Notes</Label><Textarea id="a-notes" rows={2} value={aForm.notes} onChange={(e) => setAForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={agriculture}
            columns={[
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "location", label: "Location" },
              { key: "crops", label: "Crops", render: (r) => r.crops || "—" },
              { key: "participants", label: "Participants", render: (r) => r.participants ?? "—" },
              { key: "harvest_amount", label: "Harvest", render: (r) => r.harvest_amount || "—" },
              { key: "status", label: "Status", render: (r) => <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${r.status === "active" ? "bg-primary/10 text-primary border-primary/25" : "bg-muted text-muted-foreground border-border"}`}>{r.status === "active" ? "Active" : "Completed"}</span> },
            ]}
          />
        </TabsContent>

        {/* Livestock */}
        <TabsContent value="livestock" className="mt-6">
          {canWrite && (
            <FormShell title="Log livestock record" onSubmit={submitLivestock} isSaving={saving.livestock_records}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="l-date">Date *</Label><Input id="l-date" type="date" required value={lForm.date} onChange={(e) => setLForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="l-type">Livestock type *</Label><Input id="l-type" required value={lForm.livestock_type} onChange={(e) => setLForm((f) => ({ ...f, livestock_type: e.target.value }))} placeholder="e.g. Goats, Chickens" /></div>
                <div className="space-y-2"><Label htmlFor="l-count">Number (head)</Label><Input id="l-count" type="number" min="0" value={lForm.count} onChange={(e) => setLForm((f) => ({ ...f, count: e.target.value }))} placeholder="e.g. 14" /></div>
                <div className="space-y-2"><Label htmlFor="l-loc">Location</Label><Input id="l-loc" value={lForm.location} onChange={(e) => setLForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Dzivarasekwa 4 pen" /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="l-act">Health / maintenance activity</Label><Input id="l-act" value={lForm.activity} onChange={(e) => setLForm((f) => ({ ...f, activity: e.target.value }))} placeholder="e.g. Vaccination & deworming" /></div>
                <div className="space-y-2"><Label htmlFor="l-ben">Beneficiaries involved</Label><Input id="l-ben" type="number" min="0" value={lForm.beneficiaries_involved} onChange={(e) => setLForm((f) => ({ ...f, beneficiaries_involved: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="l-notes">Notes</Label><Textarea id="l-notes" rows={2} value={lForm.notes} onChange={(e) => setLForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={livestock}
            columns={[
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "livestock_type", label: "Type" },
              { key: "count", label: "Number", render: (r) => r.count ?? "—" },
              { key: "location", label: "Location", render: (r) => r.location || "—" },
              { key: "activity", label: "Activity", render: (r) => r.activity || "—" },
              { key: "beneficiaries_involved", label: "Beneficiaries", render: (r) => r.beneficiaries_involved ?? "—" },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default RefoSecModule;

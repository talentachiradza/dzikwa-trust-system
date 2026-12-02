import React, { useEffect, useMemo, useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteNutrition } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard, ActivityTable, FormShell } from "@/components/module-utils";

const todayStr = () => new Date().toISOString().slice(0, 10);
const monthKey = (d) => {
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const currentMonthKey = () => monthKey(new Date());
const monthLabel = (key) => {
  const [y, m] = key.split("-");
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString(undefined, { year: "numeric", month: "long" });
};

const NutritionModule = () => {
  const { user } = useAuth();
  const canWrite = canWriteNutrition(user?.role);

  const [nutrition, setNutrition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    pb.collection("nutrition_activities")
      .getFullList({ sort: "-date" })
      .then((r) => !cancelled && setNutrition(r))
      .catch(() => !cancelled && setNutrition([]))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    const mk = currentMonthKey();
    const monthRows = (nutrition || []).filter((r) => monthKey(r.date) === mk);
    const byMonth = {};
    for (const r of nutrition || []) {
      const k = monthKey(r.date);
      if (!byMonth[k]) byMonth[k] = { key: k, reached: 0, sessions: 0 };
      byMonth[k].reached += Number(r.beneficiaries_reached) || 0;
      byMonth[k].sessions += 1;
    }
    const months = Object.values(byMonth).sort((a, z) => (a.key < z.key ? 1 : -1));
    return {
      thisMonth: monthRows.reduce((a, r) => a + (Number(r.beneficiaries_reached) || 0), 0),
      sessionsThisMonth: monthRows.length,
      totalReached: (nutrition || []).reduce((a, r) => a + (Number(r.beneficiaries_reached) || 0), 0),
      totalSessions: (nutrition || []).length,
      months,
    };
  }, [nutrition]);

  const [form, setForm] = useState({ date: todayStr(), beneficiaries_reached: "", support_type: "", location: "", notes: "" });
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const rec = await pb.collection("nutrition_activities").create({
        date: form.date,
        beneficiaries_reached: form.beneficiaries_reached === "" ? null : Number(form.beneficiaries_reached),
        support_type: form.support_type.trim(),
        location: form.location.trim(),
        notes: form.notes.trim(),
      });
      setNutrition((prev) => (prev === null ? [rec] : [rec, ...prev]));
      toast.success("Nutrition activity recorded.");
      setForm({ date: todayStr(), beneficiaries_reached: "", support_type: "", location: "", notes: "" });
    } catch (err) {
      toast.error("Could not save the record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-10">
      <div className="mb-6 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Nutrition — Dzikwa Kitchen</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">School feeding, food parcels &amp; nutrition support</h2>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="activities">Activities</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)}</div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard label="Reached this month" value={stats.thisMonth} caption={`${stats.sessionsThisMonth} activities`} icon={UtensilsCrossed} highlight />
                <KpiCard label="Activities this month" value={stats.sessionsThisMonth} caption="sessions logged" />
                <KpiCard label="Total reached" value={stats.totalReached} caption="all time" />
                <KpiCard label="Total activities" value={stats.totalSessions} caption="all time" />
              </div>

              <div className="mt-8">
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Monthly totals</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Nutrition beneficiaries reached</h3>
                </div>
                {stats.months.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No nutrition activities logged yet.</div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                    {stats.months.map((m) => (
                      <li key={m.key} className="flex items-center justify-between px-4 py-3">
                        <span className="text-sm font-semibold text-foreground">{monthLabel(m.key)}</span>
                        <span className="text-sm text-muted-foreground">
                          <span className="font-bold text-foreground">{m.reached}</span> beneficiaries · {m.sessions} activities
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="activities" className="mt-6">
          {canWrite && (
            <FormShell title="Log nutrition activity" onSubmit={submit} isSaving={saving}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="n-date">Date *</Label><Input id="n-date" type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="n-reached">Beneficiaries reached</Label><Input id="n-reached" type="number" min="0" value={form.beneficiaries_reached} onChange={(e) => setForm((f) => ({ ...f, beneficiaries_reached: e.target.value }))} placeholder="e.g. 45" /></div>
                <div className="space-y-2"><Label htmlFor="n-type">Meals / support provided *</Label><Input id="n-type" required value={form.support_type} onChange={(e) => setForm((f) => ({ ...f, support_type: e.target.value }))} placeholder="e.g. School feeding, Food parcel" /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="n-loc">Location</Label><Input id="n-loc" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Dzivarasekwa 1 Primary" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="n-notes">Notes</Label><Input id="n-notes" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={nutrition}
            columns={[
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "support_type", label: "Meals / support" },
              { key: "beneficiaries_reached", label: "Reached", render: (r) => r.beneficiaries_reached ?? "—" },
              { key: "location", label: "Location", render: (r) => r.location || "—" },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default NutritionModule;

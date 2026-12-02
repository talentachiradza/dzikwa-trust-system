import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";
import { Landmark, Plus, Pencil, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  canViewGrants,
  canWriteGrants,
  canViewFinance,
  grantStatusLabel,
  GRANT_STATUS_STYLES,
  reportingFrequencyLabel,
  GRANT_PROGRAMME_OPTIONS,
  programmeOptionLabel,
  roleLabel,
} from "@/lib/roles";
import { formatCurrency, formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const emptyForm = {
  funder_name: "",
  grant_name: "",
  grant_reference: "",
  start_date: "",
  end_date: "",
  total_amount: "",
  currency: "USD",
  programmes: [],
  objectives: "",
  reporting_frequency: "quarterly",
  next_reporting_deadline: "",
  status: "active",
  linked_expenditures: [],
  linked_beneficiaries: [],
  notes: "",
};

const todayStr = () => new Date().toISOString().slice(0, 10);

const SpecialGrantsPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteGrants(user?.role);
  const canSeeExpenditures = canViewFinance(user?.role);

  const [grants, setGrants] = useState(null);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [expenditures, setExpenditures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadData = () => {
    setLoading(true);
    const reqs = [
      pb.collection("special_grants").getFullList({ sort: "funder_name", expand: "linked_beneficiaries,linked_expenditures" }).then(setGrants).catch(() => setGrants([])),
      pb.collection("beneficiaries").getFullList({ sort: "full_name" }).then(setBeneficiaries).catch(() => {}),
    ];
    if (canSeeExpenditures) {
      reqs.push(pb.collection("expenditures").getFullList({ sort: "-date", expand: "project" }).then(setExpenditures).catch(() => setExpenditures([])));
    }
    Promise.all(reqs).finally(() => setLoading(false));
  };

  useEffect(loadData, [canSeeExpenditures]);

  // Sort: overdue (deadline passed, not completed) first, then by deadline asc.
  const sorted = useMemo(() => {
    if (!grants) return null;
    const today = todayStr();
    return [...grants].sort((a, b) => {
      const aOver = a.status !== "completed" && a.next_reporting_deadline && a.next_reporting_deadline < today;
      const bOver = b.status !== "completed" && b.next_reporting_deadline && b.next_reporting_deadline < today;
      if (aOver !== bOver) return aOver ? -1 : 1;
      const ad = a.next_reporting_deadline || "9999-12-31";
      const bd = b.next_reporting_deadline || "9999-12-31";
      if (ad !== bd) return ad < bd ? -1 : 1;
      return 0;
    });
  }, [grants]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (g) => {
    setEditingId(g.id);
    setForm({
      funder_name: g.funder_name || "",
      grant_name: g.grant_name || "",
      grant_reference: g.grant_reference || "",
      start_date: g.start_date || "",
      end_date: g.end_date || "",
      total_amount: g.total_amount ?? "",
      currency: g.currency || "USD",
      programmes: g.programmes || [],
      objectives: g.objectives || "",
      reporting_frequency: g.reporting_frequency || "quarterly",
      next_reporting_deadline: g.next_reporting_deadline || "",
      status: g.status || "active",
      linked_expenditures: g.linked_expenditures || [],
      linked_beneficiaries: g.linked_beneficiaries || [],
      notes: g.notes || "",
    });
    setOpen(true);
  };

  const toggleArray = (key, id) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.funder_name.trim() || !form.grant_name.trim()) return toast.error("Funder name and grant name are required.");
    setSaving(true);
    const payload = {
      funder_name: form.funder_name.trim(),
      grant_name: form.grant_name.trim(),
      grant_reference: form.grant_reference.trim(),
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      total_amount: form.total_amount === "" ? null : Number(form.total_amount),
      currency: form.currency.trim() || "USD",
      programmes: form.programmes,
      objectives: form.objectives.trim(),
      reporting_frequency: form.reporting_frequency,
      next_reporting_deadline: form.next_reporting_deadline || null,
      status: form.status,
      linked_expenditures: form.linked_expenditures,
      linked_beneficiaries: form.linked_beneficiaries,
      notes: form.notes.trim(),
    };
    try {
      if (editingId) {
        const rec = await pb.collection("special_grants").update(editingId, payload);
        setGrants((prev) => (prev || []).map((g) => (g.id === editingId ? { ...g, ...rec } : g)));
        toast.success("Grant updated.");
      } else {
        const rec = await pb.collection("special_grants").create(payload);
        setGrants((prev) => (prev === null ? [rec] : [rec, ...prev]));
        toast.success("Grant created.");
      }
      setOpen(false);
    } catch (err) {
      toast.error("Could not save the grant.");
    } finally {
      setSaving(false);
    }
  };

  const today = todayStr();

  return (
    <div>
      <Helmet>
        <title>Special Grants — Dzikwa Trust Management System</title>
        <meta name="description" content="Donor-funded grants and projects with reporting obligations at Dzikwa Trust." />
      </Helmet>

      <PageHeader
        kicker={`Special Grants · ${roleLabel(user?.role)}`}
        title="Special Grants (Funded Projects)"
        description="Donor-funded grants with their own reporting obligations — distinct from general donors and donations. Overdue and upcoming reporting deadlines surface first."
      />

      {canWrite && (
        <div className="mb-6 flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" /> Add grant
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingId ? "Edit grant" : "Add grant"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={submit} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="g-funder">Funder name *</Label><Input id="g-funder" required value={form.funder_name} onChange={(e) => setForm((f) => ({ ...f, funder_name: e.target.value }))} /></div>
                  <div className="space-y-2"><Label htmlFor="g-name">Project / grant name *</Label><Input id="g-name" required value={form.grant_name} onChange={(e) => setForm((f) => ({ ...f, grant_name: e.target.value }))} /></div>
                  <div className="space-y-2"><Label htmlFor="g-ref">Grant reference number</Label><Input id="g-ref" value={form.grant_reference} onChange={(e) => setForm((f) => ({ ...f, grant_reference: e.target.value }))} /></div>
                  <div className="space-y-2"><Label htmlFor="g-currency">Currency</Label><Input id="g-currency" value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))} placeholder="USD" /></div>
                  <div className="space-y-2"><Label htmlFor="g-start">Start date</Label><Input id="g-start" type="date" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} /></div>
                  <div className="space-y-2"><Label htmlFor="g-end">End date</Label><Input id="g-end" type="date" value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} /></div>
                  <div className="space-y-2"><Label htmlFor="g-amount">Total grant amount</Label><Input id="g-amount" type="number" min="0" value={form.total_amount} onChange={(e) => setForm((f) => ({ ...f, total_amount: e.target.value }))} /></div>
                  <div className="space-y-2">
                    <Label>Reporting frequency</Label>
                    <Select value={form.reporting_frequency} onValueChange={(v) => setForm((f) => ({ ...f, reporting_frequency: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="semi_annual">Semi-annual</SelectItem>
                        <SelectItem value="annual">Annual</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label htmlFor="g-deadline">Next reporting deadline</Label><Input id="g-deadline" type="date" value={form.next_reporting_deadline} onChange={(e) => setForm((f) => ({ ...f, next_reporting_deadline: e.target.value }))} /></div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="report_due">Report due</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Programmes supported (link one or more)</Label>
                  <div className="flex flex-wrap gap-2">
                    {GRANT_PROGRAMME_OPTIONS.map((p) => (
                      <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-muted/40">
                        <input type="checkbox" checked={form.programmes.includes(p.id)} onChange={() => toggleArray("programmes", p.id)} className="h-4 w-4 accent-primary" />
                        <span>{p.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="g-objectives">Objectives / description</Label>
                  <Textarea id="g-objectives" rows={3} value={form.objectives} onChange={(e) => setForm((f) => ({ ...f, objectives: e.target.value }))} />
                </div>

                {canSeeExpenditures && expenditures.length > 0 && (
                  <div className="space-y-2">
                    <Label>Link expenditures (grant-specific spend)</Label>
                    <ScrollArea className="h-32 rounded-md border border-border p-2">
                      <div className="space-y-1">
                        {expenditures.map((ex) => (
                          <label key={ex.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted/40">
                            <input type="checkbox" checked={form.linked_expenditures.includes(ex.id)} onChange={() => toggleArray("linked_expenditures", ex.id)} className="h-4 w-4 accent-primary" />
                            <span className="truncate">{formatCurrency(ex.amount, { currency: ex.currency || "USD" })} · {formatDate(ex.date)} · {ex.description || "—"}</span>
                          </label>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Link beneficiaries supported under this grant</Label>
                  <ScrollArea className="h-32 rounded-md border border-border p-2">
                    <div className="grid gap-1 sm:grid-cols-2">
                      {beneficiaries.map((b) => (
                        <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted/40">
                          <input type="checkbox" checked={form.linked_beneficiaries.includes(b.id)} onChange={() => toggleArray("linked_beneficiaries", b.id)} className="h-4 w-4 accent-primary" />
                          <span className="truncate">{b.full_name} · {b.beneficiary_id}</span>
                        </label>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="g-notes">Notes</Label>
                  <Textarea id="g-notes" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {editingId ? "Save changes" : "Create grant"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-md" />)}</div>
      ) : !sorted || sorted.length === 0 ? (
        <div className="flex flex-col items-center rounded-md border border-dashed border-border bg-card p-10 text-center">
          <Landmark className="mb-3 h-7 w-7 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">No grants recorded yet.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {sorted.map((g) => {
            const over = g.status !== "completed" && g.next_reporting_deadline && g.next_reporting_deadline < today;
            return (
              <li key={g.id} className="rounded-md border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold tracking-tight text-foreground">{g.funder_name}</h3>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${GRANT_STATUS_STYLES[g.status] || "border-border bg-muted text-muted-foreground"}`}>
                        {grantStatusLabel(g.status)}
                      </span>
                      {over && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/25 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                          <AlertCircle className="h-3 w-3" /> Deadline passed
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-foreground">{g.grant_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {g.grant_reference ? `Ref ${g.grant_reference} · ` : ""}
                      {g.start_date ? `${formatDate(g.start_date)} – ${g.end_date ? formatDate(g.end_date) : "ongoing"}` : "Dates TBD"}
                      {g.total_amount != null ? ` · ${formatCurrency(g.total_amount, { currency: g.currency || "USD" })}` : ""}
                    </p>
                    {(g.programmes || []).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {g.programmes.map((p) => (
                          <span key={p} className="rounded-full border border-accent/25 bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">
                            {programmeOptionLabel(p)}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">
                      Reporting: {reportingFrequencyLabel(g.reporting_frequency)}
                      {g.next_reporting_deadline ? ` · Next deadline ${formatDate(g.next_reporting_deadline)}` : " · No deadline set"}
                    </p>
                    {(g.expand?.linked_beneficiaries?.length || g.linked_beneficiaries?.length) ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {(g.expand?.linked_beneficiaries?.length || g.linked_beneficiaries.length)} linked beneficiaries
                      </p>
                    ) : null}
                    {canSeeExpenditures && (g.expand?.linked_expenditures?.length || g.linked_expenditures?.length) ? (
                      <p className="text-xs text-muted-foreground">
                        {(g.expand?.linked_expenditures?.length || g.linked_expenditures.length)} linked expenditures
                      </p>
                    ) : null}
                  </div>
                  {canWrite && (
                    <Button variant="outline" size="sm" onClick={() => openEdit(g)}>
                      <Pencil className="mr-2 h-4 w-4" /> Edit
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default SpecialGrantsPage;

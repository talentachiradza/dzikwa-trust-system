import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Plus, Wallet, Building2, User, Landmark, BarChart3, Search } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteDonors, programmeOptionLabel } from "@/lib/roles";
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
        <Plus className="mr-2 h-4 w-4" /> Save record
      </Button>
    </div>
  </form>
);

const donorTypeIcon = (t) =>
  t === "corporate" ? Building2 : t === "foundation" ? Landmark : User;

const statusStyle = (s) =>
  s === "received"
    ? "bg-primary/10 text-primary border-primary/25"
    : s === "allocated"
      ? "bg-accent/10 text-accent border-accent/25"
      : "bg-muted text-muted-foreground border-border";

const DonorDonationPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteDonors(user?.role);

  const [donors, setDonors] = useState(null);
  const [donations, setDonations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [donQuery, setDonQuery] = useState("");
  const [donorQuery, setDonorQuery] = useState("");

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("donors").getFullList({ sort: "donor_name" }).then(setDonors).catch(() => setDonors([])),
      pb.collection("donations").getFullList({ sort: "-date", expand: "donor" }).then(setDonations).catch(() => setDonations([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const donorById = useMemo(() => {
    const m = {};
    for (const d of donors || []) m[d.id] = d;
    return m;
  }, [donors]);

  const stats = useMemo(() => {
    const list = donations || [];
    const total = list.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
    const received = list.filter((d) => d.status === "received").reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
    const allocated = list.filter((d) => d.status === "allocated").reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
    const reported = list.filter((d) => d.status === "reported").reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
    return { total, received, allocated, reported, donorCount: (donors || []).length, donationCount: list.length };
  }, [donations, donors]);

  // --- report aggregations ---
  const byProgramme = useMemo(() => {
    const m = {};
    for (const d of donations || []) {
      const p = d.programme || "unrestricted";
      m[p] = (m[p] || 0) + (Number(d.amount) || 0);
    }
    return m;
  }, [donations]);

  const byMonth = useMemo(() => {
    const m = {};
    for (const d of donations || []) {
      if (!d.date) continue;
      const key = String(d.date).slice(0, 7); // YYYY-MM
      m[key] = (m[key] || 0) + (Number(d.amount) || 0);
    }
    return Object.entries(m)
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .slice(0, 12);
  }, [donations]);

  const byDonor = useMemo(() => {
    const m = {};
    for (const d of donations || []) {
      const id = d.donor;
      m[id] = (m[id] || 0) + (Number(d.amount) || 0);
    }
    return Object.entries(m)
      .map(([id, total]) => ({ id, name: donorById[id]?.donor_name || "—", total }))
      .sort((a, b) => b.total - a.total);
  }, [donations, donorById]);

  const maxProgramme = Math.max(1, ...Object.values(byProgramme));
  const maxDonor = Math.max(1, ...byDonor.map((d) => d.total));
  const maxMonth = Math.max(1, ...byMonth.map(([, v]) => v));

  const filteredDonations = useMemo(() => {
    const q = donQuery.trim().toLowerCase();
    if (!q) return donations || [];
    return (donations || []).filter((d) => {
      const name = d.expand?.donor?.donor_name || "";
      return [name, d.reference, d.programme, d.status, d.notes].filter(Boolean).some((f) => f.toLowerCase().includes(q));
    });
  }, [donations, donQuery]);

  const filteredDonors = useMemo(() => {
    const q = donorQuery.trim().toLowerCase();
    if (!q) return donors || [];
    return (donors || []).filter((d) => {
      return [d.donor_name, d.organisation, d.contact_email, d.contact_phone, d.donor_type].filter(Boolean).some((f) => f.toLowerCase().includes(q));
    });
  }, [donors, donorQuery]);

  const createRecord = (collection, payload, setter, expand = "donor") => async (e) => {
    e.preventDefault();
    setSaving((s) => ({ ...s, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      const expanded = expand ? await pb.collection(collection).getOne(rec.id, { expand }) : rec;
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

  // --- donor form ---
  const [dForm, setDForm] = useState({ donor_name: "", organisation: "", contact_email: "", contact_phone: "", address: "", donor_type: "individual", notes: "" });
  const submitDonor = async (e) => {
    if (!dForm.donor_name.trim()) return toast.error("Donor name is required.");
    const ok = await createRecord("donors", {
      donor_name: dForm.donor_name.trim(),
      organisation: dForm.organisation.trim(),
      contact_email: dForm.contact_email.trim(),
      contact_phone: dForm.contact_phone.trim(),
      address: dForm.address.trim(),
      donor_type: dForm.donor_type,
      notes: dForm.notes.trim(),
    }, setDonors, null)(e);
    if (ok) setDForm({ donor_name: "", organisation: "", contact_email: "", contact_phone: "", address: "", donor_type: "individual", notes: "" });
  };

  // --- donation form ---
  const [donForm, setDonForm] = useState({ donor: "", amount: "", currency: "USD", date: new Date().toISOString().slice(0, 10), programme: "unrestricted", status: "received", reference: "", notes: "" });
  const submitDonation = async (e) => {
    if (!donForm.donor) return toast.error("Select a donor first.");
    if (donForm.amount === "" || Number(donForm.amount) <= 0) return toast.error("Enter a valid amount.");
    const ok = await createRecord("donations", {
      donor: donForm.donor,
      amount: Number(donForm.amount),
      currency: donForm.currency,
      date: donForm.date,
      programme: donForm.programme,
      status: donForm.status,
      reference: donForm.reference.trim(),
      notes: donForm.notes.trim(),
    }, setDonations, "donor")(e);
    if (ok) setDonForm({ donor: "", amount: "", currency: "USD", date: new Date().toISOString().slice(0, 10), programme: "unrestricted", status: "received", reference: "", notes: "" });
  };

  return (
    <div>
      <Helmet>
        <title>Donors &amp; Donations — Dzikwa Trust Management System</title>
        <meta name="description" content="Donor records and donation tracking with a report view of totals by programme, month, and donor." />
      </Helmet>

      <PageHeader
        kicker="Cross-cutting module · Donors & Donations"
        title="Donors & Donations"
        description="Donor records (individual, corporate, foundation) and donation tracking, with a report view of totals by programme, by month, and by donor."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Total donations" value={formatCurrency(stats.total)} caption={`${stats.donationCount} donations on record`} icon={Wallet} highlight />
            <KpiCard label="Donors" value={stats.donorCount} caption="individual / corporate / foundation" icon={Wallet} />
            <KpiCard label="Received" value={formatCurrency(stats.received)} caption="awaiting allocation" icon={Wallet} />
            <KpiCard label="Reported" value={formatCurrency(stats.reported)} caption="reported to donors / board" icon={BarChart3} />
          </>
        )}
      </div>

      <Tabs defaultValue="donations">
        <TabsList className="flex-wrap">
          <TabsTrigger value="donations">Donations</TabsTrigger>
          <TabsTrigger value="donors">Donors</TabsTrigger>
          <TabsTrigger value="report">Report</TabsTrigger>
        </TabsList>

        {/* Donations */}
        <TabsContent value="donations" className="mt-6">
          {canWrite && (
            <FormShell title="Record donation" onSubmit={submitDonation} isSaving={saving.donations}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label>Donor *</Label>
                  <Select value={donForm.donor} onValueChange={(v) => setDonForm((f) => ({ ...f, donor: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select donor" /></SelectTrigger>
                    <SelectContent>
                      {(donors || []).map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.donor_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="dn-amount">Amount *</Label><Input id="dn-amount" type="number" min="0" step="0.01" required value={donForm.amount} onChange={(e) => setDonForm((f) => ({ ...f, amount: e.target.value }))} placeholder="e.g. 500" /></div>
                <div className="space-y-2"><Label htmlFor="dn-currency">Currency</Label><Input id="dn-currency" value={donForm.currency} onChange={(e) => setDonForm((f) => ({ ...f, currency: e.target.value }))} placeholder="USD" /></div>
                <div className="space-y-2"><Label htmlFor="dn-date">Date *</Label><Input id="dn-date" type="date" required value={donForm.date} onChange={(e) => setDonForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Programme designated</Label>
                  <Select value={donForm.programme} onValueChange={(v) => setDonForm((f) => ({ ...f, programme: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="education">Education</SelectItem>
                      <SelectItem value="wellbeing">Wellbeing</SelectItem>
                      <SelectItem value="edu4talent">Edu4Talent</SelectItem>
                      <SelectItem value="refosec">RefoSec</SelectItem>
                      <SelectItem value="unrestricted">Unrestricted</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={donForm.status} onValueChange={(v) => setDonForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="received">Received</SelectItem><SelectItem value="allocated">Allocated</SelectItem><SelectItem value="reported">Reported</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="dn-ref">Reference</Label><Input id="dn-ref" value={donForm.reference} onChange={(e) => setDonForm((f) => ({ ...f, reference: e.target.value }))} placeholder="Invoice / receipt no." /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="dn-notes">Notes</Label><Textarea id="dn-notes" rows={2} value={donForm.notes} onChange={(e) => setDonForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}

          <div className="mb-4 relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={donQuery} onChange={(e) => setDonQuery(e.target.value)} placeholder="Search donor, reference, programme…" className="pl-9" />
          </div>

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : filteredDonations.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">{donQuery ? "No donations match your search." : "No donations recorded yet."}</div>
          ) : (
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Donor</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Programme</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredDonations.map((d) => (
                      <tr key={d.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3 font-semibold text-foreground">{d.expand?.donor?.donor_name || "—"}</td>
                        <td className="px-4 py-3 font-bold text-foreground">{formatCurrency(d.amount, { currency: d.currency || "USD" })}</td>
                        <td className="px-4 py-3">{formatDate(d.date)}</td>
                        <td className="px-4 py-3">{programmeOptionLabel(d.programme)}</td>
                        <td className="px-4 py-3"><span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusStyle(d.status)}`}>{d.status}</span></td>
                        <td className="px-4 py-3 text-muted-foreground">{d.reference || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Donors */}
        <TabsContent value="donors" className="mt-6">
          {canWrite && (
            <FormShell title="Add donor" onSubmit={submitDonor} isSaving={saving.donors}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="d-name">Donor name *</Label><Input id="d-name" required value={dForm.donor_name} onChange={(e) => setDForm((f) => ({ ...f, donor_name: e.target.value }))} placeholder="e.g. Kuchenberg Foundation" /></div>
                <div className="space-y-2"><Label htmlFor="d-org">Organisation</Label><Input id="d-org" value={dForm.organisation} onChange={(e) => setDForm((f) => ({ ...f, organisation: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Donor type *</Label>
                  <Select value={dForm.donor_type} onValueChange={(v) => setDForm((f) => ({ ...f, donor_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="individual">Individual</SelectItem><SelectItem value="corporate">Corporate</SelectItem><SelectItem value="foundation">Foundation</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="d-email">Contact email</Label><Input id="d-email" type="email" value={dForm.contact_email} onChange={(e) => setDForm((f) => ({ ...f, contact_email: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="d-phone">Contact phone</Label><Input id="d-phone" value={dForm.contact_phone} onChange={(e) => setDForm((f) => ({ ...f, contact_phone: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="d-addr">Address</Label><Input id="d-addr" value={dForm.address} onChange={(e) => setDForm((f) => ({ ...f, address: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="d-notes">Notes</Label><Textarea id="d-notes" rows={2} value={dForm.notes} onChange={(e) => setDForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}</div>
          ) : (donors || []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No donors recorded yet.</div>
          ) : (
            <>
              <div className="mb-4 relative max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={donorQuery} onChange={(e) => setDonorQuery(e.target.value)} placeholder="Search donor, organisation, email…" className="pl-9" />
              </div>
              {filteredDonors.length === 0 ? (
                <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No donors match your search.</div>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                  {filteredDonors.map((d) => {
                    const TypeIcon = donorTypeIcon(d.donor_type);
                    return (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><TypeIcon className="h-4 w-4" strokeWidth={1.8} /></span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{d.donor_name}</p>
                            <p className="truncate text-xs text-muted-foreground">{d.organisation || "—"} · {d.contact_email || d.contact_phone || "No contact"}</p>
                          </div>
                        </div>
                        <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">{d.donor_type}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </TabsContent>

        {/* Report */}
        <TabsContent value="report" className="mt-6">
          {loading ? (
            <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-md" />)}</div>
          ) : (
            <div className="space-y-8">
              {/* By programme */}
              <section>
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">By programme</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Total donations per programme</h3>
                </div>
                <ul className="space-y-3">
                  {["education", "wellbeing", "edu4talent", "refosec", "unrestricted"].map((p) => {
                    const total = byProgramme[p] || 0;
                    return (
                      <li key={p}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="font-semibold text-foreground">{programmeOptionLabel(p)}</span>
                          <span className="font-bold text-foreground">{formatCurrency(total)}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(total / maxProgramme) * 100}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* By month */}
              <section>
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">By month</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Donations by month (most recent first)</h3>
                </div>
                {byMonth.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">No dated donations yet.</div>
                ) : (
                  <ul className="space-y-3">
                    {byMonth.map(([month, total]) => (
                      <li key={month}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="font-semibold text-foreground">{month}</span>
                          <span className="font-bold text-foreground">{formatCurrency(total)}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${(total / maxMonth) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* By donor */}
              <section>
                <div className="mb-4 border-b border-border pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">By donor</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">Total donations per donor</h3>
                </div>
                {byDonor.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">No donations yet.</div>
                ) : (
                  <ul className="space-y-3">
                    {byDonor.map((d) => (
                      <li key={d.id}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="font-semibold text-foreground">{d.name}</span>
                          <span className="font-bold text-foreground">{formatCurrency(d.total)}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(d.total / maxDonor) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default DonorDonationPage;

import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";
import { Loader2, Plus, Handshake, Mail, Phone, Users2, Search } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteSponsorship } from "@/lib/roles";
import { initials } from "@/lib/beneficiaries";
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

const statusStyle = (s) =>
  s === "active"
    ? "bg-primary/10 text-primary border-primary/25"
    : "bg-muted text-muted-foreground border-border";

const SponsorshipPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteSponsorship(user?.role);

  const [sponsors, setSponsors] = useState(null);
  const [comms, setComms] = useState(null);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [activeSponsor, setActiveSponsor] = useState("");
  const [sponsorQuery, setSponsorQuery] = useState("");

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("sponsors").getFullList({ sort: "sponsor_name", expand: "beneficiaries" }).then(setSponsors).catch(() => setSponsors([])),
      pb.collection("sponsor_communications").getFullList({ sort: "-date", expand: "sponsor" }).then(setComms).catch(() => setComms([])),
      pb.collection("beneficiaries").getFullList({ sort: "full_name" }).then(setBeneficiaries).catch(() => setBeneficiaries([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const stats = useMemo(() => {
    const list = sponsors || [];
    const active = list.filter((s) => s.status === "active").length;
    const lapsed = list.filter((s) => s.status === "lapsed").length;
    const childrenSponsored = new Set();
    for (const s of list) for (const b of s.expand?.beneficiaries || []) childrenSponsored.add(b.id);
    const monthly = list.filter((s) => s.status === "active").reduce((acc, s) => acc + (Number(s.monthly_amount) || 0), 0);
    return { total: list.length, active, lapsed, childrenSponsored: childrenSponsored.size, monthly };
  }, [sponsors]);

  const benById = useMemo(() => {
    const m = {};
    for (const b of beneficiaries) m[b.id] = b;
    return m;
  }, [beneficiaries]);

  const filteredSponsors = useMemo(() => {
    const q = sponsorQuery.trim().toLowerCase();
    if (!q) return sponsors || [];
    return (sponsors || []).filter((s) => {
      return [s.sponsor_name, s.organisation, s.contact_email, s.contact_phone, s.status].filter(Boolean).some((f) => f.toLowerCase().includes(q));
    });
  }, [sponsors, sponsorQuery]);

  const sponsorComms = useMemo(
    () => (comms || []).filter((c) => !activeSponsor || c.sponsor === activeSponsor),
    [comms, activeSponsor],
  );

  const createRecord = (collection, payload, setter) => async (e) => {
    e.preventDefault();
    setSaving((s) => ({ ...s, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      const expanded = await pb.collection(collection).getOne(rec.id, { expand: "sponsor,beneficiaries" });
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

  // --- sponsor form ---
  const [sForm, setSForm] = useState({
    sponsor_name: "", organisation: "", contact_email: "", contact_phone: "",
    address: "", start_date: new Date().toISOString().slice(0, 10), status: "active",
    monthly_amount: "", notes: "", beneficiaries: [],
  });
  const toggleBen = (id) =>
    setSForm((f) => ({ ...f, beneficiaries: f.beneficiaries.includes(id) ? f.beneficiaries.filter((x) => x !== id) : [...f.beneficiaries, id] }));

  const submitSponsor = async (e) => {
    if (!sForm.sponsor_name.trim()) return toast.error("Sponsor name is required.");
    setSaving((s) => ({ ...s, sponsors: true }));
    try {
      const rec = await pb.collection("sponsors").create({
        sponsor_name: sForm.sponsor_name.trim(),
        organisation: sForm.organisation.trim(),
        contact_email: sForm.contact_email.trim(),
        contact_phone: sForm.contact_phone.trim(),
        address: sForm.address.trim(),
        start_date: sForm.start_date || null,
        status: sForm.status,
        monthly_amount: sForm.monthly_amount === "" ? null : Number(sForm.monthly_amount),
        notes: sForm.notes.trim(),
        beneficiaries: sForm.beneficiaries,
      });
      const expanded = await pb.collection("sponsors").getOne(rec.id, { expand: "beneficiaries" });
      setSponsors((prev) => (prev === null ? [expanded] : [...(prev || []), expanded].sort((a, b) => a.sponsor_name.localeCompare(b.sponsor_name))));
      toast.success("Sponsor added.");
      setSForm({ sponsor_name: "", organisation: "", contact_email: "", contact_phone: "", address: "", start_date: new Date().toISOString().slice(0, 10), status: "active", monthly_amount: "", notes: "", beneficiaries: [] });
    } catch (err) {
      toast.error("Could not save the sponsor.");
    } finally {
      setSaving((s) => ({ ...s, sponsors: false }));
    }
  };

  // --- communication form ---
  const [cForm, setCForm] = useState({ sponsor: "", date: new Date().toISOString().slice(0, 10), channel: "email", subject: "", notes: "" });
  const submitComm = async (e) => {
    if (!cForm.sponsor) return toast.error("Select a sponsor first.");
    const ok = await createRecord("sponsor_communications", {
      sponsor: cForm.sponsor,
      date: cForm.date,
      channel: cForm.channel,
      subject: cForm.subject.trim(),
      notes: cForm.notes.trim(),
    }, setComms)(e);
    if (ok) setCForm({ sponsor: "", date: new Date().toISOString().slice(0, 10), channel: "email", subject: "", notes: "" });
  };

  return (
    <div>
      <Helmet>
        <title>Sponsorship — Dzikwa Trust Management System</title>
        <meta name="description" content="Sponsors supporting Dzivarasekwa children, with a log of updates and communications sent to each sponsor." />
      </Helmet>

      <PageHeader
        kicker="Cross-cutting module · Sponsorship"
        title="Sponsorship"
        description="Sponsors funding a child's education and care, linked to beneficiary records, with a log of updates and communications sent to each sponsor."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Active sponsors" value={stats.active} caption={`${stats.total} total on record`} icon={Handshake} highlight />
            <KpiCard label="Children sponsored" value={stats.childrenSponsored} caption="linked to a sponsor" icon={Users2} />
            <KpiCard label="Monthly committed" value={formatCurrency(stats.monthly)} caption="from active sponsors" icon={Handshake} />
            <KpiCard label="Lapsed" value={stats.lapsed} caption="sponsorships ended" icon={Handshake} />
          </>
        )}
      </div>

      <Tabs defaultValue="sponsors">
        <TabsList className="flex-wrap">
          <TabsTrigger value="sponsors">Sponsors</TabsTrigger>
          <TabsTrigger value="communications">Communications</TabsTrigger>
        </TabsList>

        {/* Sponsors */}
        <TabsContent value="sponsors" className="mt-6">
          {canWrite && (
            <FormShell title="Add sponsor" onSubmit={submitSponsor} isSaving={saving.sponsors}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="s-name">Sponsor name *</Label><Input id="s-name" required value={sForm.sponsor_name} onChange={(e) => setSForm((f) => ({ ...f, sponsor_name: e.target.value }))} placeholder="e.g. Sarah Whitfield" /></div>
                <div className="space-y-2"><Label htmlFor="s-org">Organisation</Label><Input id="s-org" value={sForm.organisation} onChange={(e) => setSForm((f) => ({ ...f, organisation: e.target.value }))} placeholder="e.g. Whitfield Family Trust" /></div>
                <div className="space-y-2"><Label htmlFor="s-email">Contact email</Label><Input id="s-email" type="email" value={sForm.contact_email} onChange={(e) => setSForm((f) => ({ ...f, contact_email: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="s-phone">Contact phone</Label><Input id="s-phone" value={sForm.contact_phone} onChange={(e) => setSForm((f) => ({ ...f, contact_phone: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="s-start">Sponsorship start date</Label><Input id="s-start" type="date" value={sForm.start_date} onChange={(e) => setSForm((f) => ({ ...f, start_date: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={sForm.status} onValueChange={(v) => setSForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="lapsed">Lapsed</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="s-monthly">Monthly amount (USD)</Label><Input id="s-monthly" type="number" min="0" value={sForm.monthly_amount} onChange={(e) => setSForm((f) => ({ ...f, monthly_amount: e.target.value }))} placeholder="e.g. 45" /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="s-addr">Address</Label><Input id="s-addr" value={sForm.address} onChange={(e) => setSForm((f) => ({ ...f, address: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="s-notes">Notes</Label><Textarea id="s-notes" rows={2} value={sForm.notes} onChange={(e) => setSForm((f) => ({ ...f, notes: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3">
                  <Label>Sponsored beneficiaries</Label>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {beneficiaries.map((b) => (
                      <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm transition-colors hover:bg-muted/40">
                        <input type="checkbox" checked={sForm.beneficiaries.includes(b.id)} onChange={() => toggleBen(b.id)} className="h-4 w-4 accent-primary" />
                        <span className="truncate text-foreground">{b.full_name}</span>
                        <span className="ml-auto font-mono text-[10px] text-muted-foreground">{b.beneficiary_id}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </FormShell>
          )}

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-md" />)}</div>
          ) : (sponsors || []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No sponsors recorded yet.</div>
          ) : (
            <>
              <div className="mb-4 relative max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={sponsorQuery} onChange={(e) => setSponsorQuery(e.target.value)} placeholder="Search sponsor, organisation, email…" className="pl-9" />
              </div>
              {filteredSponsors.length === 0 ? (
                <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No sponsors match your search.</div>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                  {filteredSponsors.map((s) => (
                    <li key={s.id} className="px-4 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground">{s.sponsor_name}</p>
                          <p className="text-xs text-muted-foreground">{s.organisation || "Individual sponsor"}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            {s.contact_email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {s.contact_email}</span>}
                            {s.contact_phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {s.contact_phone}</span>}
                            {s.start_date && <span>Since {formatDate(s.start_date)}</span>}
                            {s.monthly_amount ? <span className="font-semibold text-foreground">{formatCurrency(s.monthly_amount)}/mo</span> : null}
                          </div>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusStyle(s.status)}`}>{s.status}</span>
                      </div>
                      {(s.expand?.beneficiaries || []).length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(s.expand?.beneficiaries || []).map((b) => (
                            <Link key={b.id} to={`/beneficiaries/${b.id}`} className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1 text-xs transition-colors hover:bg-muted/50">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary">{initials(b.full_name)}</span>
                              <span className="font-semibold text-foreground">{b.full_name}</span>
                              <span className="font-mono text-[10px] text-muted-foreground">{b.beneficiary_id}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                      {s.notes && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{s.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </TabsContent>

        {/* Communications */}
        <TabsContent value="communications" className="mt-6">
          {canWrite && (
            <FormShell title="Log sponsor communication" onSubmit={submitComm} isSaving={saving.sponsor_communications}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label>Sponsor *</Label>
                  <Select value={cForm.sponsor} onValueChange={(v) => setCForm((f) => ({ ...f, sponsor: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select sponsor" /></SelectTrigger>
                    <SelectContent>
                      {(sponsors || []).map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.sponsor_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="c-date">Date *</Label><Input id="c-date" type="date" required value={cForm.date} onChange={(e) => setCForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Channel</Label>
                  <Select value={cForm.channel} onValueChange={(v) => setCForm((f) => ({ ...f, channel: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="phone">Phone</SelectItem>
                      <SelectItem value="letter">Letter</SelectItem>
                      <SelectItem value="meeting">Meeting</SelectItem>
                      <SelectItem value="report">Report</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="c-subject">Subject</Label><Input id="c-subject" value={cForm.subject} onChange={(e) => setCForm((f) => ({ ...f, subject: e.target.value }))} placeholder="e.g. Termly progress report sent" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="c-notes">Notes</Label><Textarea id="c-notes" rows={2} value={cForm.notes} onChange={(e) => setCForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}

          <div className="mb-4 max-w-sm space-y-2">
            <Label>Filter by sponsor</Label>
            <Select value={activeSponsor || "all"} onValueChange={(v) => setActiveSponsor(v === "all" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="All sponsors" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sponsors</SelectItem>
                {(sponsors || []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.sponsor_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : sponsorComms.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No communications logged yet.</div>
          ) : (
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Sponsor</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Channel</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sponsorComms.map((c) => (
                      <tr key={c.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3 font-semibold text-foreground">{c.expand?.sponsor?.sponsor_name || "—"}</td>
                        <td className="px-4 py-3">{formatDate(c.date)}</td>
                        <td className="px-4 py-3 capitalize">{c.channel || "—"}</td>
                        <td className="px-4 py-3">{c.subject || "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{c.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SponsorshipPage;

import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";
import { HeartHandshake, Users, ArrowRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteVisitorsVolunteers, roleLabel } from "@/lib/roles";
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
import { KpiCard, ActivityTable, FormShell, StaffSelect } from "@/components/module-utils";

const todayStr = () => new Date().toISOString().slice(0, 10);

const VisitorsVolunteersPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteVisitorsVolunteers(user?.role);

  const [visitors, setVisitors] = useState(null);
  const [volunteers, setVolunteers] = useState(null);
  const [donations, setDonations] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});

  useEffect(() => {
    let cancelled = false;
    const reqs = [
      pb.collection("visitors").getFullList({ sort: "-visit_date", expand: "hosted_by" }).then((r) => !cancelled && setVisitors(r)).catch(() => !cancelled && setVisitors([])),
      pb.collection("volunteers").getFullList({ sort: "volunteer_name", expand: "supervising_staff" }).then((r) => !cancelled && setVolunteers(r)).catch(() => !cancelled && setVolunteers([])),
      pb.collection("users").getFullList({ sort: "name" }).then((r) => !cancelled && setStaff(r)).catch(() => {}),
      pb.collection("donations").getFullList({ sort: "-date", expand: "donor" }).then((r) => !cancelled && setDonations(r)).catch(() => !cancelled && setDonations([])),
    ];
    Promise.all(reqs).finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    const activeVol = (volunteers || []).filter((v) => v.status === "active").length;
    const totalHours = (volunteers || []).reduce((a, v) => a + (Number(v.hours_logged) || 0), 0);
    const totalDonations = donations.reduce((a, d) => a + (Number(d.amount) || 0), 0);
    return { visitors: (visitors || []).length, activeVol, totalHours, totalDonations, donationCount: donations.length };
  }, [visitors, volunteers, donations]);

  const createRecord = (collection, payload, setter) => async (e) => {
    e.preventDefault();
    setSaving((p) => ({ ...p, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      const expanded = await pb.collection(collection).getOne(rec.id, { expand: "hosted_by,supervising_staff" }).catch(() => rec);
      setter((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Recorded.");
      return true;
    } catch (err) {
      toast.error("Could not save the record.");
      return false;
    } finally {
      setSaving((p) => ({ ...p, [collection]: false }));
    }
  };

  // --- Visitors form ---
  const [vForm, setVForm] = useState({ visitor_name: "", organisation: "", visit_date: todayStr(), purpose: "", hosted_by: "", notes: "" });
  const submitVisitor = async (e) => {
    if (!vForm.visitor_name.trim()) return toast.error("Visitor name is required.");
    const ok = await createRecord("visitors", {
      visitor_name: vForm.visitor_name.trim(), organisation: vForm.organisation.trim(),
      visit_date: vForm.visit_date, purpose: vForm.purpose.trim(),
      hosted_by: vForm.hosted_by || null, notes: vForm.notes.trim(),
    }, setVisitors)(e);
    if (ok) setVForm({ visitor_name: "", organisation: "", visit_date: todayStr(), purpose: "", hosted_by: "", notes: "" });
  };

  // --- Volunteers form ---
  const [volForm, setVolForm] = useState({ volunteer_name: "", contact_email: "", contact_phone: "", skill_area: "", start_date: todayStr(), status: "active", hours_logged: "", supervising_staff: "", notes: "" });
  const submitVolunteer = async (e) => {
    if (!volForm.volunteer_name.trim()) return toast.error("Volunteer name is required.");
    const ok = await createRecord("volunteers", {
      volunteer_name: volForm.volunteer_name.trim(), contact_email: volForm.contact_email.trim(),
      contact_phone: volForm.contact_phone.trim(), skill_area: volForm.skill_area.trim(),
      start_date: volForm.start_date || null, status: volForm.status,
      hours_logged: volForm.hours_logged === "" ? null : Number(volForm.hours_logged),
      supervising_staff: volForm.supervising_staff || null, notes: volForm.notes.trim(),
    }, setVolunteers)(e);
    if (ok) setVolForm({ volunteer_name: "", contact_email: "", contact_phone: "", skill_area: "", start_date: todayStr(), status: "active", hours_logged: "", supervising_staff: "", notes: "" });
  };

  const staffName = (id) => {
    const s = staff.find((x) => x.id === id);
    return s ? s.name || s.email : "—";
  };

  return (
    <div>
      <Helmet>
        <title>Visitors, Donations &amp; Volunteers — Dzikwa Trust Management System</title>
        <meta name="description" content="Visitors log, volunteer records and donations overview at Dzikwa Trust." />
      </Helmet>

      <PageHeader
        kicker={`Visitors, Donations & Volunteers · ${roleLabel(user?.role)}`}
        title="Visitors, Donations & Volunteers"
        description="Log visits, manage volunteer records, and see donations at a glance. Donations link to the full Donor & Donations module."
      />

      <Tabs defaultValue="visitors">
        <TabsList className="flex-wrap">
          <TabsTrigger value="visitors">Visitors</TabsTrigger>
          <TabsTrigger value="volunteers">Volunteers</TabsTrigger>
          <TabsTrigger value="donations">Donations</TabsTrigger>
        </TabsList>

        {/* Visitors */}
        <TabsContent value="visitors" className="mt-6">
          {loading ? (
            <Skeleton className="h-28 w-full rounded-md" />
          ) : (
            <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
              <KpiCard label="Total visits" value={stats.visitors} caption="all logged visits" icon={HeartHandshake} highlight />
              <KpiCard label="Active volunteers" value={stats.activeVol} caption="currently engaged" icon={Users} />
              <KpiCard label="Volunteer hours" value={stats.totalHours} caption="logged across all volunteers" />
            </div>
          )}
          {canWrite && (
            <FormShell title="Log visitor" onSubmit={submitVisitor} isSaving={saving.visitors}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="v-name">Visitor name *</Label><Input id="v-name" required value={vForm.visitor_name} onChange={(e) => setVForm((f) => ({ ...f, visitor_name: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="v-org">Organisation</Label><Input id="v-org" value={vForm.organisation} onChange={(e) => setVForm((f) => ({ ...f, organisation: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="v-date">Visit date *</Label><Input id="v-date" type="date" required value={vForm.visit_date} onChange={(e) => setVForm((f) => ({ ...f, visit_date: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="v-purpose">Purpose of visit</Label><Input id="v-purpose" value={vForm.purpose} onChange={(e) => setVForm((f) => ({ ...f, purpose: e.target.value }))} /></div>
                <div className="space-y-2"><Label>Hosted by (staff)</Label><StaffSelect staff={staff} value={vForm.hosted_by} onChange={(v) => setVForm((f) => ({ ...f, hosted_by: v }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="v-notes">Notes</Label><Textarea id="v-notes" rows={2} value={vForm.notes} onChange={(e) => setVForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={visitors}
            columns={[
              { key: "visitor_name", label: "Visitor" },
              { key: "organisation", label: "Organisation", render: (r) => r.organisation || "—" },
              { key: "visit_date", label: "Date", render: (r) => formatDate(r.visit_date) },
              { key: "purpose", label: "Purpose", render: (r) => r.purpose || "—" },
              { key: "hosted_by", label: "Hosted by", render: (r) => r.expand?.hosted_by?.name || staffName(r.hosted_by) },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>

        {/* Volunteers */}
        <TabsContent value="volunteers" className="mt-6">
          {canWrite && (
            <FormShell title="Add volunteer record" onSubmit={submitVolunteer} isSaving={saving.volunteers}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="vol-name">Volunteer name *</Label><Input id="vol-name" required value={volForm.volunteer_name} onChange={(e) => setVolForm((f) => ({ ...f, volunteer_name: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="vol-email">Contact email</Label><Input id="vol-email" type="email" value={volForm.contact_email} onChange={(e) => setVolForm((f) => ({ ...f, contact_email: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="vol-phone">Contact phone</Label><Input id="vol-phone" value={volForm.contact_phone} onChange={(e) => setVolForm((f) => ({ ...f, contact_phone: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="vol-skill">Area of skill / interest</Label><Input id="vol-skill" value={volForm.skill_area} onChange={(e) => setVolForm((f) => ({ ...f, skill_area: e.target.value }))} placeholder="e.g. Tutoring, sports coaching, arts" /></div>
                <div className="space-y-2"><Label htmlFor="vol-start">Start date</Label><Input id="vol-start" type="date" value={volForm.start_date} onChange={(e) => setVolForm((f) => ({ ...f, start_date: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={volForm.status} onValueChange={(v) => setVolForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="vol-hours">Hours logged</Label><Input id="vol-hours" type="number" min="0" value={volForm.hours_logged} onChange={(e) => setVolForm((f) => ({ ...f, hours_logged: e.target.value }))} /></div>
                <div className="space-y-2"><Label>Supervising staff</Label><StaffSelect staff={staff} value={volForm.supervising_staff} onChange={(v) => setVolForm((f) => ({ ...f, supervising_staff: v }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="vol-notes">Notes</Label><Textarea id="vol-notes" rows={2} value={volForm.notes} onChange={(e) => setVolForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={volunteers}
            columns={[
              { key: "volunteer_name", label: "Volunteer" },
              { key: "contact_email", label: "Email", render: (r) => r.contact_email || "—" },
              { key: "contact_phone", label: "Phone", render: (r) => r.contact_phone || "—" },
              { key: "skill_area", label: "Skill / interest", render: (r) => r.skill_area || "—" },
              { key: "start_date", label: "Started", render: (r) => (r.start_date ? formatDate(r.start_date) : "—") },
              { key: "status", label: "Status", render: (r) => <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${r.status === "active" ? "bg-primary/10 text-primary border-primary/25" : "bg-muted text-muted-foreground border-border"}`}>{r.status}</span> },
              { key: "hours_logged", label: "Hours", render: (r) => r.hours_logged ?? "—" },
              { key: "supervising_staff", label: "Supervisor", render: (r) => r.expand?.supervising_staff?.name || staffName(r.supervising_staff) },
            ]}
          />
        </TabsContent>

        {/* Donations — surfaces the existing Donor & Donations module */}
        <TabsContent value="donations" className="mt-6">
          <div className="mb-6 flex items-center justify-between rounded-md border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <Wallet className="h-6 w-6 text-accent" strokeWidth={1.8} />
              <div>
                <p className="text-sm font-semibold text-foreground">Donations are managed in the Donor &amp; Donations module</p>
                <p className="text-xs text-muted-foreground">This view summarises them — no duplicate records are created here.</p>
              </div>
            </div>
            <Link to="/donors" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
              Open Donor &amp; Donations <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <Skeleton className="h-28 w-full rounded-md" />
          ) : (
            <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
              <KpiCard label="Total donations" value={formatCurrency(stats.totalDonations)} caption={`${stats.donationCount} donations`} icon={Wallet} highlight />
              <KpiCard label="Donation count" value={stats.donationCount} caption="all recorded" />
              <KpiCard label="Recent" value={donations.slice(0, 1).length ? formatDate(donations[0].date) : "—"} caption={donations[0] ? donations[0].expand?.donor?.donor_name || "—" : "no donations"} />
            </div>
          )}

          <ActivityTable
            rows={donations.length ? donations : []}
            columns={[
              { key: "donor", label: "Donor", render: (r) => r.expand?.donor?.donor_name || "—" },
              { key: "amount", label: "Amount", render: (r) => formatCurrency(r.amount, { currency: r.currency || "USD" }) },
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "programme", label: "Programme", render: (r) => r.programme || "—" },
              { key: "status", label: "Status", render: (r) => <span className="capitalize text-muted-foreground">{r.status}</span> },
            ]}
            emptyLabel="No donations recorded yet — add them in the Donor & Donations module."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default VisitorsVolunteersPage;

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Plus, Lock, Stethoscope, Users, IdCard } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canViewHealthcare, canWriteWellbeing, canWriteBirthCerts, birthCertStatusLabel } from "@/lib/roles";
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
import { KpiCard, ActivityTable, FormShell, BeneficiarySelect } from "@/components/module-utils";

const todayStr = () => new Date().toISOString().slice(0, 10);
const monthKey = (d) => {
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const currentMonthKey = () => monthKey(new Date());

const WellbeingModule = ({ enrolled, allBeneficiaries }) => {
  const { user } = useAuth();
  const canWrite = canWriteWellbeing(user?.role);
  const canSeeHealthcare = canViewHealthcare(user?.role);
  const canWriteBirthCertsPerm = canWriteBirthCerts(user?.role);

  const [healthcare, setHealthcare] = useState(null);
  const [girls, setGirls] = useState(null);
  const [birthCerts, setBirthCerts] = useState(null);
  const [beneficiaries] = useState(allBeneficiaries || enrolled);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});

  const loadData = () => {
    setLoading(true);
    const requests = [
      pb.collection("girls_empowerment_sessions").getFullList({ sort: "-date" }).then(setGirls).catch(() => setGirls([])),
      pb.collection("birth_certificates").getFullList({ sort: "-created", expand: "beneficiary" }).then(setBirthCerts).catch(() => setBirthCerts([])),
    ];
    if (canSeeHealthcare) {
      requests.push(pb.collection("healthcare_activities").getFullList({ sort: "-date" }).then(setHealthcare).catch(() => setHealthcare([])));
    } else {
      setHealthcare([]);
    }
    Promise.all(requests).finally(() => setLoading(false));
  };

  useEffect(loadData, [canSeeHealthcare]);

  const stats = useMemo(() => {
    const mk = currentMonthKey();
    const monthRows = (list) => (list || []).filter((r) => monthKey(r.date) === mk);
    const sum = (list, field) => list.reduce((acc, r) => acc + (Number(r[field]) || 0), 0);
    const hcMonth = monthRows(healthcare);
    const girlsMonth = monthRows(girls);

    const bc = birthCerts || [];
    const withBirth = bc.filter((r) => r.has_birth_certificate).length;
    const withId = bc.filter((r) => r.has_national_id).length;
    const applied = bc.filter((r) => r.birth_cert_status === "applied" || r.national_id_status === "applied").length;

    return {
      healthcareThisMonth: hcMonth.length,
      healthcareReached: sum(hcMonth, "beneficiaries_reached"),
      girlsThisMonth: girlsMonth.length,
      girlsParticipants: sum(girlsMonth, "participants"),
      birthCertRecords: bc.length,
      withBirth,
      withId,
      applied,
    };
  }, [healthcare, girls, birthCerts]);

  const createRecord = (collection, payload, setter) => async (e) => {
    e.preventDefault();
    setSaving((s) => ({ ...s, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      const expanded = await pb.collection(collection).getOne(rec.id, { expand: "beneficiary" }).catch(() => rec);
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

  // --- Healthcare form ---
  const [hcForm, setHcForm] = useState({ date: todayStr(), activity_type: "", beneficiaries_reached: "", referral_made: false, follow_up_status: "none", notes: "" });
  const submitHealthcare = async (e) => {
    const ok = await createRecord("healthcare_activities", {
      date: hcForm.date, activity_type: hcForm.activity_type.trim(),
      beneficiaries_reached: hcForm.beneficiaries_reached === "" ? null : Number(hcForm.beneficiaries_reached),
      referral_made: hcForm.referral_made, follow_up_status: hcForm.follow_up_status, notes: hcForm.notes.trim(),
    }, setHealthcare)(e);
    if (ok) setHcForm({ date: todayStr(), activity_type: "", beneficiaries_reached: "", referral_made: false, follow_up_status: "none", notes: "" });
  };

  // --- Sisterhood Club form (girls_empowerment_sessions) ---
  const [girlsForm, setGirlsForm] = useState({ date: todayStr(), topic: "", participants: "", attendance: "", notes: "" });
  const submitGirls = async (e) => {
    const ok = await createRecord("girls_empowerment_sessions", {
      date: girlsForm.date, topic: girlsForm.topic.trim(),
      participants: girlsForm.participants === "" ? null : Number(girlsForm.participants),
      attendance: girlsForm.attendance === "" ? null : Number(girlsForm.attendance),
      notes: girlsForm.notes.trim(),
    }, setGirls)(e);
    if (ok) setGirlsForm({ date: todayStr(), topic: "", participants: "", attendance: "", notes: "" });
  };

  // --- Birth Certificates & IDs form ---
  const [bcForm, setBcForm] = useState({
    beneficiary: "", has_birth_certificate: false, has_national_id: false,
    birth_cert_status: "not_started", national_id_status: "not_started",
    birth_cert_application_date: "", birth_cert_collection_date: "",
    national_id_application_date: "", national_id_collection_date: "", notes: "",
  });
  const submitBirthCert = async (e) => {
    if (!bcForm.beneficiary) return toast.error("Select a beneficiary first.");
    const ok = await createRecord("birth_certificates", {
      beneficiary: bcForm.beneficiary,
      has_birth_certificate: bcForm.has_birth_certificate,
      has_national_id: bcForm.has_national_id,
      birth_cert_status: bcForm.birth_cert_status,
      national_id_status: bcForm.national_id_status,
      birth_cert_application_date: bcForm.birth_cert_application_date || null,
      birth_cert_collection_date: bcForm.birth_cert_collection_date || null,
      national_id_application_date: bcForm.national_id_application_date || null,
      national_id_collection_date: bcForm.national_id_collection_date || null,
      notes: bcForm.notes.trim(),
    }, setBirthCerts)(e);
    if (ok) setBcForm({
      beneficiary: "", has_birth_certificate: false, has_national_id: false,
      birth_cert_status: "not_started", national_id_status: "not_started",
      birth_cert_application_date: "", birth_cert_collection_date: "",
      national_id_application_date: "", national_id_collection_date: "", notes: "",
    });
  };

  return (
    <div className="mt-10">
      <div className="mb-6 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Wellbeing module</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Healthcare, birth certificates &amp; IDs, and Sisterhood Club</h2>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {canSeeHealthcare && <TabsTrigger value="healthcare">Healthcare</TabsTrigger>}
          <TabsTrigger value="birthcerts">Birth Certificates &amp; IDs</TabsTrigger>
          <TabsTrigger value="sisterhood">Sisterhood Club</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)}</div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <KpiCard label="Healthcare (this month)" value={canSeeHealthcare ? stats.healthcareThisMonth : "Restricted"} caption={canSeeHealthcare ? `${stats.healthcareReached} beneficiaries reached` : "Visible to Wellbeing Staff, Admin & Executive only"} icon={Stethoscope} highlight />
              <KpiCard label="Birth cert records" value={stats.birthCertRecords} caption={`${stats.withBirth} with certificate · ${stats.applied} applied`} icon={IdCard} />
              <KpiCard label="National IDs" value={stats.withId} caption="children with a national ID" icon={IdCard} />
              <KpiCard label="Sisterhood (this month)" value={stats.girlsThisMonth} caption={`${stats.girlsParticipants} participants`} icon={Users} />
            </div>
          )}
        </TabsContent>

        {/* Healthcare (restricted) */}
        {canSeeHealthcare && (
          <TabsContent value="healthcare" className="mt-6">
            <div className="mb-6 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive">
              <Lock className="h-4 w-4" strokeWidth={1.8} />
              Healthcare records are sensitive. Only Wellbeing Staff, Admin and Executive Management can view or edit them.
            </div>
            {canWrite && (
              <FormShell title="Log health activity" onSubmit={submitHealthcare} isSaving={saving.healthcare_activities}>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-2"><Label htmlFor="hc-date">Date *</Label><Input id="hc-date" type="date" required value={hcForm.date} onChange={(e) => setHcForm((f) => ({ ...f, date: e.target.value }))} /></div>
                  <div className="space-y-2"><Label htmlFor="hc-type">Activity type *</Label><Input id="hc-type" required value={hcForm.activity_type} onChange={(e) => setHcForm((f) => ({ ...f, activity_type: e.target.value }))} placeholder="e.g. Health screening, Counselling" /></div>
                  <div className="space-y-2"><Label htmlFor="hc-reached">Beneficiaries reached</Label><Input id="hc-reached" type="number" min="0" value={hcForm.beneficiaries_reached} onChange={(e) => setHcForm((f) => ({ ...f, beneficiaries_reached: e.target.value }))} /></div>
                  <div className="space-y-2">
                    <Label>Referral made</Label>
                    <Select value={hcForm.referral_made ? "yes" : "no"} onValueChange={(v) => setHcForm((f) => ({ ...f, referral_made: v === "yes" }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="no">No</SelectItem><SelectItem value="yes">Yes</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Follow-up status</Label>
                    <Select value={hcForm.follow_up_status} onValueChange={(v) => setHcForm((f) => ({ ...f, follow_up_status: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="none">None</SelectItem><SelectItem value="pending">Pending</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 lg:col-span-3"><Label htmlFor="hc-notes">Notes</Label><Textarea id="hc-notes" rows={2} value={hcForm.notes} onChange={(e) => setHcForm((f) => ({ ...f, notes: e.target.value }))} /></div>
                </div>
              </FormShell>
            )}
            <ActivityTable
              rows={healthcare}
              columns={[
                { key: "date", label: "Date", render: (r) => formatDate(r.date) },
                { key: "activity_type", label: "Activity type" },
                { key: "beneficiaries_reached", label: "Reached", render: (r) => r.beneficiaries_reached ?? "—" },
                { key: "referral_made", label: "Referral", render: (r) => (r.referral_made ? "Yes" : "No") },
                { key: "follow_up_status", label: "Follow-up", render: (r) => r.follow_up_status ? r.follow_up_status.charAt(0).toUpperCase() + r.follow_up_status.slice(1) : "—" },
                { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
              ]}
            />
          </TabsContent>
        )}

        {/* Birth Certificates & IDs */}
        <TabsContent value="birthcerts" className="mt-6">
          {canWriteBirthCertsPerm && (
            <FormShell title="Record birth certificate / national ID status" onSubmit={submitBirthCert} isSaving={saving.birth_certificates}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2 lg:col-span-2"><Label>Beneficiary *</Label><BeneficiarySelect beneficiaries={beneficiaries} value={bcForm.beneficiary} onChange={(v) => setBcForm((f) => ({ ...f, beneficiary: v }))} /></div>
                <div className="space-y-2">
                  <Label>Birth certificate status</Label>
                  <Select value={bcForm.birth_cert_status} onValueChange={(v) => setBcForm((f) => ({ ...f, birth_cert_status: v, has_birth_certificate: v === "collected" ? true : f.has_birth_certificate }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="not_started">Not started</SelectItem><SelectItem value="applied">Applied</SelectItem><SelectItem value="collected">Collected</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>National ID status</Label>
                  <Select value={bcForm.national_id_status} onValueChange={(v) => setBcForm((f) => ({ ...f, national_id_status: v, has_national_id: v === "collected" ? true : f.has_national_id }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="not_started">Not started</SelectItem><SelectItem value="applied">Applied</SelectItem><SelectItem value="collected">Collected</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-6 pt-6">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bcForm.has_birth_certificate} onChange={(e) => setBcForm((f) => ({ ...f, has_birth_certificate: e.target.checked }))} className="h-4 w-4 accent-primary" /> Has birth certificate</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bcForm.has_national_id} onChange={(e) => setBcForm((f) => ({ ...f, has_national_id: e.target.checked }))} className="h-4 w-4 accent-primary" /> Has national ID</label>
                </div>
                <div className="space-y-2"><Label htmlFor="bc-ba">Birth cert application date</Label><Input id="bc-ba" type="date" value={bcForm.birth_cert_application_date} onChange={(e) => setBcForm((f) => ({ ...f, birth_cert_application_date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="bc-bc">Birth cert collection date</Label><Input id="bc-bc" type="date" value={bcForm.birth_cert_collection_date} onChange={(e) => setBcForm((f) => ({ ...f, birth_cert_collection_date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="bc-na">National ID application date</Label><Input id="bc-na" type="date" value={bcForm.national_id_application_date} onChange={(e) => setBcForm((f) => ({ ...f, national_id_application_date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="bc-nc">National ID collection date</Label><Input id="bc-nc" type="date" value={bcForm.national_id_collection_date} onChange={(e) => setBcForm((f) => ({ ...f, national_id_collection_date: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="bc-notes">Notes</Label><Textarea id="bc-notes" rows={2} value={bcForm.notes} onChange={(e) => setBcForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={birthCerts}
            columns={[
              { key: "beneficiary", label: "Beneficiary", render: (r) => <Link to={`/beneficiaries/${r.beneficiary}`} className="flex items-center gap-2 font-semibold text-foreground hover:underline"><Avatar className="h-7 w-7">{r.expand?.beneficiary?.photo && <AvatarImage src={pb.files.getURL(r.expand.beneficiary, r.expand.beneficiary.photo, { thumb: "200x200" })} alt={r.expand.beneficiary.full_name} />}<AvatarFallback className="bg-secondary text-[10px] font-bold text-secondary-foreground">{initials(r.expand?.beneficiary?.full_name)}</AvatarFallback></Avatar>{r.expand?.beneficiary?.full_name || "—"}</Link> },
              { key: "has_birth_certificate", label: "Birth cert", render: (r) => (r.has_birth_certificate ? "Yes" : "No") },
              { key: "birth_cert_status", label: "BC status", render: (r) => birthCertStatusLabel(r.birth_cert_status) },
              { key: "has_national_id", label: "National ID", render: (r) => (r.has_national_id ? "Yes" : "No") },
              { key: "national_id_status", label: "ID status", render: (r) => birthCertStatusLabel(r.national_id_status) },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>

        {/* Sisterhood Club (girls_empowerment_sessions) */}
        <TabsContent value="sisterhood" className="mt-6">
          {canWrite && (
            <FormShell title="Log Sisterhood Club session" onSubmit={submitGirls} isSaving={saving.girls_empowerment_sessions}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="g-date">Date *</Label><Input id="g-date" type="date" required value={girlsForm.date} onChange={(e) => setGirlsForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="g-topic">Topic *</Label><Input id="g-topic" required value={girlsForm.topic} onChange={(e) => setGirlsForm((f) => ({ ...f, topic: e.target.value }))} placeholder="e.g. Menstrual health & dignity" /></div>
                <div className="space-y-2"><Label htmlFor="g-part">Participants</Label><Input id="g-part" type="number" min="0" value={girlsForm.participants} onChange={(e) => setGirlsForm((f) => ({ ...f, participants: e.target.value }))} placeholder="Registered" /></div>
                <div className="space-y-2"><Label htmlFor="g-att">Attendance</Label><Input id="g-att" type="number" min="0" value={girlsForm.attendance} onChange={(e) => setGirlsForm((f) => ({ ...f, attendance: e.target.value }))} placeholder="Present" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="g-notes">Notes</Label><Input id="g-notes" value={girlsForm.notes} onChange={(e) => setGirlsForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={girls}
            columns={[
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "topic", label: "Topic" },
              { key: "participants", label: "Participants", render: (r) => r.participants ?? "—" },
              { key: "attendance", label: "Attendance", render: (r) => r.attendance ?? "—" },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default WellbeingModule;

import React, { useEffect, useMemo, useState } from "react";
import { Music, Trophy, MapPin } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteArtsSports } from "@/lib/roles";
import { formatDate } from "@/lib/format";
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
const monthKey = (d) => {
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const currentMonthKey = () => monthKey(new Date());

const ArtsSportsModule = () => {
  const { user } = useAuth();
  const canWrite = canWriteArtsSports(user?.role);

  const [arts, setArts] = useState(null);
  const [sports, setSports] = useState(null);
  const [trips, setTrips] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});

  useEffect(() => {
    let cancelled = false;
    const reqs = [
      pb.collection("performing_arts_sessions").getFullList({ sort: "-date" }).then((r) => !cancelled && setArts(r)).catch(() => !cancelled && setArts([])),
      pb.collection("sports_activities").getFullList({ sort: "-date" }).then((r) => !cancelled && setSports(r)).catch(() => !cancelled && setSports([])),
      pb.collection("field_trips").getFullList({ sort: "-date" }).then((r) => !cancelled && setTrips(r)).catch(() => !cancelled && setTrips([])),
      pb.collection("users").getFullList({ sort: "name" }).then((r) => !cancelled && setStaff(r)).catch(() => {}),
    ];
    Promise.all(reqs).finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    const mk = currentMonthKey();
    const monthRows = (list) => (list || []).filter((r) => monthKey(r.date) === mk);
    const sum = (list, f) => list.reduce((a, r) => a + (Number(r[f]) || 0), 0);
    const a = monthRows(arts), s = monthRows(sports), t = monthRows(trips);
    return {
      artsMonth: a.length, artsParticipants: sum(a, "participants"),
      sportsMonth: s.length, sportsParticipants: sum(s, "participants"),
      tripsMonth: t.length, tripsParticipants: sum(t, "participants"),
    };
  }, [arts, sports, trips]);

  const createRecord = (collection, payload, setter) => async (e) => {
    e.preventDefault();
    setSaving((p) => ({ ...p, [collection]: true }));
    try {
      const rec = await pb.collection(collection).create(payload);
      setter((prev) => (prev === null ? [rec] : [rec, ...prev]));
      toast.success("Recorded.");
      return true;
    } catch (err) {
      toast.error("Could not save the record.");
      return false;
    } finally {
      setSaving((p) => ({ ...p, [collection]: false }));
    }
  };

  // --- Performing Arts form ---
  const [artsForm, setArtsForm] = useState({ date: todayStr(), session_type: "training", topic: "", participants: "", notes: "" });
  const submitArts = async (e) => {
    const ok = await createRecord("performing_arts_sessions", {
      date: artsForm.date, session_type: artsForm.session_type, topic: artsForm.topic.trim(),
      participants: artsForm.participants === "" ? null : Number(artsForm.participants), notes: artsForm.notes.trim(),
    }, setArts)(e);
    if (ok) setArtsForm({ date: todayStr(), session_type: "training", topic: "", participants: "", notes: "" });
  };

  // --- Sports form ---
  const [spForm, setSpForm] = useState({ sport_type: "", date: todayStr(), participants: "", location: "", coach_staff: "", notes: "" });
  const submitSports = async (e) => {
    if (!spForm.sport_type.trim()) return toast.error("Sport type is required.");
    const ok = await createRecord("sports_activities", {
      sport_type: spForm.sport_type.trim(), date: spForm.date,
      participants: spForm.participants === "" ? null : Number(spForm.participants),
      location: spForm.location.trim(), coach_staff: spForm.coach_staff || null, notes: spForm.notes.trim(),
    }, setSports)(e);
    if (ok) setSpForm({ sport_type: "", date: todayStr(), participants: "", location: "", coach_staff: "", notes: "" });
  };

  // --- Field trips form ---
  const [ftForm, setFtForm] = useState({ destination: "", date: todayStr(), participants: "", purpose: "", staff_accompanying: "", transport_cost_notes: "", notes: "" });
  const submitTrips = async (e) => {
    if (!ftForm.destination.trim()) return toast.error("Destination is required.");
    const ok = await createRecord("field_trips", {
      destination: ftForm.destination.trim(), date: ftForm.date,
      participants: ftForm.participants === "" ? null : Number(ftForm.participants),
      purpose: ftForm.purpose.trim(), staff_accompanying: ftForm.staff_accompanying || null,
      transport_cost_notes: ftForm.transport_cost_notes.trim(), notes: ftForm.notes.trim(),
    }, setTrips)(e);
    if (ok) setFtForm({ destination: "", date: todayStr(), participants: "", purpose: "", staff_accompanying: "", transport_cost_notes: "", notes: "" });
  };

  const staffName = (id) => {
    const s = staff.find((x) => x.id === id);
    return s ? s.name || s.email : "—";
  };

  return (
    <div className="mt-10">
      <div className="mb-6 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Arts &amp; Sports module</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Performing arts, sports &amp; field trips</h2>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="arts">Performing Arts</TabsTrigger>
          <TabsTrigger value="sports">Sports / Ball Games</TabsTrigger>
          <TabsTrigger value="trips">Field Trips</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)}</div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <KpiCard label="Performing arts (month)" value={stats.artsMonth} caption={`${stats.artsParticipants} participants`} icon={Music} highlight />
              <KpiCard label="Sports (month)" value={stats.sportsMonth} caption={`${stats.sportsParticipants} participants`} icon={Trophy} />
              <KpiCard label="Field trips (month)" value={stats.tripsMonth} caption={`${stats.tripsParticipants} participants`} icon={MapPin} />
            </div>
          )}
        </TabsContent>

        {/* Performing Arts (migrated from Wellbeing) */}
        <TabsContent value="arts" className="mt-6">
          {canWrite && (
            <FormShell title="Log performing arts session" onSubmit={submitArts} isSaving={saving.performing_arts_sessions}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="a-date">Date *</Label><Input id="a-date" type="date" required value={artsForm.date} onChange={(e) => setArtsForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2">
                  <Label>Session type *</Label>
                  <Select value={artsForm.session_type} onValueChange={(v) => setArtsForm((f) => ({ ...f, session_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="training">Training</SelectItem><SelectItem value="performance">Performance</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor="a-part">Participants</Label><Input id="a-part" type="number" min="0" value={artsForm.participants} onChange={(e) => setArtsForm((f) => ({ ...f, participants: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="a-topic">Topic / production</Label><Input id="a-topic" value={artsForm.topic} onChange={(e) => setArtsForm((f) => ({ ...f, topic: e.target.value }))} placeholder="e.g. Drama improvisation, Community showcase" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="a-notes">Notes</Label><Input id="a-notes" value={artsForm.notes} onChange={(e) => setArtsForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={arts}
            columns={[
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "session_type", label: "Type", render: (r) => (r.session_type === "performance" ? "Performance" : "Training") },
              { key: "topic", label: "Topic / production", render: (r) => r.topic || "—" },
              { key: "participants", label: "Participants", render: (r) => r.participants ?? "—" },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>

        {/* Sports / Ball Games */}
        <TabsContent value="sports" className="mt-6">
          {canWrite && (
            <FormShell title="Log sports / ball game activity" onSubmit={submitSports} isSaving={saving.sports_activities}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="sp-type">Sport / game *</Label><Input id="sp-type" required value={spForm.sport_type} onChange={(e) => setSpForm((f) => ({ ...f, sport_type: e.target.value }))} placeholder="e.g. Football, Netball, Athletics" /></div>
                <div className="space-y-2"><Label htmlFor="sp-date">Date *</Label><Input id="sp-date" type="date" required value={spForm.date} onChange={(e) => setSpForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="sp-part">Participants</Label><Input id="sp-part" type="number" min="0" value={spForm.participants} onChange={(e) => setSpForm((f) => ({ ...f, participants: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="sp-loc">Location</Label><Input id="sp-loc" value={spForm.location} onChange={(e) => setSpForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Dzivarasekwa grounds" /></div>
                <div className="space-y-2"><Label>Coach / staff in charge</Label><StaffSelect staff={staff} value={spForm.coach_staff} onChange={(v) => setSpForm((f) => ({ ...f, coach_staff: v }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="sp-notes">Notes</Label><Input id="sp-notes" value={spForm.notes} onChange={(e) => setSpForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={sports}
            columns={[
              { key: "sport_type", label: "Sport / game" },
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "participants", label: "Participants", render: (r) => r.participants ?? "—" },
              { key: "location", label: "Location", render: (r) => r.location || "—" },
              { key: "coach_staff", label: "Coach / staff", render: (r) => staffName(r.coach_staff) },
              { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
            ]}
          />
        </TabsContent>

        {/* Field Trips */}
        <TabsContent value="trips" className="mt-6">
          {canWrite && (
            <FormShell title="Log field trip" onSubmit={submitTrips} isSaving={saving.field_trips}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2"><Label htmlFor="ft-dest">Destination *</Label><Input id="ft-dest" required value={ftForm.destination} onChange={(e) => setFtForm((f) => ({ ...f, destination: e.target.value }))} placeholder="e.g. National Museum, Great Zimbabwe" /></div>
                <div className="space-y-2"><Label htmlFor="ft-date">Date *</Label><Input id="ft-date" type="date" required value={ftForm.date} onChange={(e) => setFtForm((f) => ({ ...f, date: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="ft-part">Participants</Label><Input id="ft-part" type="number" min="0" value={ftForm.participants} onChange={(e) => setFtForm((f) => ({ ...f, participants: e.target.value }))} /></div>
                <div className="space-y-2 lg:col-span-2"><Label htmlFor="ft-purpose">Purpose</Label><Input id="ft-purpose" value={ftForm.purpose} onChange={(e) => setFtForm((f) => ({ ...f, purpose: e.target.value }))} placeholder="Educational, recreational…" /></div>
                <div className="space-y-2"><Label>Staff accompanying</Label><StaffSelect staff={staff} value={ftForm.staff_accompanying} onChange={(v) => setFtForm((f) => ({ ...f, staff_accompanying: v }))} /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="ft-transport">Transport / cost notes</Label><Input id="ft-transport" value={ftForm.transport_cost_notes} onChange={(e) => setFtForm((f) => ({ ...f, transport_cost_notes: e.target.value }))} placeholder="Bus hire, fuel, total cost…" /></div>
                <div className="space-y-2 lg:col-span-3"><Label htmlFor="ft-notes">Notes</Label><Textarea id="ft-notes" rows={2} value={ftForm.notes} onChange={(e) => setFtForm((f) => ({ ...f, notes: e.target.value }))} /></div>
              </div>
            </FormShell>
          )}
          <ActivityTable
            rows={trips}
            columns={[
              { key: "destination", label: "Destination" },
              { key: "date", label: "Date", render: (r) => formatDate(r.date) },
              { key: "participants", label: "Participants", render: (r) => r.participants ?? "—" },
              { key: "purpose", label: "Purpose", render: (r) => r.purpose || "—" },
              { key: "staff_accompanying", label: "Staff", render: (r) => staffName(r.staff_accompanying) },
              { key: "transport_cost_notes", label: "Transport / cost", render: (r) => r.transport_cost_notes || "—" },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ArtsSportsModule;

import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Plus, IdCard, Mail, Phone, Building2, FolderKanban, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  ROLES,
  roleLabel,
  canWriteStaff,
  canDeleteStaff,
  staffAttendanceLabel,
  STAFF_ATTENDANCE_STYLES,
} from "@/lib/roles";
import { initials } from "@/lib/beneficiaries";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

const StaffPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteStaff(user?.role);
  const canDelete = canDeleteStaff(user?.role);

  const [staff, setStaff] = useState(null);
  const [projects, setProjects] = useState([]);
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // directory filters
  const [dirQuery, setDirQuery] = useState("");
  const [dirRole, setDirRole] = useState("all");

  // attendance filters
  const [attStaff, setAttStaff] = useState("all");
  const [attStatus, setAttStatus] = useState("all");

  const [form, setForm] = useState({
    staff: "",
    date: new Date().toISOString().slice(0, 10),
    status: "present",
    notes: "",
  });

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("users").getFullList({ sort: "name" }).then(setStaff).catch(() => setStaff([])),
      pb.collection("projects").getFullList({ sort: "project_name", expand: "responsible_staff" }).then(setProjects).catch(() => setProjects([])),
      pb.collection("staff_attendance").getFullList({ sort: "-date", expand: "staff" }).then(setAttendance).catch(() => setAttendance([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const projectsByStaff = useMemo(() => {
    const m = {};
    for (const p of projects) {
      const id = p.responsible_staff;
      if (id) (m[id] = m[id] || []).push(p);
    }
    return m;
  }, [projects]);

  const filteredStaff = useMemo(() => {
    const q = dirQuery.trim().toLowerCase();
    return (staff || []).filter((s) => {
      if (dirRole !== "all" && s.role !== dirRole) return false;
      if (!q) return true;
      return [s.name, s.email, s.department, s.phone].filter(Boolean).some((f) => f.toLowerCase().includes(q));
    });
  }, [staff, dirQuery, dirRole]);

  const filteredAttendance = useMemo(() => {
    return (attendance || []).filter((a) => {
      if (attStaff !== "all" && a.staff !== attStaff) return false;
      if (attStatus !== "all" && a.status !== attStatus) return false;
      return true;
    });
  }, [attendance, attStaff, attStatus]);

  const stats = useMemo(() => {
    const list = attendance || [];
    const now = new Date();
    const inMonth = (d) => {
      const dt = new Date(d);
      return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
    };
    const month = list.filter((a) => inMonth(a.date));
    return {
      staffCount: (staff || []).length,
      present: month.filter((a) => a.status === "present" || a.status === "remote").length,
      leave: month.filter((a) => a.status === "leave" || a.status === "sick").length,
      absent: month.filter((a) => a.status === "absent").length,
    };
  }, [attendance, staff]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.staff) return toast.error("Select a staff member first.");
    setSaving(true);
    try {
      const rec = await pb.collection("staff_attendance").create({
        staff: form.staff,
        date: form.date,
        status: form.status,
        notes: form.notes.trim(),
      });
      const expanded = await pb.collection("staff_attendance").getOne(rec.id, { expand: "staff" });
      setAttendance((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Attendance recorded.");
      setForm((f) => ({ ...f, notes: "" }));
    } catch (err) {
      toast.error("Could not save the record.");
    } finally {
      setSaving(false);
    }
  };

  const removeAtt = async (a) => {
    if (!canDelete) return;
    if (!window.confirm("Remove this attendance entry?")) return;
    try {
      await pb.collection("staff_attendance").delete(a.id);
      setAttendance((prev) => (prev || []).filter((x) => x.id !== a.id));
      toast.success("Entry removed.");
    } catch (err) {
      toast.error("Could not remove the entry.");
    }
  };

  return (
    <div>
      <Helmet>
        <title>Staff — Dzikwa Trust Management System</title>
        <meta name="description" content="Staff directory with profiles, departments, contact details and assigned projects, plus a simple leave and attendance log." />
      </Helmet>

      <PageHeader
        kicker="Cross-cutting module · Staff Management"
        title="Staff"
        description="Staff profiles with role, department, contact details and assigned projects, plus a simple leave and attendance log."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Staff members" value={stats.staffCount} caption="on the directory" icon={IdCard} highlight />
            <KpiCard label="Present / remote" value={stats.present} caption="marks this month" icon={IdCard} />
            <KpiCard label="On leave / sick" value={stats.leave} caption="marks this month" icon={IdCard} />
            <KpiCard label="Absent" value={stats.absent} caption="marks this month" icon={IdCard} />
          </>
        )}
      </div>

      <Tabs defaultValue="directory">
        <TabsList className="flex-wrap">
          <TabsTrigger value="directory">Directory</TabsTrigger>
          <TabsTrigger value="attendance">Leave &amp; Attendance</TabsTrigger>
        </TabsList>

        {/* Directory */}
        <TabsContent value="directory" className="mt-6">
          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={dirQuery}
                onChange={(e) => setDirQuery(e.target.value)}
                placeholder="Search name, email, department…"
                className="pl-9"
              />
            </div>
            <Select value={dirRole} onValueChange={setDirRole}>
              <SelectTrigger><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                {Object.entries(ROLES).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-md" />)}
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              No staff match your search.
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStaff.map((s) => {
                const assigned = projectsByStaff[s.id] || [];
                return (
                  <li key={s.id} className="flex flex-col rounded-md border border-border bg-card p-5 transition-colors hover:border-primary/40">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-11 w-11">
                        <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">{initials(s.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-foreground">{s.name || "—"}</p>
                        <p className="truncate text-xs text-muted-foreground">{roleLabel(s.role)}</p>
                      </div>
                    </div>

                    <dl className="mt-4 space-y-2 text-xs">
                      {s.department && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Building2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                          <span className="text-foreground">{s.department}</span>
                        </div>
                      )}
                      {s.email && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                          <span className="truncate text-foreground">{s.email}</span>
                        </div>
                      )}
                      {s.phone && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                          <span className="text-foreground">{s.phone}</span>
                        </div>
                      )}
                    </dl>

                    <div className="mt-4 border-t border-border pt-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        <FolderKanban className="h-3.5 w-3.5" strokeWidth={1.8} /> Assigned projects
                      </p>
                      {assigned.length === 0 ? (
                        <p className="mt-1 text-xs text-muted-foreground">None assigned.</p>
                      ) : (
                        <ul className="mt-2 space-y-1">
                          {assigned.map((p) => (
                            <li key={p.id} className="text-xs text-foreground">
                              <span className="font-semibold">{p.project_name}</span>
                              <span className="ml-1 text-muted-foreground">· {p.status.replace("_", " ")}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        {/* Leave & Attendance */}
        <TabsContent value="attendance" className="mt-6">
          {canWrite && (
            <form onSubmit={submit} className="mb-8 rounded-md border border-border bg-card p-6">
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Log leave / attendance</p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2 lg:col-span-2">
                  <Label>Staff member *</Label>
                  <Select value={form.staff} onValueChange={(v) => setForm((f) => ({ ...f, staff: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                    <SelectContent>
                      {(staff || []).map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="att-date">Date *</Label>
                  <Input id="att-date" type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Status *</Label>
                  <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="present">Present</SelectItem>
                      <SelectItem value="remote">Remote</SelectItem>
                      <SelectItem value="leave">On leave</SelectItem>
                      <SelectItem value="sick">Sick</SelectItem>
                      <SelectItem value="absent">Absent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 lg:col-span-4">
                  <Label htmlFor="att-notes">Notes</Label>
                  <Textarea id="att-notes" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Reason, approval reference…" />
                </div>
              </div>
              <div className="mt-5">
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Plus className="mr-2 h-4 w-4" /> Save record
                </Button>
              </div>
            </form>
          )}

          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Select value={attStaff} onValueChange={setAttStaff}>
              <SelectTrigger><SelectValue placeholder="Staff member" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All staff</SelectItem>
                {(staff || []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={attStatus} onValueChange={setAttStatus}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="leave">On leave</SelectItem>
                <SelectItem value="sick">Sick</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
              </SelectContent>
            </Select>
            <p className="flex items-end text-xs text-muted-foreground">
              Showing {filteredAttendance.length} of {(attendance || []).length} entries
            </p>
          </div>

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
          ) : filteredAttendance.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No attendance entries recorded yet.</div>
          ) : (
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Staff</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Notes</th>
                      {canDelete && <th className="px-4 py-3 font-semibold" aria-label="Actions" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAttendance.map((a) => (
                      <tr key={a.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3 font-semibold text-foreground">{a.expand?.staff?.name || "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{formatDate(a.date)}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STAFF_ATTENDANCE_STYLES[a.status] || "bg-muted text-muted-foreground border-border"}`}>
                            {staffAttendanceLabel(a.status)}
                          </span>
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-muted-foreground">{a.notes || "—"}</td>
                        {canDelete && (
                          <td className="px-4 py-3 text-right">
                            <button type="button" onClick={() => removeAtt(a)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Remove entry">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        )}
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

export default StaffPage;

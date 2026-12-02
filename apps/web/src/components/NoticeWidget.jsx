import React, { useEffect, useState } from "react";
import { MessageSquareWarning, Loader2, CheckCircle2, ShieldCheck, Clock, X } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { dayKey, formatTime } from "@/lib/timeAttendance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_LABEL = {
  running_late: "Running Late",
  will_be_absent: "Will Be Absent",
};

const STATUS_STYLE = {
  running_late: "bg-amber-100 text-amber-700 border-amber-200",
  will_be_absent: "bg-destructive/10 text-destructive border-destructive/25",
};

const EMPTY_FORM = {
  date: dayKey(),
  expected_status: "running_late",
  expected_arrival: "",
  reason: "",
};

// Staff-facing widget: submit a proactive late/absence notice and view own
// notices (with excused/reviewed state). Rendered on the Dashboard and the
// Time & Attendance page so any logged-in staff member can report before it
// happens. The notice is linked to the staff member's attendance_clock row
// for that day by (staff, date) and shown to Admin/Executive in the log.
const NoticeWidget = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [notices, setNotices] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const recs = await pb.collection("attendance_notices").getFullList({
        filter: pb.filter("staff = {:id}", { id: user.id }),
        sort: "-date",
        expand: "excused_by,reviewed_by",
      });
      setNotices(recs);
    } catch (e) {
      setNotices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user?.id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.reason.trim()) {
      toast.error("Please give a reason for your notice.");
      return;
    }
    if (form.expected_status === "running_late" && !form.expected_arrival) {
      toast.error("Please enter your expected arrival time.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        staff: user.id,
        date: form.date,
        expected_status: form.expected_status,
        expected_arrival: form.expected_status === "running_late" ? form.expected_arrival : "",
        reason: form.reason.trim(),
        created_by: user.id,
      };
      await pb.collection("attendance_notices").create(payload);
      toast.success("Notice submitted. Management has been notified.");
      setForm(EMPTY_FORM);
      setOpen(false);
      load();
    } catch (err) {
      const msg = err?.response?.message || err?.message || "";
      if (/unique|already/i.test(msg)) {
        toast.error("You already have a notice for that day. Edit or delete it below.");
      } else {
        toast.error("Could not submit the notice.");
      }
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async (n) => {
    if (n.reviewed) {
      toast.error("This notice has already been reviewed and can no longer be withdrawn.");
      return;
    }
    if (!window.confirm("Withdraw this notice?")) return;
    try {
      await pb.collection("attendance_notices").delete(n.id);
      toast.success("Notice withdrawn.");
      load();
    } catch (e) {
      toast.error("Could not withdraw the notice.");
    }
  };

  const recent = (notices || []).slice(0, 5);

  return (
    <div className="mb-8 overflow-hidden rounded-md border border-border bg-card">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
            <MessageSquareWarning className="h-6 w-6" strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Report Late / Absence
            </p>
            <p className="mt-0.5 text-base font-extrabold tracking-tight text-foreground">
              Giving prior notice?
            </p>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Let management know <span className="font-semibold text-foreground">before</span> it
              happens. Your notice is attached to your attendance record for that day and visible
              alongside the Late/Absent entry in the attendance log. It does not change your
              status — your actual clock-in still determines that.
            </p>
          </div>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" className="shrink-0">
              <MessageSquareWarning className="mr-2 h-4 w-4" /> Report Late / Absence
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Report Late / Absence</DialogTitle>
              <DialogDescription>
                Submit advance notice for a specific day. Management is notified immediately.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nt-date">Date *</Label>
                <Input
                  id="nt-date"
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Expected status *</Label>
                <Select
                  value={form.expected_status}
                  onValueChange={(v) => setForm((f) => ({ ...f, expected_status: v }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="running_late">Running Late</SelectItem>
                    <SelectItem value="will_be_absent">Will Be Absent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.expected_status === "running_late" && (
                <div className="space-y-2">
                  <Label htmlFor="nt-arrival">Expected arrival time *</Label>
                  <Input
                    id="nt-arrival"
                    type="time"
                    required
                    value={form.expected_arrival}
                    onChange={(e) => setForm((f) => ({ ...f, expected_arrival: e.target.value }))}
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="nt-reason">Reason *</Label>
                <Textarea
                  id="nt-reason"
                  rows={3}
                  required
                  value={form.reason}
                  onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                  placeholder="Briefly explain why you will be late or absent…"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Submit notice
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Staff's own notices */}
      <div className="border-t border-border px-5 py-4">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Your recent notices
        </p>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notices submitted yet.</p>
        ) : (
          <ul className="space-y-2">
            {recent.map((n) => (
              <li key={n.id} className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {new Date(String(n.date).slice(0, 10) + "T00:00:00").toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[n.expected_status] || ""}`}>
                      {STATUS_LABEL[n.expected_status] || n.expected_status}
                    </span>
                    {n.expected_status === "running_late" && n.expected_arrival && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" /> ETA {n.expected_arrival}
                      </span>
                    )}
                    {n.excused ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        <ShieldCheck className="h-3 w-3" /> Excused
                      </span>
                    ) : n.reviewed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        <CheckCircle2 className="h-3 w-3" /> Reviewed — not excused
                      </span>
                    ) : (
                      <span className="rounded-full border border-amber-200 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                        Awaiting review
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-foreground">{n.reason}</p>
                  {n.excused_note && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-semibold">Admin note:</span> {n.excused_note}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground/80">
                    Submitted {new Date(n.created).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                {!n.reviewed && (
                  <button
                    type="button"
                    onClick={() => withdraw(n)}
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Withdraw notice"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default NoticeWidget;

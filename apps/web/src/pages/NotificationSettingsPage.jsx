import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Settings as SettingsIcon, Save } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const DEFAULTS = {
  grant_deadline_days: 14,
  absence_threshold: 3,
  absence_period_days: 30,
  sponsorship_update_days: 90,
  budget_nearing_pct: 80,
  budget_over_pct: 100,
  renotify_interval_hours: 24,
};

const FIELDS = [
  {
    key: "grant_deadline_days",
    label: "Grant report — lead time (days)",
    help: "Notify when a grant's next reporting deadline is within this many days.",
    min: 1,
  },
  {
    key: "absence_threshold",
    label: "Repeated absences — threshold (count)",
    help: "Notify when a staff member is marked absent this many times in the rolling window.",
    min: 1,
  },
  {
    key: "absence_period_days",
    label: "Repeated absences — rolling window (days)",
    help: "The rolling period over which absences are counted.",
    min: 1,
  },
  {
    key: "sponsorship_update_days",
    label: "Sponsorship update — overdue (days)",
    help: "Notify when a sponsor has no logged update/communication for this many days.",
    min: 1,
  },
  {
    key: "budget_nearing_pct",
    label: "Budget nearing limit (%)",
    help: "Notify when a project's spend reaches this percentage of its budget.",
    min: 1,
    max: 100,
  },
  {
    key: "budget_over_pct",
    label: "Budget exceeded (%)",
    help: "Notify (urgent) when a project's spend reaches this percentage of its budget.",
    min: 1,
    max: 200,
  },
  {
    key: "renotify_interval_hours",
    label: "Re-notify interval (hours)",
    help: "Minimum time before re-notifying the same unresolved condition. Prevents spam on every page load.",
    min: 1,
  },
];

const NotificationSettingsPage = () => {
  const { user } = useAuth();
  const [settingsId, setSettingsId] = useState(null);
  const [form, setForm] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    pb
      .collection("notification_settings")
      .getFullList()
      .then((rows) => {
        const s = rows[0];
        if (s) {
          setSettingsId(s.id);
          setForm({
            grant_deadline_days: Number(s.grant_deadline_days) || DEFAULTS.grant_deadline_days,
            absence_threshold: Number(s.absence_threshold) || DEFAULTS.absence_threshold,
            absence_period_days: Number(s.absence_period_days) || DEFAULTS.absence_period_days,
            sponsorship_update_days: Number(s.sponsorship_update_days) || DEFAULTS.sponsorship_update_days,
            budget_nearing_pct: Number(s.budget_nearing_pct) || DEFAULTS.budget_nearing_pct,
            budget_over_pct: Number(s.budget_over_pct) || DEFAULTS.budget_over_pct,
            renotify_interval_hours: Number(s.renotify_interval_hours) || DEFAULTS.renotify_interval_hours,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      grant_deadline_days: Number(form.grant_deadline_days),
      absence_threshold: Number(form.absence_threshold),
      absence_period_days: Number(form.absence_period_days),
      sponsorship_update_days: Number(form.sponsorship_update_days),
      budget_nearing_pct: Number(form.budget_nearing_pct),
      budget_over_pct: Number(form.budget_over_pct),
      renotify_interval_hours: Number(form.renotify_interval_hours),
      updated_by: user?.id,
    };
    try {
      let rec;
      if (settingsId) {
        rec = await pb.collection("notification_settings").update(settingsId, payload);
      } else {
        rec = await pb.collection("notification_settings").create(payload);
        setSettingsId(rec.id);
      }
      toast.success("Notification settings saved.");
    } catch (err) {
      toast.error("Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Helmet>
        <title>Notification Settings — Dzikwa Trust Management System</title>
        <meta name="description" content="Configure the thresholds that drive in-app notifications across the Dzikwa Trust system." />
      </Helmet>

      <PageHeader
        kicker="Admin · Notification thresholds"
        title="Notification Settings"
        description="Tune the thresholds that trigger in-app notifications. Changes apply to all future evaluations; existing notifications are not regenerated."
      />

      {loading ? (
        <div className="max-w-xl space-y-3">{Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-md" />)}</div>
      ) : (
        <form onSubmit={save} className="max-w-xl space-y-5 rounded-md border border-border bg-card p-6">
          <div className="space-y-5">
            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-2">
                <Label htmlFor={f.key}>{f.label}</Label>
                <Input
                  id={f.key}
                  type="number"
                  min={f.min}
                  max={f.max}
                  required
                  value={form[f.key]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">{f.help}</p>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

export default NotificationSettingsPage;

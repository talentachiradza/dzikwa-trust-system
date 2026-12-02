import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { EDUCATION_LEVELS, PROGRAMMES, EDU4TALENT, SPONSORSHIP_STATUSES } from "@/lib/roles";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY = {
  full_name: "",
  date_of_birth: "",
  gender: "",
  guardian_name: "",
  guardian_contact: "",
  address: "",
  school: "",
  grade: "",
  enrollment_date: "",
  status: "active",
  programmes: [],
  education_level: "",
  ict_participation: false,
  ict_notes: "",
  career_interests: "",
  skills: "",
  talents: "",
  sponsorship_status: "none",
  notes: "",
};

const BeneficiaryFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState(null);
  const [existingPhoto, setExistingPhoto] = useState("");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    pb.collection("beneficiaries")
      .getOne(id)
      .then((rec) => {
        if (cancelled) return;
        setForm({
          full_name: rec.full_name || "",
          date_of_birth: (rec.date_of_birth || "").slice(0, 10),
          gender: rec.gender || "",
          guardian_name: rec.guardian_name || "",
          guardian_contact: rec.guardian_contact || "",
          address: rec.address || "",
          school: rec.school || "",
          grade: rec.grade || "",
          enrollment_date: (rec.enrollment_date || "").slice(0, 10),
          status: rec.status || "active",
          programmes: rec.programmes || [],
          education_level: rec.education_level || "",
          ict_participation: !!rec.ict_participation,
          ict_notes: rec.ict_notes || "",
          career_interests: rec.career_interests || "",
          skills: rec.skills || "",
          talents: rec.talents || "",
          sponsorship_status: rec.sponsorship_status || "none",
          notes: rec.notes || "",
        });
        setExistingPhoto(rec.photo ? pb.files.getURL(rec, rec.photo) : "");
      })
      .catch(() => {
        if (!cancelled) setError("Could not load this record for editing.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const toggleProgramme = (pid) =>
    setForm((f) => ({
      ...f,
      programmes: f.programmes.includes(pid)
        ? f.programmes.filter((p) => p !== pid)
        : [...f.programmes, pid],
    }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (key === "programmes") {
          value.forEach((p) => fd.append("programmes", p));
        } else if (typeof value === "boolean") {
          fd.append(key, value ? "true" : "false");
        } else {
          fd.append(key, value);
        }
      });
      if (photo) fd.append("photo", photo);

      const saved = isEdit
        ? await pb.collection("beneficiaries").update(id, fd)
        : await pb.collection("beneficiaries").create(fd);

      toast.success(isEdit ? "Beneficiary updated." : `Beneficiary registered as ${saved.beneficiary_id}.`);
      navigate(`/beneficiaries/${saved.id}`);
    } catch (err) {
      setError(
        err?.status === 400
          ? "Please check the highlighted fields — some values are missing or invalid."
          : "Could not save this record. Please try again.",
      );
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading record…</p>;
  }

  return (
    <div className="max-w-3xl">
      <Helmet>
        <title>{`${isEdit ? "Edit beneficiary" : "New beneficiary"} — Dzikwa Trust Management System`}</title>
        <meta name="description" content="Register or update a beneficiary in the Dzikwa Trust central registry." />
      </Helmet>

      <PageHeader
        kicker="Central registry"
        title={isEdit ? "Edit beneficiary" : "Register a child"}
        description={
          isEdit
            ? "Update the shared beneficiary record. All programmes see these changes immediately."
            : "A unique Beneficiary ID (DT-000000) is assigned automatically on save."
        }
      />

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Identity */}
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Identity</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="full_name">Full name *</Label>
              <Input id="full_name" required value={form.full_name} onChange={set("full_name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date_of_birth">Date of birth</Label>
              <Input
                id="date_of_birth"
                type="date"
                value={form.date_of_birth}
                onChange={set("date_of_birth")}
              />
            </div>
            <div className="space-y-2">
              <Label>Gender</Label>
              <Select value={form.gender} onValueChange={(v) => setForm((f) => ({ ...f, gender: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status *</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="graduated">Graduated</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="enrollment_date">Enrollment date</Label>
              <Input
                id="enrollment_date"
                type="date"
                value={form.enrollment_date}
                onChange={set("enrollment_date")}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="photo">Photo</Label>
              {existingPhoto && !photo && (
                <img
                  src={existingPhoto}
                  alt="Current beneficiary"
                  className="h-20 w-20 rounded-md border border-border object-cover"
                />
              )}
              <Input
                id="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              />
              <p className="text-xs text-muted-foreground">JPEG, PNG or WebP, up to 5 MB.</p>
            </div>
          </div>
        </section>

        {/* Guardian & school */}
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Guardian & school
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="guardian_name">Guardian name</Label>
              <Input id="guardian_name" value={form.guardian_name} onChange={set("guardian_name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guardian_contact">Guardian contact</Label>
              <Input
                id="guardian_contact"
                value={form.guardian_contact}
                onChange={set("guardian_contact")}
                placeholder="+263 …"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Home address</Label>
              <Input id="address" value={form.address} onChange={set("address")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="school">School</Label>
              <Input id="school" value={form.school} onChange={set("school")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="grade">Grade / Form</Label>
              <Input id="grade" value={form.grade} onChange={set("grade")} placeholder="e.g. Grade 5, Form 2" />
            </div>
          </div>
        </section>

        {/* Programmes */}
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Programme enrollment
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {[...PROGRAMMES, EDU4TALENT].map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-4 transition-colors hover:bg-muted/40"
              >
                <Checkbox
                  checked={form.programmes.includes(p.id)}
                  onCheckedChange={() => toggleProgramme(p.id)}
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-sm font-bold text-foreground">{p.name}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{p.tagline}</span>
                </span>
              </label>
            ))}
          </div>
        </section>

        {/* Education details */}
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Education details
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Education level</Label>
              <Select
                value={form.education_level}
                onValueChange={(v) => setForm((f) => ({ ...f, education_level: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(EDUCATION_LEVELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Used for the Education summary view (primary / secondary / higher).
              </p>
            </div>
            <div className="space-y-2">
              <Label>ICT / e-learning participation</Label>
              <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-3">
                <Checkbox
                  checked={form.ict_participation}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, ict_participation: !!v }))}
                />
                <span className="text-sm text-foreground">Child participates in ICT / e-learning</span>
              </label>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="ict_notes">ICT / e-learning notes</Label>
              <Textarea
                id="ict_notes"
                rows={2}
                value={form.ict_notes}
                onChange={set("ict_notes")}
                placeholder="Devices used, digital literacy progress, access barriers…"
              />
            </div>
          </div>
        </section>

        {/* Edu4Talent career profile */}
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Edu4Talent career profile
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Sponsorship status</Label>
              <Select
                value={form.sponsorship_status}
                onValueChange={(v) => setForm((f) => ({ ...f, sponsorship_status: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SPONSORSHIP_STATUSES).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Tracks sponsorship for the Edu4Talent talent-to-opportunity pipeline.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="career_interests">Career interests</Label>
              <Input
                id="career_interests"
                value={form.career_interests}
                onChange={set("career_interests")}
                placeholder="e.g. Acting, sports coaching, carpentry"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="skills">Skills</Label>
              <Input
                id="skills"
                value={form.skills}
                onChange={set("skills")}
                placeholder="e.g. Public speaking, teamwork, woodwork"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="talents">Talents</Label>
              <Input
                id="talents"
                value={form.talents}
                onChange={set("talents")}
                placeholder="e.g. Performing arts, sport, technical crafts"
              />
            </div>
          </div>
        </section>

        {/* Notes */}
        <section className="rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Case notes</p>
          <Textarea
            rows={4}
            value={form.notes}
            onChange={set("notes")}
            placeholder="Background, referrals, support plans…"
          />
        </section>

        {error && (
          <p className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEdit ? "Save changes" : "Register beneficiary"}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate(-1)} disabled={saving}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
};

export default BeneficiaryFormPage;

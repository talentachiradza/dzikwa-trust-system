import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canDeleteBeneficiaries, canWriteBeneficiaries, educationLevelLabel, programmeLabel, sponsorshipLabel } from "@/lib/roles";
import { ageFromDob, initials, STATUS_STYLES, statusLabel } from "@/lib/beneficiaries";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const Field = ({ label, children }) => (
  <div className="border-b border-border py-3 last:border-b-0">
    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
    <p className="mt-1 text-sm font-medium text-foreground">{children || "—"}</p>
  </div>
);

const BeneficiaryDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [attendance, setAttendance] = useState([]);
  const [academic, setAcademic] = useState([]);

  useEffect(() => {
    let cancelled = false;
    pb.collection("beneficiaries")
      .getOne(id, { expand: "created_by,updated_by" })
      .then((rec) => {
        if (!cancelled) setRecord(rec);
      })
      .catch(() => {
        if (!cancelled) setError("This beneficiary record could not be found.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    // Load education history linked to this beneficiary.
    Promise.all([
      pb.collection("attendance").getFullList({ filter: `beneficiary = "${id}"`, sort: "-date" }),
      pb.collection("academic_results").getFullList({ filter: `beneficiary = "${id}"`, sort: "-created" }),
    ])
      .then(([att, ac]) => {
        if (!cancelled) {
          setAttendance(att);
          setAcademic(ac);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await pb.collection("beneficiaries").delete(id);
      toast.success("Beneficiary record deleted.");
      navigate("/beneficiaries");
    } catch (err) {
      toast.error("Could not delete this record.");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full rounded-md" />
        <Skeleton className="h-64 w-full rounded-md" />
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-md border border-dashed border-border bg-card p-10 text-center">
        <p className="font-semibold text-foreground">{error || "Record not found."}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/beneficiaries")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to registry
        </Button>
      </div>
    );
  }

  const age = ageFromDob(record.date_of_birth);

  return (
    <div>
      <Helmet>
        <title>{`${record.full_name} — Dzikwa Trust Management System`}</title>
        <meta name="description" content={`Beneficiary profile for ${record.full_name}.`} />
      </Helmet>

      <Link
        to="/beneficiaries"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Back to registry
      </Link>

      {/* Profile header */}
      <div className="mb-8 flex flex-wrap items-center gap-5 rounded-md border border-border bg-card p-6">
        <Avatar className="h-20 w-20">
          {record.photo && <AvatarImage src={pb.files.getURL(record, record.photo)} alt={record.full_name} />}
          <AvatarFallback className="bg-primary text-xl font-black text-primary-foreground">
            {initials(record.full_name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-bold tracking-wider text-accent">{record.beneficiary_id}</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-foreground">{record.full_name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[record.status] || STATUS_STYLES.inactive}`}
            >
              {statusLabel(record.status)}
            </span>
            {(record.programmes || []).map((p) => (
              <span
                key={p}
                className="rounded-full border border-accent/25 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-accent"
              >
                {programmeLabel(p)}
              </span>
            ))}
          </div>
        </div>
        {canWriteBeneficiaries(user?.role) && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate(`/beneficiaries/${record.id}/edit`)}>
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
            {canDeleteBeneficiaries(user?.role) && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="icon" aria-label="Delete record">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete {record.full_name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes the beneficiary record {record.beneficiary_id}. Future
                      programme modules link to this record, so deletion cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} disabled={deleting}>
                      {deleting ? "Deleting…" : "Delete record"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Identity */}
        <section className="rounded-md border border-border bg-card px-6 py-4">
          <p className="border-b border-border py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Identity
          </p>
          <Field label="Date of birth">
            {record.date_of_birth ? `${formatDate(record.date_of_birth)}${age !== null ? ` (${age} years)` : ""}` : "—"}
          </Field>
          <Field label="Gender">
            <span className="capitalize">{record.gender}</span>
          </Field>
          <Field label="Enrollment date">
            {record.enrollment_date ? formatDate(record.enrollment_date) : "—"}
          </Field>
          <Field label="Education level">{educationLevelLabel(record.education_level)}</Field>
          <Field label="ICT / e-learning">
            {record.ict_participation ? "Participating" : "Not participating"}
          </Field>
          <Field label="Address">{record.address}</Field>
        </section>

        {/* Edu4Talent career profile */}
        <section className="rounded-md border border-border bg-card px-6 py-4">
          <p className="border-b border-border py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Edu4Talent career profile
          </p>
          <Field label="Sponsorship status">{sponsorshipLabel(record.sponsorship_status)}</Field>
          <Field label="Career interests">{record.career_interests}</Field>
          <Field label="Skills">{record.skills}</Field>
          <Field label="Talents">{record.talents}</Field>
        </section>

        {/* Guardian & school */}
        <section className="rounded-md border border-border bg-card px-6 py-4">
          <p className="border-b border-border py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Guardian & school
          </p>
          <Field label="Guardian name">{record.guardian_name}</Field>
          <Field label="Guardian contact">{record.guardian_contact}</Field>
          <Field label="School">{record.school}</Field>
          <Field label="Grade / Form">{record.grade}</Field>
        </section>
      </div>

      {/* Notes */}
      <section className="mt-6 rounded-md border border-border bg-card px-6 py-4">
        <p className="border-b border-border py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
          Case notes
        </p>
        <p className="py-4 text-sm leading-relaxed text-foreground">
          {record.notes || "No notes recorded yet."}
        </p>
      </section>

      {/* Education history */}
      <section className="mt-6 rounded-md border border-border bg-card px-6 py-4">
        <p className="border-b border-border py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
          Education history
        </p>

        {/* Attendance */}
        <div className="py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Attendance
          </p>
          {attendance.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No attendance marks recorded.</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {attendance.slice(0, 24).map((a) => (
                  <span
                    key={a.id}
                    title={`${formatDate(a.date)}${a.notes ? ` — ${a.notes}` : ""}`}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-sm border text-[10px] font-bold ${
                      a.status === "present"
                        ? "bg-primary/10 text-primary border-primary/25"
                        : "bg-destructive/10 text-destructive border-destructive/25"
                    }`}
                  >
                    {new Date(a.date).getDate()}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {attendance.filter((a) => a.status === "present").length} present ·{" "}
                {attendance.filter((a) => a.status === "absent").length} absent across{" "}
                {attendance.length} marks.
              </p>
            </>
          )}
        </div>

        {/* Academic results */}
        <div className="border-t border-border py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Academic results
          </p>
          {academic.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No academic results recorded.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    <th className="py-2 pr-4 font-semibold">Term</th>
                    <th className="py-2 pr-4 font-semibold">Subject</th>
                    <th className="py-2 pr-4 font-semibold">Score</th>
                    <th className="py-2 font-semibold">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {academic.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-4 text-muted-foreground">{r.term}</td>
                      <td className="py-2 pr-4">{r.subject}</td>
                      <td className="py-2 pr-4 font-semibold">
                        {r.score != null && r.score !== "" ? `${r.score}%` : "—"}
                      </td>
                      <td className="py-2">{r.grade || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Audit trail */}
      <section className="mt-6 rounded-md border border-border bg-card px-6 py-4">
        <p className="border-b border-border py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
          Audit trail
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Created
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              {formatDate(record.created)}
              {record.expand?.created_by
                ? ` by ${record.expand.created_by.name || record.expand.created_by.email}`
                : ""}
            </p>
          </div>
          <div className="py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Last edited
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              {formatDate(record.updated)}
              {record.expand?.updated_by
                ? ` by ${record.expand.updated_by.name || record.expand.updated_by.email}`
                : ""}
            </p>
          </div>
        </div>
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">
          This Beneficiary ID is the single source of truth for all future programme modules.
        </p>
      </section>
    </div>
  );
};

export default BeneficiaryDetailPage;

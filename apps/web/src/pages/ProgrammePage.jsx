import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Link, useParams } from "react-router-dom";
import pb from "@/lib/pocketbaseClient";
import { programmeById, programmeEnrolled } from "@/lib/roles";
import { initials, STATUS_STYLES, statusLabel } from "@/lib/beneficiaries";
import PageHeader from "@/components/PageHeader";
import NotFoundPage from "@/pages/NotFoundPage";
import EducationModule from "@/components/education/EducationModule";
import WellbeingModule from "@/components/wellbeing/WellbeingModule";
import RefoSecModule from "@/components/refosec/RefoSecModule";
import ArtsSportsModule from "@/components/arts-sports/ArtsSportsModule";
import NutritionModule from "@/components/nutrition/NutritionModule";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const ProgrammePage = () => {
  const { programmeId } = useParams();
  const programme = programmeById(programmeId);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!programme) return;
    let cancelled = false;
    pb.collection("beneficiaries")
      .getFullList({ sort: "full_name" })
      .then((rows) => {
        if (!cancelled) setBeneficiaries(rows);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [programme]);

  const enrolled = useMemo(
    () => beneficiaries.filter((b) => programmeEnrolled(b, programmeId)),
    [beneficiaries, programmeId],
  );
  const activeCount = enrolled.filter((b) => b.status === "active").length;

  if (!programme) return <NotFoundPage />;

  const Icon = programme.icon;

  return (
    <div>
      <Helmet>
        <title>{`${programme.name} — Dzikwa Trust Management System`}</title>
        <meta name="description" content={`${programme.name} programme at Dzikwa Trust, Dzivarasekwa.`} />
      </Helmet>

      <PageHeader
        kicker={`Programme · ${programme.name}`}
        title={programme.name}
        description={programme.tagline}
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <div className="kpi-card rounded-md bg-primary p-5 text-primary-foreground">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65">
            Active in {programme.name}
          </p>
          <p className="mt-2 text-4xl font-black tracking-tight">{loading ? "…" : activeCount}</p>
        </div>
        <div className="kpi-card rounded-md border border-border bg-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Total enrolled
          </p>
          <p className="mt-2 text-4xl font-black tracking-tight">{loading ? "…" : enrolled.length}</p>
        </div>
        <div className="col-span-2 flex items-center gap-4 rounded-md border border-dashed border-border bg-card/50 p-5 lg:col-span-1">
          <Icon className="h-8 w-8 shrink-0 text-accent" strokeWidth={1.5} />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {programmeId === "refosec"
              ? `RefoSec tracks environmental projects at the community level — it is not linked to individual beneficiary records.`
              : programmeId === "nutrition"
                ? `The Dzikwa Kitchen tracks nutrition support at the activity level — meals, food parcels and beneficiaries reached.`
                : programmeId === "arts_sports"
                  ? `Arts & Sports activities are logged at the session / event level. Performing Arts records migrated here from Wellbeing.`
                  : `Every record below links back to the same Beneficiary ID — no duplicate child records.`}
          </p>
        </div>
      </div>

      <div className="mb-4 border-b border-border pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Enrollment</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">Children in {programme.name}</h2>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-md" />
          ))}
        </div>
      ) : enrolled.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">
            No children are enrolled in {programme.name} yet. Enrollment is managed from each
            beneficiary's record.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
          {enrolled.map((b) => (
            <li key={b.id}>
              <Link
                to={`/beneficiaries/${b.id}`}
                className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50"
              >
                <Avatar className="h-9 w-9">
                  {b.photo && (
                    <AvatarImage src={pb.files.getURL(b, b.photo, { thumb: "200x200" })} alt={b.full_name} />
                  )}
                  <AvatarFallback className="bg-secondary text-xs font-bold text-secondary-foreground">
                    {initials(b.full_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{b.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {b.beneficiary_id} · {b.school || "No school recorded"} · {b.grade || "—"}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[b.status] || STATUS_STYLES.inactive}`}
                >
                  {statusLabel(b.status)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {programmeId === "education" && <EducationModule enrolled={enrolled} allBeneficiaries={beneficiaries} />}
      {programmeId === "wellbeing" && <WellbeingModule enrolled={enrolled} allBeneficiaries={beneficiaries} />}
      {programmeId === "arts_sports" && <ArtsSportsModule />}
      {programmeId === "nutrition" && <NutritionModule />}
      {programmeId === "refosec" && <RefoSecModule />}
    </div>
  );
};

export default ProgrammePage;

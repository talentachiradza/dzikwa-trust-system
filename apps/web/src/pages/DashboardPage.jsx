import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";
import { ArrowRight, Users, GraduationCap, HeartPulse, Trophy, UtensilsCrossed, ShieldCheck, TreePine, IdCard } from "lucide-react";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { PROGRAMMES, programmeEnrolled, canViewHealthcare, roleLabel } from "@/lib/roles";
import { initials, STATUS_STYLES, statusLabel } from "@/lib/beneficiaries";
import PageHeader from "@/components/PageHeader";
import ClockWidget from "@/components/ClockWidget";
import NoticeWidget from "@/components/NoticeWidget";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const KpiCard = ({ label, value, caption, highlight = false }) => (
  <div
    className={
      highlight
        ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground"
        : "kpi-card rounded-md border border-border bg-card p-5"
    }
  >
    <p
      className={
        highlight
          ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65"
          : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
      }
    >
      {label}
    </p>
    <p className="mt-2 text-4xl font-black tracking-tight">{value}</p>
    {caption && (
      <p className={highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"}>
        {caption}
      </p>
    )}
  </div>
);

const DashboardPage = () => {
  const { user } = useAuth();
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [nutrition, setNutrition] = useState([]);
  const [healthcare, setHealthcare] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [history, setHistory] = useState([]);
  const [reforestation, setReforestation] = useState([]);
  const [agriculture, setAgriculture] = useState([]);
  const [livestock, setLivestock] = useState([]);
  const [arts, setArts] = useState([]);
  const [sports, setSports] = useState([]);
  const [trips, setTrips] = useState([]);
  const [girls, setGirls] = useState([]);
  const [birthCerts, setBirthCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const reqs = [
      pb.collection("beneficiaries").getFullList({ sort: "-created" }).then((rows) => !cancelled && setBeneficiaries(rows)).catch((err) => {
        if (!cancelled && err?.status !== 0) setError("Could not load dashboard data.");
      }),
      pb.collection("attendance").getFullList({ sort: "-date" }).then((rows) => !cancelled && setAttendance(rows)).catch(() => {}),
      pb.collection("nutrition_activities").getFullList({ sort: "-date" }).then((rows) => !cancelled && setNutrition(rows)).catch(() => {}),
    ];
    if (canViewHealthcare(user?.role)) {
      reqs.push(pb.collection("healthcare_activities").getFullList({ sort: "-date" }).then((rows) => !cancelled && setHealthcare(rows)).catch(() => {}));
    }
    reqs.push(pb.collection("opportunities").getFullList({ sort: "-date_posted" }).then((rows) => !cancelled && setOpportunities(rows)).catch(() => {}));
    reqs.push(pb.collection("opportunity_history").getFullList({ sort: "-date" }).then((rows) => !cancelled && setHistory(rows)).catch(() => {}));
    reqs.push(pb.collection("reforestation_events").getFullList({ sort: "-date" }).then((rows) => !cancelled && setReforestation(rows)).catch(() => {}));
    reqs.push(pb.collection("agriculture_projects").getFullList({ sort: "-date" }).then((rows) => !cancelled && setAgriculture(rows)).catch(() => {}));
    reqs.push(pb.collection("livestock_records").getFullList({ sort: "-date" }).then((rows) => !cancelled && setLivestock(rows)).catch(() => {}));
    reqs.push(pb.collection("performing_arts_sessions").getFullList({ sort: "-date" }).then((rows) => !cancelled && setArts(rows)).catch(() => {}));
    reqs.push(pb.collection("sports_activities").getFullList({ sort: "-date" }).then((rows) => !cancelled && setSports(rows)).catch(() => {}));
    reqs.push(pb.collection("field_trips").getFullList({ sort: "-date" }).then((rows) => !cancelled && setTrips(rows)).catch(() => {}));
    reqs.push(pb.collection("girls_empowerment_sessions").getFullList({ sort: "-date" }).then((rows) => !cancelled && setGirls(rows)).catch(() => {}));
    reqs.push(pb.collection("birth_certificates").getFullList({ sort: "-created" }).then((rows) => !cancelled && setBirthCerts(rows)).catch(() => {}));
    Promise.all(reqs).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [user?.role]);

  const stats = useMemo(() => {
    const active = beneficiaries.filter((b) => b.status === "active");
    const perProgramme = PROGRAMMES.map((p) => ({
      ...p,
      count: active.filter((b) => programmeEnrolled(b, p.id)).length,
    }));
    return {
      total: beneficiaries.length,
      active: active.length,
      inactive: beneficiaries.filter((b) => b.status === "inactive").length,
      graduated: beneficiaries.filter((b) => b.status === "graduated").length,
      perProgramme,
    };
  }, [beneficiaries]);

  const moduleStats = useMemo(() => {
    const now = new Date();
    const inMonth = (d) => {
      const dt = new Date(d);
      return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
    };
    const monthAtt = attendance.filter((a) => inMonth(a.date));
    const present = monthAtt.filter((a) => a.status === "present").length;
    const attRate = monthAtt.length ? Math.round((present / monthAtt.length) * 100) : null;
    const ictCount = beneficiaries.filter((b) => b.ict_participation).length;
    const eduLevels = {
      primary: beneficiaries.filter((b) => b.education_level === "primary").length,
      secondary: beneficiaries.filter((b) => b.education_level === "secondary").length,
      higher: beneficiaries.filter((b) => b.education_level === "higher").length,
    };
    const nutMonth = nutrition.filter((n) => inMonth(n.date));
    const nutritionReached = nutMonth.reduce((acc, n) => acc + (Number(n.beneficiaries_reached) || 0), 0);
    const hcMonth = healthcare.filter((h) => inMonth(h.date));

    // Arts & Sports
    const artsMonth = arts.filter((a) => inMonth(a.date));
    const sportsMonth = sports.filter((a) => inMonth(a.date));
    const tripsMonth = trips.filter((a) => inMonth(a.date));

    // Wellbeing — Sisterhood Club + birth certs
    const girlsMonth = girls.filter((g) => inMonth(g.date));
    const birthCertCount = birthCerts.length;

    // Edu4Talent
    const edu4talentActive = beneficiaries.filter((b) => b.status === "active" && (b.programmes || []).includes("edu4talent")).length;
    const openOpps = opportunities.filter((o) => o.status === "open").length;
    const placements = history.filter((h) => h.outcome === "placed" || h.outcome === "completed").length;

    // RefoSec
    const treesPlanted = reforestation.reduce((acc, r) => acc + (Number(r.trees_planted) || 0), 0);
    const treesSurviving = reforestation.reduce((acc, r) => acc + (Number(r.trees_surviving) || 0), 0);
    const activeAgri = agriculture.filter((a) => a.status === "active").length;
    const livestockHead = livestock.reduce((acc, r) => acc + (Number(r.count) || 0), 0);

    return {
      attRate,
      attMarks: monthAtt.length,
      ictCount,
      eduLevels,
      nutritionReached,
      nutritionActivities: nutMonth.length,
      healthcareActivities: hcMonth.length,
      edu4talentActive: edu4talentActive.length,
      openOpps,
      placements,
      treesPlanted,
      treesSurviving,
      activeAgri,
      livestockHead,
      artsMonth: artsMonth.length,
      sportsMonth: sportsMonth.length,
      tripsMonth: tripsMonth.length,
      sisterhoodMonth: girlsMonth.length,
      birthCertCount,
    };
  }, [attendance, beneficiaries, nutrition, healthcare, opportunities, history, reforestation, agriculture, livestock, arts, sports, trips, girls, birthCerts]);

  const staffProgramme = PROGRAMMES.find((p) => p.staffRole === user?.role);
  const recent = beneficiaries.slice(0, 6);
  const firstName = (user?.name || "").split(" ")[0] || "there";

  return (
    <div>
      <Helmet>
        <title>Dashboard — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="Role-aware overview of beneficiaries and programmes at Dzikwa Trust, Dzivarasekwa."
        />
      </Helmet>

      <PageHeader
        kicker={`Dzikwa Trust · ${roleLabel(user?.role)}`}
        title={`Hello, ${firstName}`}
        description={
          staffProgramme
            ? `Here is the current state of the registry, with your ${staffProgramme.name} programme highlighted.`
            : "Here is the current state of the beneficiary registry across all four programmes."
        }
      />

      <ClockWidget />

      <NoticeWidget />

      {error && (
        <p className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-md" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Active beneficiaries"
              value={stats.active}
              caption={`${stats.total} total records in the registry`}
              highlight
            />
            {stats.perProgramme.slice(0, 3).map((p) => (
              <KpiCard
                key={p.id}
                label={p.name}
                value={p.count}
                caption="active children enrolled"
              />
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label={stats.perProgramme[3].name}
              value={stats.perProgramme[3].count}
              caption="active children / activities"
            />
            <KpiCard
              label={stats.perProgramme[4].name}
              value={stats.perProgramme[4].count}
              caption="active children enrolled"
            />
            <KpiCard label="Inactive" value={stats.inactive} caption="temporarily paused" />
            <KpiCard label="Graduated" value={stats.graduated} caption="completed the programme" />
          </div>

          {/* Programme modules summary widgets */}
          <div className="mt-10">
            <div className="mb-4 border-b border-border pb-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                Programme modules
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight">All programmes at a glance</h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* Education widget */}
              <Link
                to="/programmes/education"
                className="group rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-2 text-accent">
                  <GraduationCap className="h-5 w-5" strokeWidth={1.8} />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">Education</p>
                </div>
                <div className="mt-4 kpi-mini-grid grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-2xl font-black tracking-tight">
                      {moduleStats.attRate === null ? "—" : `${moduleStats.attRate}%`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Attendance this month</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.eduLevels.primary}</p>
                    <p className="text-[11px] text-muted-foreground">Primary</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.eduLevels.secondary + moduleStats.eduLevels.higher}</p>
                    <p className="text-[11px] text-muted-foreground">Secondary + higher</p>
                  </div>
                </div>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary group-hover:underline">
                  Open Education module <ArrowRight className="h-4 w-4" />
                </p>
              </Link>

              {/* Wellbeing widget */}
              <Link
                to="/programmes/wellbeing"
                className="group rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-2 text-accent">
                  <HeartPulse className="h-5 w-5" strokeWidth={1.8} />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">Wellbeing</p>
                </div>
                <div className="mt-4 kpi-mini-grid grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-2xl font-black tracking-tight">
                      {canViewHealthcare(user?.role) ? moduleStats.healthcareActivities : "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Healthcare activities</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.birthCertCount}</p>
                    <p className="text-[11px] text-muted-foreground">Birth cert records</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.sisterhoodMonth}</p>
                    <p className="text-[11px] text-muted-foreground">Sisterhood (month)</p>
                  </div>
                </div>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary group-hover:underline">
                  Open Wellbeing module <ArrowRight className="h-4 w-4" />
                </p>
              </Link>

              {/* Arts & Sports widget */}
              <Link
                to="/programmes/arts_sports"
                className="group rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-2 text-accent">
                  <Trophy className="h-5 w-5" strokeWidth={1.8} />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">Arts &amp; Sports</p>
                </div>
                <div className="mt-4 kpi-mini-grid grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.artsMonth}</p>
                    <p className="text-[11px] text-muted-foreground">Arts (month)</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.sportsMonth}</p>
                    <p className="text-[11px] text-muted-foreground">Sports (month)</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.tripsMonth}</p>
                    <p className="text-[11px] text-muted-foreground">Field trips (month)</p>
                  </div>
                </div>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary group-hover:underline">
                  Open Arts &amp; Sports module <ArrowRight className="h-4 w-4" />
                </p>
              </Link>

              {/* Nutrition widget */}
              <Link
                to="/programmes/nutrition"
                className="group rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-2 text-accent">
                  <UtensilsCrossed className="h-5 w-5" strokeWidth={1.8} />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">Nutrition — Dzikwa Kitchen</p>
                </div>
                <div className="mt-4 kpi-mini-grid grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.nutritionReached}</p>
                    <p className="text-[11px] text-muted-foreground">Reached (month)</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.nutritionActivities}</p>
                    <p className="text-[11px] text-muted-foreground">Activities (month)</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.ictCount}</p>
                    <p className="text-[11px] text-muted-foreground">ICT participants</p>
                  </div>
                </div>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary group-hover:underline">
                  Open Nutrition module <ArrowRight className="h-4 w-4" />
                </p>
              </Link>

              {/* RefoSec widget */}
              <Link
                to="/programmes/refosec"
                className="group rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-2 text-accent">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">RefoSec</p>
                </div>
                <div className="mt-4 kpi-mini-grid grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.treesPlanted}</p>
                    <p className="text-[11px] text-muted-foreground">Trees planted</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.activeAgri}</p>
                    <p className="text-[11px] text-muted-foreground">Active agri projects</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black tracking-tight">{moduleStats.livestockHead}</p>
                    <p className="text-[11px] text-muted-foreground">Livestock (head)</p>
                  </div>
                </div>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary group-hover:underline">
                  Open RefoSec module <ArrowRight className="h-4 w-4" />
                </p>
              </Link>
            </div>
          </div>

          {/* Recent activity */}
          <div className="mt-10">
            <div className="mb-4 flex items-end justify-between border-b border-border pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
                  Recent registry activity
                </p>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight">Latest additions</h2>
              </div>
              <Link to="/beneficiaries" className="text-sm font-semibold text-primary hover:underline">
                View all
              </Link>
            </div>

            {recent.length === 0 ? (
              <div className="flex flex-col items-center rounded-md border border-dashed border-border bg-card p-10 text-center">
                <Users className="mb-3 h-7 w-7 text-muted-foreground" strokeWidth={1.5} />
                <p className="text-sm text-muted-foreground">
                  No beneficiaries registered yet. Add the first child from the Beneficiaries section.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
                {recent.map((b) => (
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
                          {b.beneficiary_id} · {b.school || "No school recorded"}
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
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardPage;

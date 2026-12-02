import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Search, Users } from "lucide-react";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { canWriteBeneficiaries, programmeLabel } from "@/lib/roles";
import { ageFromDob, ageGroup, initials, STATUS_STYLES, statusLabel } from "@/lib/beneficiaries";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const BeneficiariesPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [ageFilter, setAgeFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    pb.collection("beneficiaries")
      .getFullList({ sort: "-created" })
      .then((rows) => {
        if (!cancelled) setBeneficiaries(rows);
      })
      .catch((err) => {
        if (!cancelled && err?.status !== 0) setError("Could not load the beneficiary registry.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const schools = useMemo(
    () => [...new Set(beneficiaries.map((b) => b.school).filter(Boolean))].sort(),
    [beneficiaries],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return beneficiaries.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (schoolFilter !== "all" && b.school !== schoolFilter) return false;
      if (ageFilter !== "all" && ageGroup(b.date_of_birth) !== ageFilter) return false;
      if (!q) return true;
      return [b.full_name, b.beneficiary_id, b.guardian_name, b.school]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(q));
    });
  }, [beneficiaries, query, statusFilter, schoolFilter, ageFilter]);

  return (
    <div>
      <Helmet>
        <title>Beneficiaries — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="The central beneficiary registry for Dzikwa Trust — one record per child, linked across all programmes."
        />
      </Helmet>

      <PageHeader
        kicker="Central registry · Single source of truth"
        title="Beneficiaries"
        description="One record per child. Every programme — Education, Wellbeing, Edu4Talent and RefoSec — links back to the same Beneficiary ID."
        actions={
          canWriteBeneficiaries(user?.role) && (
            <Button onClick={() => navigate("/beneficiaries/new")}>
              <Plus className="mr-2 h-4 w-4" /> Add beneficiary
            </Button>
          )
        }
      />

      {/* Filters */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, ID, guardian…"
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="graduated">Graduated</SelectItem>
          </SelectContent>
        </Select>
        <Select value={schoolFilter} onValueChange={setSchoolFilter}>
          <SelectTrigger>
            <SelectValue placeholder="School" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All schools</SelectItem>
            {schools.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={ageFilter} onValueChange={setAgeFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Age" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All ages</SelectItem>
            <SelectItem value="under-12">Under 12</SelectItem>
            <SelectItem value="12-17">12 – 17</SelectItem>
            <SelectItem value="18+">18 and over</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && (
        <p className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {/* List */}
      <div className="overflow-hidden rounded-md border border-border bg-card">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <Users className="mb-3 h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
            <p className="font-semibold text-foreground">No beneficiaries found</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {beneficiaries.length === 0
                ? "The registry is empty. Add the first child to get started."
                : "Try adjusting your search or filters."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Beneficiary</th>
                  <th className="px-4 py-3 font-semibold">ID</th>
                  <th className="px-4 py-3 font-semibold">Age</th>
                  <th className="px-4 py-3 font-semibold">School</th>
                  <th className="px-4 py-3 font-semibold">Grade</th>
                  <th className="px-4 py-3 font-semibold">Programmes</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((b) => {
                  const age = ageFromDob(b.date_of_birth);
                  return (
                    <tr
                      key={b.id}
                      onClick={() => navigate(`/beneficiaries/${b.id}`)}
                      className="cursor-pointer transition-colors hover:bg-muted/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            {b.photo && (
                              <AvatarImage
                                src={pb.files.getURL(b, b.photo, { thumb: "200x200" })}
                                alt={b.full_name}
                              />
                            )}
                            <AvatarFallback className="bg-secondary text-xs font-bold text-secondary-foreground">
                              {initials(b.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-semibold text-foreground">{b.full_name}</p>
                            <p className="text-xs capitalize text-muted-foreground">{b.gender || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                        {b.beneficiary_id || "—"}
                      </td>
                      <td className="px-4 py-3">{age !== null ? age : "—"}</td>
                      <td className="max-w-[180px] truncate px-4 py-3">{b.school || "—"}</td>
                      <td className="px-4 py-3">{b.grade || "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-[200px] flex-wrap gap-1">
                          {(b.programmes || []).length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            (b.programmes || []).map((p) => (
                              <span
                                key={p}
                                className="rounded-full border border-accent/25 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent"
                              >
                                {programmeLabel(p)}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[b.status] || STATUS_STYLES.inactive}`}
                        >
                          {statusLabel(b.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Showing {filtered.length} of {beneficiaries.length} records.
        </p>
      )}
    </div>
  );
};

export default BeneficiariesPage;

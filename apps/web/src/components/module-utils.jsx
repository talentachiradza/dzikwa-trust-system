import React from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const KpiCard = ({ label, value, caption, icon: Icon, highlight = false }) => (
  <div
    className={
      highlight
        ? "kpi-card rounded-md bg-primary p-5 text-primary-foreground"
        : "kpi-card rounded-md border border-border bg-card p-5"
    }
  >
    <div className="flex items-center justify-between">
      <p
        className={
          highlight
            ? "text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65"
            : "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
        }
      >
        {label}
      </p>
      {Icon && (
        <Icon
          className={highlight ? "h-4 w-4 text-white/70" : "h-4 w-4 text-accent"}
          strokeWidth={1.8}
        />
      )}
    </div>
    <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
    {caption && (
      <p className={highlight ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-muted-foreground"}>
        {caption}
      </p>
    )}
  </div>
);

export const ActivityTable = ({ rows, columns, emptyLabel = "No records yet." }) => {
  if (!rows)
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-md" />
        ))}
      </div>
    );
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {columns.map((c) => (
                <th key={c.key} className="px-4 py-3 font-semibold">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-muted/40">
                {columns.map((c) => (
                  <td key={c.key} className="px-4 py-3">
                    {c.render ? c.render(r) : r[c.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const FormShell = ({ title, onSubmit, isSaving, children }) => (
  <form onSubmit={onSubmit} className="mb-8 rounded-md border border-border bg-card p-6">
    <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{title}</p>
    {children}
    <div className="mt-5">
      <Button type="submit" disabled={isSaving}>
        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        <Plus className="mr-2 h-4 w-4" /> Save record
      </Button>
    </div>
  </form>
);

export const BeneficiarySelect = ({ beneficiaries, value, onChange, placeholder = "Select beneficiary" }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {beneficiaries.map((b) => (
        <SelectItem key={b.id} value={b.id}>
          {b.full_name} · {b.beneficiary_id}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export const StaffSelect = ({ staff, value, onChange, placeholder = "Select staff" }) => (
  <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
    <SelectTrigger>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="none">— None —</SelectItem>
      {staff.map((s) => (
        <SelectItem key={s.id} value={s.id}>
          {s.name || s.email}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

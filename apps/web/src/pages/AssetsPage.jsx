import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Plus, Package, Search, Trash2, Wrench, MapPin, User2 } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  canWriteAssets,
  canDeleteAssets,
  assetCategoryLabel,
  assetConditionLabel,
  ASSET_CONDITION_STYLES,
} from "@/lib/roles";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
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

const EMPTY = {
  asset_name: "",
  category: "equipment",
  location: "",
  responsible_staff: "none",
  condition: "good",
  purchase_date: "",
  last_maintenance_date: "",
  serial_number: "",
  notes: "",
};

const AssetsPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteAssets(user?.role);
  const canDelete = canDeleteAssets(user?.role);

  const [assets, setAssets] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  // filters
  const [query, setQuery] = useState("");
  const [fCategory, setFCategory] = useState("all");
  const [fCondition, setFCondition] = useState("all");
  const [fStaff, setFStaff] = useState("all");

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb.collection("assets").getFullList({ sort: "asset_name", expand: "responsible_staff" }).then(setAssets).catch(() => setAssets([])),
      pb.collection("users").getFullList({ sort: "name" }).then(setStaff).catch(() => setStaff([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (assets || []).filter((a) => {
      if (fCategory !== "all" && a.category !== fCategory) return false;
      if (fCondition !== "all" && (a.condition || "") !== fCondition) return false;
      if (fStaff !== "all" && (a.responsible_staff || "none") !== fStaff) return false;
      if (!q) return true;
      const hay = `${a.asset_name || ""} ${a.location || ""} ${a.serial_number || ""} ${a.category || ""} ${a.notes || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [assets, query, fCategory, fCondition, fStaff]);

  const stats = useMemo(() => {
    const list = assets || [];
    const needsMaintenance = list.filter((a) => {
      if (!a.last_maintenance_date) return false;
      const d = new Date(a.last_maintenance_date);
      const days = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
      return days > 90;
    }).length;
    const damaged = list.filter((a) => a.condition === "poor" || a.condition === "damaged").length;
    return { total: list.length, needsMaintenance, damaged };
  }, [assets]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.asset_name.trim()) return toast.error("Asset name is required.");
    setSaving(true);
    try {
      const rec = await pb.collection("assets").create({
        asset_name: form.asset_name.trim(),
        category: form.category,
        location: form.location.trim(),
        responsible_staff: form.responsible_staff === "none" ? null : form.responsible_staff,
        condition: form.condition,
        purchase_date: form.purchase_date || null,
        last_maintenance_date: form.last_maintenance_date || null,
        serial_number: form.serial_number.trim(),
        notes: form.notes.trim(),
      });
      const expanded = await pb.collection("assets").getOne(rec.id, { expand: "responsible_staff" });
      setAssets((prev) => (prev === null ? [expanded] : [...(prev || []), expanded].sort((a, b) => a.asset_name.localeCompare(b.asset_name))));
      toast.success("Asset recorded.");
      setForm(EMPTY);
    } catch (err) {
      toast.error("Could not save the asset.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a) => {
    if (!canDelete) return;
    if (!window.confirm(`Remove “${a.asset_name}” from the asset register?`)) return;
    try {
      await pb.collection("assets").delete(a.id);
      setAssets((prev) => (prev || []).filter((x) => x.id !== a.id));
      toast.success("Asset removed.");
    } catch (err) {
      toast.error("Could not remove the asset.");
    }
  };

  const hasFilters = fCategory !== "all" || fCondition !== "all" || fStaff !== "all" || query;

  return (
    <div>
      <Helmet>
        <title>Assets — Dzikwa Trust Management System</title>
        <meta name="description" content="Organisational asset register — track equipment, furniture, vehicles, IT devices and buildings with location, responsible staff, condition and maintenance dates." />
      </Helmet>

      <PageHeader
        kicker="Cross-cutting module · Asset Management"
        title="Assets"
        description="Track organisational assets — equipment, furniture, vehicles, IT devices and buildings — with location, responsible staff, condition and maintenance dates."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-md" />)
        ) : (
          <>
            <KpiCard label="Total assets" value={stats.total} caption="in the register" icon={Package} highlight />
            <KpiCard label="Needs maintenance" value={stats.needsMaintenance} caption="last service over 90 days ago" icon={Wrench} />
            <KpiCard label="Poor / damaged" value={stats.damaged} caption="require attention" icon={Package} />
            <KpiCard label="Categories" value={[...new Set((assets || []).map((a) => a.category))].length} caption="asset types tracked" icon={Package} />
          </>
        )}
      </div>

      {/* Add asset form */}
      {canWrite && (
        <form onSubmit={submit} className="mb-8 rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Record an asset</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2"><Label htmlFor="a-name">Asset name *</Label><Input id="a-name" required value={form.asset_name} onChange={(e) => setForm((f) => ({ ...f, asset_name: e.target.value }))} placeholder="e.g. Toyota Hilux — Field Vehicle" /></div>
            <div className="space-y-2">
              <Label>Category *</Label>
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="equipment">Equipment</SelectItem>
                  <SelectItem value="furniture">Furniture</SelectItem>
                  <SelectItem value="vehicle">Vehicle</SelectItem>
                  <SelectItem value="it_device">IT Device</SelectItem>
                  <SelectItem value="building">Building</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Condition</Label>
              <Select value={form.condition} onValueChange={(v) => setForm((f) => ({ ...f, condition: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="good">Good</SelectItem>
                  <SelectItem value="fair">Fair</SelectItem>
                  <SelectItem value="poor">Poor</SelectItem>
                  <SelectItem value="damaged">Damaged</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-2"><Label htmlFor="a-loc">Location</Label><Input id="a-loc" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Dzivarasekwa 1 office" /></div>
            <div className="space-y-2">
              <Label>Responsible staff</Label>
              <Select value={form.responsible_staff} onValueChange={(v) => setForm((f) => ({ ...f, responsible_staff: v }))}>
                <SelectTrigger><SelectValue placeholder="Assign staff member" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Unassigned —</SelectItem>
                  {staff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label htmlFor="a-purchase">Purchase date</Label><Input id="a-purchase" type="date" value={form.purchase_date} onChange={(e) => setForm((f) => ({ ...f, purchase_date: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="a-maint">Last maintenance date</Label><Input id="a-maint" type="date" value={form.last_maintenance_date} onChange={(e) => setForm((f) => ({ ...f, last_maintenance_date: e.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="a-serial">Serial number</Label><Input id="a-serial" value={form.serial_number} onChange={(e) => setForm((f) => ({ ...f, serial_number: e.target.value }))} placeholder="Asset tag / serial" /></div>
            <div className="space-y-2 lg:col-span-3"><Label htmlFor="a-notes">Notes</Label><Textarea id="a-notes" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Service history, warranty, access details…" /></div>
          </div>
          <div className="mt-5">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Plus className="mr-2 h-4 w-4" /> Save asset
            </Button>
          </div>
        </form>
      )}

      {/* Search + filters */}
      <div className="mb-6 rounded-md border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2 lg:col-span-2">
            <Label htmlFor="a-search">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="a-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, location, serial…" className="pl-9" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={fCategory} onValueChange={setFCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                <SelectItem value="equipment">Equipment</SelectItem>
                <SelectItem value="furniture">Furniture</SelectItem>
                <SelectItem value="vehicle">Vehicle</SelectItem>
                <SelectItem value="it_device">IT Device</SelectItem>
                <SelectItem value="building">Building</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Condition</Label>
            <Select value={fCondition} onValueChange={setFCondition}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All conditions</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="good">Good</SelectItem>
                <SelectItem value="fair">Fair</SelectItem>
                <SelectItem value="poor">Poor</SelectItem>
                <SelectItem value="damaged">Damaged</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Responsible staff</Label>
            <Select value={fStaff} onValueChange={setFStaff}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All staff</SelectItem>
                <SelectItem value="none">— Unassigned —</SelectItem>
                {staff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name || s.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasFilters && (
            <div className="flex items-end">
              <Button type="button" variant="outline" className="w-full" onClick={() => { setQuery(""); setFCategory("all"); setFCondition("all"); setFStaff("all"); }}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Showing {filtered.length} of {(assets || []).length} assets</p>
      </div>

      {/* Asset list */}
      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-md border border-dashed border-border bg-card p-12 text-center">
          <Package className="mb-3 h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">
            {hasFilters ? "No assets match these filters." : canWrite ? "No assets recorded yet. Add the first asset above." : "No assets recorded yet."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
          {filtered.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Package className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground">{a.asset_name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{assetCategoryLabel(a.category)}</span>
                  {a.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {a.location}</span>}
                  {a.expand?.responsible_staff && <span className="inline-flex items-center gap-1"><User2 className="h-3 w-3" /> {a.expand.responsible_staff.name || a.expand.responsible_staff.email}</span>}
                  {a.serial_number && <span className="font-mono">{a.serial_number}</span>}
                  {a.last_maintenance_date && <span className="inline-flex items-center gap-1"><Wrench className="h-3 w-3" /> {formatDate(a.last_maintenance_date)}</span>}
                </div>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ASSET_CONDITION_STYLES[a.condition] || "bg-muted text-muted-foreground border-border"}`}>
                {assetConditionLabel(a.condition)}
              </span>
              {canDelete && (
                <button type="button" onClick={() => remove(a)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Remove asset">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AssetsPage;

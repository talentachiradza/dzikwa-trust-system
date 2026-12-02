import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import {
  Loader2,
  Plus,
  FolderArchive,
  Trash2,
  Download,
  FileText,
  Image as ImageIcon,
  File,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  canWriteDocuments,
  canDeleteDocuments,
  programmeOptionLabel,
  documentTypeLabel,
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

const DOC_TYPE_STYLE = {
  report: "bg-primary/10 text-primary border-primary/25",
  receipt: "bg-accent/10 text-accent border-accent/25",
  photo: "bg-emerald-100 text-emerald-700 border-emerald-200",
  certificate: "bg-amber-100 text-amber-700 border-amber-200",
  agreement: "bg-violet-100 text-violet-700 border-violet-200",
  other: "bg-muted text-muted-foreground border-border",
};

const fileIcon = (filename) => {
  const name = String(filename || "").toLowerCase();
  if (/\.(jpg|jpeg|png|webp|gif)$/.test(name)) return ImageIcon;
  if (/\.pdf$/.test(name)) return FileText;
  return File;
};

const fileUrl = (rec) => pb.files.getURL(rec, rec.file);

const DocumentsPage = () => {
  const { user } = useAuth();
  const canWrite = canWriteDocuments(user?.role);
  const canDelete = canDeleteDocuments(user?.role);

  const [documents, setDocuments] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // filters
  const [search, setSearch] = useState("");
  const [fProgramme, setFProgramme] = useState("all");
  const [fProject, setFProject] = useState("all");
  const [fType, setFType] = useState("all");
  const [fFrom, setFFrom] = useState("");
  const [fTo, setFTo] = useState("");

  // upload form
  const [form, setForm] = useState({
    title: "",
    programme: "none",
    project: "none",
    document_type: "report",
    notes: "",
  });
  const [file, setFile] = useState(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      pb
        .collection("documents")
        .getFullList({ sort: "-created", expand: "project,created_by" })
        .then(setDocuments)
        .catch(() => setDocuments([])),
      pb.collection("projects").getFullList({ sort: "project_name" }).then(setProjects).catch(() => setProjects([])),
    ]).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = fFrom ? new Date(fFrom + "T00:00:00") : null;
    const to = fTo ? new Date(fTo + "T23:59:59") : null;
    return (documents || []).filter((d) => {
      if (fProgramme !== "all" && (d.programme || "none") !== fProgramme) return false;
      if (fProject !== "all" && (d.project || "none") !== fProject) return false;
      if (fType !== "all" && d.document_type !== fType) return false;
      if (from && new Date(d.created) < from) return false;
      if (to && new Date(d.created) > to) return false;
      if (q) {
        const hay = `${d.title || ""} ${d.notes || ""} ${d.document_type || ""} ${d.programme || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, search, fProgramme, fProject, fType, fFrom, fTo]);

  const projectById = useMemo(() => {
    const m = {};
    for (const p of projects) m[p.id] = p;
    return m;
  }, [projects]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error("A title is required.");
    if (!file) return toast.error("Choose a file to upload.");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("title", form.title.trim());
      fd.append("programme", form.programme);
      fd.append("project", form.project === "none" ? "" : form.project);
      fd.append("document_type", form.document_type);
      fd.append("notes", form.notes.trim());
      fd.append("file", file);
      const rec = await pb.collection("documents").create(fd);
      const expanded = await pb.collection("documents").getOne(rec.id, { expand: "project,created_by" });
      setDocuments((prev) => (prev === null ? [expanded] : [expanded, ...prev]));
      toast.success("Document uploaded.");
      setForm({ title: "", programme: "none", project: "none", document_type: "report", notes: "" });
      setFile(null);
      e.target.reset?.();
    } catch (err) {
      toast.error("Could not upload the document.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (d) => {
    if (!canDelete) return;
    if (!window.confirm(`Remove “${d.title}” from the library? The stored file will be deleted.`)) return;
    try {
      await pb.collection("documents").delete(d.id);
      setDocuments((prev) => (prev || []).filter((x) => x.id !== d.id));
      toast.success("Document removed.");
    } catch (err) {
      toast.error("Could not remove the document.");
    }
  };

  const hasFilters = fProgramme !== "all" || fProject !== "all" || fType !== "all" || fFrom || fTo || search;

  return (
    <div>
      <Helmet>
        <title>Document Library — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="A shared document library for Dzikwa Trust — upload and tag files by programme, project and document type, then search by tag or upload date."
        />
      </Helmet>

      <PageHeader
        kicker="Cross-cutting module · Document Library"
        title="Document Library"
        description="Upload and store reports, receipts, photos, certificates and agreements. Tag every file by programme, project and document type, then search by tag or upload date."
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-md" />)
        ) : (
          <>
            <div className="kpi-card rounded-md bg-primary p-5 text-primary-foreground">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/65">Documents</p>
              <p className="mt-2 text-3xl font-black tracking-tight">{(documents || []).length}</p>
              <p className="mt-1 text-xs text-white/70">files in the library</p>
            </div>
            <div className="kpi-card rounded-md border border-border bg-card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Reports</p>
              <p className="mt-2 text-3xl font-black tracking-tight">
                {(documents || []).filter((d) => d.document_type === "report").length}
              </p>
            </div>
            <div className="kpi-card rounded-md border border-border bg-card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Receipts</p>
              <p className="mt-2 text-3xl font-black tracking-tight">
                {(documents || []).filter((d) => d.document_type === "receipt").length}
              </p>
            </div>
            <div className="kpi-card rounded-md border border-border bg-card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Photos</p>
              <p className="mt-2 text-3xl font-black tracking-tight">
                {(documents || []).filter((d) => d.document_type === "photo").length}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Upload form */}
      {canWrite && (
        <form onSubmit={submit} className="mb-8 rounded-md border border-border bg-card p-6">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Upload a document</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="doc-title">Title *</Label>
              <Input
                id="doc-title"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Term 2 Fees Report 2026"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-file">File *</Label>
              <Input
                id="doc-file"
                type="file"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="cursor-pointer file:mr-3 file:rounded file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground"
              />
            </div>
            <div className="space-y-2">
              <Label>Document type *</Label>
              <Select
                value={form.document_type}
                onValueChange={(v) => setForm((f) => ({ ...f, document_type: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="report">Report</SelectItem>
                  <SelectItem value="receipt">Receipt</SelectItem>
                  <SelectItem value="photo">Photo</SelectItem>
                  <SelectItem value="certificate">Certificate</SelectItem>
                  <SelectItem value="agreement">Agreement</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Programme</Label>
              <Select value={form.programme} onValueChange={(v) => setForm((f) => ({ ...f, programme: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  <SelectItem value="education">Education</SelectItem>
                  <SelectItem value="wellbeing">Wellbeing</SelectItem>
                  <SelectItem value="edu4talent">Edu4Talent</SelectItem>
                  <SelectItem value="refosec">RefoSec</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Project</Label>
              <Select value={form.project} onValueChange={(v) => setForm((f) => ({ ...f, project: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.project_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-3">
              <Label htmlFor="doc-notes">Notes</Label>
              <Textarea
                id="doc-notes"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Optional description or context…"
              />
            </div>
          </div>
          <div className="mt-5">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Plus className="mr-2 h-4 w-4" /> Upload document
            </Button>
          </div>
        </form>
      )}

      {/* Search + filters */}
      <div className="mb-6 rounded-md border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2 lg:col-span-2">
            <Label htmlFor="doc-search">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="doc-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, notes or type…"
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Programme</Label>
            <Select value={fProgramme} onValueChange={setFProgramme}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All programmes</SelectItem>
                <SelectItem value="none">— None —</SelectItem>
                <SelectItem value="education">Education</SelectItem>
                <SelectItem value="wellbeing">Wellbeing</SelectItem>
                <SelectItem value="edu4talent">Edu4Talent</SelectItem>
                <SelectItem value="refosec">RefoSec</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Document type</Label>
            <Select value={fType} onValueChange={setFType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="report">Report</SelectItem>
                <SelectItem value="receipt">Receipt</SelectItem>
                <SelectItem value="photo">Photo</SelectItem>
                <SelectItem value="certificate">Certificate</SelectItem>
                <SelectItem value="agreement">Agreement</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Project</Label>
            <Select value={fProject} onValueChange={setFProject}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                <SelectItem value="none">— None —</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.project_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="doc-from">Uploaded from</Label>
            <Input id="doc-from" type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="doc-to">Uploaded to</Label>
            <Input id="doc-to" type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} />
          </div>
          {hasFilters && (
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setSearch("");
                  setFProgramme("all");
                  setFProject("all");
                  setFType("all");
                  setFFrom("");
                  setFTo("");
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Showing {filtered.length} of {(documents || []).length} documents
        </p>
      </div>

      {/* Document grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-md" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-md border border-dashed border-border bg-card p-12 text-center">
          <FolderArchive className="mb-3 h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">
            {hasFilters
              ? "No documents match these filters."
              : canWrite
                ? "No documents in the library yet. Upload the first file above."
                : "No documents in the library yet."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => {
            const Icon = fileIcon(d.file);
            const proj = d.expand?.project || projectById[d.project];
            return (
              <li
                key={d.id}
                className="flex flex-col rounded-md border border-border bg-card p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-foreground">{d.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      Uploaded {formatDate(d.created)}
                      {d.expand?.created_by ? ` · ${d.expand.created_by.name || d.expand.created_by.email}` : ""}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${DOC_TYPE_STYLE[d.document_type] || DOC_TYPE_STYLE.other}`}>
                    {documentTypeLabel(d.document_type)}
                  </span>
                  {d.programme && d.programme !== "none" && (
                    <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {programmeOptionLabel(d.programme)}
                    </span>
                  )}
                  {proj && (
                    <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {proj.project_name}
                    </span>
                  )}
                </div>

                {d.notes && (
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{d.notes}</p>
                )}

                <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                  <a
                    href={fileUrl(d)}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
                  >
                    <Download className="h-4 w-4" /> Download
                  </a>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => remove(d)}
                      className="ml-auto rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      aria-label="Remove document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default DocumentsPage;

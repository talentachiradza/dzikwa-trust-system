import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { Loader2, Plus, Trash2, UserCog, MapPin } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { ROLES, roleLabel, isStaffFieldExempt, isRoleFieldExempt } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY_FORM = { name: "", email: "", password: "", passwordConfirm: "", role: "education_staff", department: "", phone: "" };

const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [locations, setLocations] = useState([]);
  const [locTarget, setLocTarget] = useState(null);
  const [locForm, setLocForm] = useState({ approved_locations: [], field_exempt: false });
  const [locSaving, setLocSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      pb.collection("users").getFullList({ sort: "name" }),
      pb.collection("approved_locations").getFullList({ sort: "name" }).catch(() => []),
    ])
      .then(([u, l]) => { setUsers(u); setLocations(l); })
      .catch(() => setError("Could not load users."))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    if (form.password.length < 10) {
      setFormError("Password must be at least 10 characters.");
      return;
    }
    if (form.password !== form.passwordConfirm) {
      setFormError("The passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      await pb.collection("users").create({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        passwordConfirm: form.passwordConfirm,
        role: form.role,
        department: form.department.trim(),
        phone: form.phone.trim(),
        emailVisibility: true,
        // "verified" is a system bool (email-verification status). Omit it
        // so PocketBase applies its default. Sending it from the regular
        // records API triggered a `validation_values_mismatch` error on the
        // `verified` field.
      });
      toast.success(`Account created for ${form.name}.`);
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      const data = err?.response?.data || {};
      if (data.email) setFormError("That email address is already in use or invalid.");
      else if (data.password) setFormError("Password must be at least 10 characters.");
      else if (data.passwordConfirm) setFormError("The passwords do not match.");
      else {
        const first = Object.entries(data)[0];
        setFormError(
          first
            ? `${first[0]}: ${first[1]?.message || "Invalid value."}`
            : "Could not create the account. Please check the details.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const openLocation = (u) => {
    setLocTarget(u);
    const assigned = Array.isArray(u.approved_locations) ? u.approved_locations : [];
    setLocForm({ approved_locations: assigned, field_exempt: u.field_exempt === true });
  };

  const toggleLoc = (id) => {
    setLocForm((f) => ({
      ...f,
      approved_locations: f.approved_locations.includes(id)
        ? f.approved_locations.filter((x) => x !== id)
        : [...f.approved_locations, id],
    }));
  };

  const saveLocation = async () => {
    setLocSaving(true);
    try {
      const rec = await pb.collection("users").update(locTarget.id, {
        approved_locations: locForm.approved_locations,
        field_exempt: locForm.field_exempt,
      });
      setUsers((prev) => prev.map((x) => (x.id === locTarget.id ? { ...x, ...rec } : x)));
      toast.success("Location access updated.");
      setLocTarget(null);
    } catch (e) {
      toast.error("Could not update location access.");
    } finally {
      setLocSaving(false);
    }
  };

  const handleRoleChange = async (id, role) => {
    try {
      await pb.collection("users").update(id, { role });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
      toast.success("Role updated.");
    } catch (err) {
      toast.error("Could not update the role.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await pb.collection("users").delete(id);
      setUsers((prev) => prev.filter((u) => u.id !== id));
      toast.success("Account removed.");
    } catch (err) {
      toast.error("Could not remove this account.");
    }
  };

  return (
    <div>
      <Helmet>
        <title>User Management — Dzikwa Trust Management System</title>
        <meta name="description" content="Create staff accounts and assign roles in the Dzikwa Trust Management System." />
      </Helmet>

      <PageHeader
        kicker="Administration"
        title="User Management"
        description="Create staff accounts and assign roles. Each role sees only the navigation and data relevant to it."
        actions={
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" /> New user
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create a staff account</DialogTitle>
                <DialogDescription>
                  The new user signs in with this email and password. Share the credentials with them
                  directly.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="u-name">Full name</Label>
                  <Input
                    id="u-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-email">Email address</Label>
                  <Input
                    id="u-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-password">Temporary password</Label>
                  <Input
                    id="u-password"
                    type="password"
                    required
                    minLength={10}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Minimum 10 characters.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-password-confirm">Confirm password</Label>
                  <Input
                    id="u-password-confirm"
                    type="password"
                    required
                    minLength={10}
                    value={form.passwordConfirm}
                    onChange={(e) => setForm((f) => ({ ...f, passwordConfirm: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Re-enter the temporary password.</p>
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ROLES).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-department">Department</Label>
                  <Input
                    id="u-department"
                    value={form.department}
                    onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                    placeholder="e.g. Education, Finance"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-phone">Contact phone</Label>
                  <Input
                    id="u-phone"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+263 …"
                  />
                </div>
                {formError && <p className="text-sm text-destructive">{formError}</p>}
                <DialogFooter>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create account
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {error && (
        <p className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-md border border-border bg-card">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <UserCog className="mb-3 h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
            <p className="text-sm text-muted-foreground">No user accounts found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 font-semibold" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {u.name || "—"}
                      {u.id === currentUser?.id && (
                        <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-secondary-foreground">
                          You
                        </span>
                      )}
                      {isStaffFieldExempt(u) && (
                        <span className="ml-2 rounded-full border border-amber-200 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700" title={isRoleFieldExempt(u.role) ? "Field exempt by role" : "Field exempt (admin-set)"}>
                          Field exempt
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                    <td className="px-4 py-3 text-muted-foreground">{u.department || "—"}</td>
                    <td className="px-4 py-3">
                      <Select
                        value={u.role}
                        onValueChange={(v) => handleRoleChange(u.id, v)}
                        disabled={u.id === currentUser?.id}
                      >
                        <SelectTrigger className="h-8 w-[190px] text-xs">
                          <SelectValue>{roleLabel(u.role)}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ROLES).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(u.created)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => openLocation(u)} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" aria-label={`Location access for ${u.name || u.email}`} title="Location access">
                          <MapPin className="h-4 w-4" />
                        </button>
                        {u.id !== currentUser?.id && (
                          <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Remove ${u.name}`}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove {u.name || u.email}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This account will no longer be able to sign in. This action cannot be
                                undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(u.id)}>
                                Remove account
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!locTarget} onOpenChange={(o) => !o && setLocTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Location access — {locTarget?.name || locTarget?.email}</DialogTitle>
            <DialogDescription>
              Choose which approved locations this staff member may clock in from, and whether they
              are field-exempt (not geofenced).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {isRoleFieldExempt(locTarget?.role) && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                This staff member is field-exempt by role (RefoSec Staff) — they can clock in from
                any location regardless of the assignments below.
              </p>
            )}
            <div className="space-y-2">
              <Label>Field exempt (not geofenced)</Label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={locForm.field_exempt}
                  onChange={(e) => setLocForm((f) => ({ ...f, field_exempt: e.target.checked }))}
                  className="h-4 w-4 rounded border-border"
                />
                Allow this staff member to clock in from any location (e.g. outreach visits)
              </label>
            </div>
            <div className="space-y-2">
              <Label>Approved clock-in locations</Label>
              {locations.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No approved locations defined yet. Add them on the Attendance → Approved Locations tab.
                </p>
              ) : (
                <div className="space-y-2">
                  {locations.map((loc) => (
                    <label key={loc.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={locForm.approved_locations.includes(loc.id)}
                        onChange={() => toggleLoc(loc.id)}
                        className="h-4 w-4 rounded border-border"
                      />
                      <span className="font-medium text-foreground">{loc.name}</span>
                      <span className="text-xs text-muted-foreground">
                        · {loc.radius_meters} m radius{loc.temporary ? " · temporary" : ""}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={saveLocation} disabled={locSaving}>
              {locSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save location access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UsersPage;

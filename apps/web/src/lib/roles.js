import {
  LayoutDashboard,
  Users,
  GraduationCap,
  HeartPulse,
  Sparkles,
  ShieldCheck,
  Wallet,
  BarChart3,
  FileText,
  UserCog,
  Handshake,
  FolderKanban,
  FolderArchive,
  IdCard,
  Package,
  Trophy,
  UtensilsCrossed,
  Landmark,
  HeartHandshake,
  Clock,
  CalendarDays,
} from "lucide-react";

export const ROLES = {
  admin: "Administrator",
  executive: "Executive Management",
  programme_manager: "Programme Manager",
  education_staff: "Education Staff",
  wellbeing_staff: "Wellbeing Staff",
  edu4talent_staff: "Edu4Talent Staff",
  refosec_staff: "RefoSec Staff",
  finance_staff: "Finance Staff",
  me_staff: "M&E Staff",
  board: "Board / Trustee",
};

export const roleLabel = (role) => ROLES[role] || role || "Staff";

export const PROGRAMMES = [
  {
    id: "education",
    name: "Education",
    tagline: "Primary, secondary, advanced level, ICT/digital literacy and Edu4Talent — academic tracking for every enrolled child.",
    icon: GraduationCap,
    staffRole: "education_staff",
  },
  {
    id: "wellbeing",
    name: "Wellbeing",
    tagline: "Healthcare, birth certificates & IDs, and Sisterhood Club — psychosocial support that keeps children thriving.",
    icon: HeartPulse,
    staffRole: "wellbeing_staff",
  },
  {
    id: "arts_sports",
    name: "Arts & Sports",
    tagline: "Performing arts, sports / ball games and field trips that build confidence and teamwork.",
    icon: Trophy,
    staffRole: "wellbeing_staff",
  },
  {
    id: "nutrition",
    name: "Nutrition — Dzikwa Kitchen",
    tagline: "School feeding, food parcels and nutrition support — the Dzikwa Kitchen.",
    icon: UtensilsCrossed,
    staffRole: "wellbeing_staff",
  },
  {
    id: "refosec",
    name: "RefoSec",
    tagline: "Family strengthening, reintegration and community safety nets.",
    icon: ShieldCheck,
    staffRole: "refosec_staff",
  },
];

// Edu4Talent is now a sub-section (tab) within Education, not a top-level
// programme. It is kept here so existing beneficiary enrollment data and the
// Edu4Talent module UI remain intact — accessed via the Education page.
export const EDU4TALENT = {
  id: "edu4talent",
  name: "Edu4Talent",
  tagline: "Mentorship, training and the talent-to-opportunity pipeline.",
  icon: Sparkles,
  staffRole: "edu4talent_staff",
};

// Whether a beneficiary is enrolled in a top-level programme. Education
// enrollment includes children tagged with the legacy `edu4talent` value,
// since Edu4Talent is now a sub-section of Education.
export const programmeEnrolled = (b, programmeId) => {
  const progs = b.programmes || [];
  if (programmeId === "education") return progs.includes("education") || progs.includes("edu4talent");
  return progs.includes(programmeId);
};

export const programmeById = (id) => PROGRAMMES.find((p) => p.id === id);

export const programmeLabel = (id) => programmeById(id)?.name || id;

const ALL_ROLES = Object.keys(ROLES);
const OVERSIGHT = ["admin", "executive", "programme_manager", "board"];

export const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ALL_ROLES },
  { to: "/beneficiaries", label: "Beneficiaries", icon: Users, roles: ALL_ROLES },
  {
    to: "/programmes/education",
    label: "Education",
    icon: GraduationCap,
    roles: [...OVERSIGHT, "education_staff", "edu4talent_staff", "me_staff"],
  },
  {
    to: "/programmes/wellbeing",
    label: "Wellbeing",
    icon: HeartPulse,
    roles: [...OVERSIGHT, "wellbeing_staff", "me_staff"],
  },
  {
    to: "/programmes/arts_sports",
    label: "Arts & Sports",
    icon: Trophy,
    roles: [...OVERSIGHT, "education_staff", "wellbeing_staff", "me_staff"],
  },
  {
    to: "/programmes/nutrition",
    label: "Nutrition — Dzikwa Kitchen",
    icon: UtensilsCrossed,
    roles: [...OVERSIGHT, "wellbeing_staff", "me_staff"],
  },
  {
    to: "/programmes/refosec",
    label: "RefoSec",
    icon: ShieldCheck,
    roles: [...OVERSIGHT, "refosec_staff", "me_staff"],
  },
  {
    to: "/special-grants",
    label: "Special Grants",
    icon: Landmark,
    roles: [...OVERSIGHT, "finance_staff", "me_staff"],
  },
  {
    to: "/visitors-volunteers",
    label: "Visitors, Donations & Volunteers",
    icon: HeartHandshake,
    roles: ALL_ROLES,
  },
  {
    to: "/sponsorship",
    label: "Sponsorship",
    icon: Handshake,
    roles: [...OVERSIGHT, "edu4talent_staff", "finance_staff", "me_staff"],
  },
  {
    to: "/donors",
    label: "Donors & Donations",
    icon: Wallet,
    roles: ["admin", "executive", "programme_manager", "finance_staff", "me_staff", "board"],
  },
  {
    to: "/projects",
    label: "Projects",
    icon: FolderKanban,
    roles: [...OVERSIGHT, "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "me_staff"],
  },
  { to: "/finance", label: "Finance", icon: Wallet, roles: ["admin", "executive", "finance_staff"] },
  { to: "/monitoring-evaluation", label: "M&E", icon: BarChart3, roles: ALL_ROLES },
  {
    to: "/reports",
    label: "Reports",
    icon: FileText,
    roles: [...OVERSIGHT, "me_staff", "finance_staff"],
  },
  {
    to: "/documents",
    label: "Document Library",
    icon: FolderArchive,
    roles: ALL_ROLES,
  },
  {
    to: "/staff",
    label: "Staff",
    icon: IdCard,
    roles: ALL_ROLES,
  },
  {
    to: "/attendance",
    label: "Time & Attendance",
    icon: Clock,
    roles: ALL_ROLES,
  },
  {
    to: "/leave",
    label: "Leave Management",
    icon: CalendarDays,
    roles: ALL_ROLES,
  },
  {
    to: "/assets",
    label: "Assets",
    icon: Package,
    roles: [...OVERSIGHT, "finance_staff", "me_staff"],
  },
  { to: "/users", label: "User Management", icon: UserCog, roles: ["admin"] },
];

export const canWriteBeneficiaries = (role) => Boolean(role) && role !== "board";
export const canDeleteBeneficiaries = (role) => role === "admin" || role === "programme_manager";

// Education module — education staff + oversight roles may record data.
export const canWriteEducation = (role) =>
  ["admin", "executive", "programme_manager", "education_staff"].includes(role);

// Wellbeing module — wellbeing staff + oversight roles may record data.
export const canWriteWellbeing = (role) =>
  ["admin", "executive", "programme_manager", "wellbeing_staff"].includes(role);

// Edu4Talent module — edu4talent staff + oversight roles may record data.
export const canWriteEdu4Talent = (role) =>
  ["admin", "executive", "programme_manager", "edu4talent_staff"].includes(role);

// RefoSec module — refosec staff + oversight roles may record data.
export const canWriteRefoSec = (role) =>
  ["admin", "executive", "programme_manager", "refosec_staff"].includes(role);

// Healthcare records are sensitive/restricted — only wellbeing staff, admin
// and executive management may view details.
export const canViewHealthcare = (role) =>
  ["wellbeing_staff", "admin", "executive"].includes(role);

// Sponsorship module — edu4talent staff + oversight roles may record data.
export const canWriteSponsorship = (role) =>
  ["admin", "executive", "programme_manager", "edu4talent_staff"].includes(role);

// Donor & Donation module — finance staff + oversight roles may record data.
export const canWriteDonors = (role) =>
  ["admin", "executive", "finance_staff", "programme_manager"].includes(role);

// Project Management module — oversight roles may create/edit projects.
export const canWriteProjects = (role) =>
  ["admin", "executive", "programme_manager"].includes(role);

// Document Library — any non-board staff member may upload / update documents.
export const canWriteDocuments = (role) => Boolean(role) && role !== "board";
export const canDeleteDocuments = (role) =>
  ["admin", "executive", "programme_manager"].includes(role);

// Donor Report tab — board sees the Executive Dashboard only, not the
// financial donor-report view.
export const canViewDonorReport = (role) =>
  ["admin", "executive", "programme_manager", "me_staff", "finance_staff"].includes(
    role,
  );

// Staff Management — oversight roles record leave / attendance entries.
export const canWriteStaff = (role) =>
  ["admin", "executive", "programme_manager"].includes(role);
export const canDeleteStaff = (role) =>
  ["admin", "executive"].includes(role);

// Asset Management — oversight roles record / update assets.
export const canWriteAssets = (role) =>
  ["admin", "executive", "programme_manager"].includes(role);
export const canDeleteAssets = (role) =>
  ["admin", "executive"].includes(role);

// Finance module — only Finance Staff, Admin and Executive Management may view
// or edit financial figures (budgets, expenditures). Programme staff cannot
// see money, even for their own programme's projects. Enforced server-side
// via the collection access rules.
export const canViewFinance = (role) =>
  ["finance_staff", "admin", "executive"].includes(role);
export const canWriteFinance = (role) =>
  ["finance_staff", "admin", "executive"].includes(role);

// M&E module — all signed-in staff can view indicators (programme staff
// read-only for their own programme); only M&E Staff, Admin and Executive
// Management may create or edit indicators and results chains.
export const canManageIndicators = (role) =>
  ["me_staff", "admin", "executive"].includes(role);

export const BUDGET_CATEGORIES = {
  staff: "Staff",
  materials: "Materials",
  transport: "Transport",
  other: "Other",
};

export const budgetCategoryLabel = (id) => BUDGET_CATEGORIES[id] || id || "Other";

export const INDICATOR_DATA_SOURCES = {
  attendance_present_count: "Attendance — present marks (auto)",
  attendance_rate: "Attendance — present rate % (auto)",
  trees_planted: "RefoSec — trees planted (auto)",
  trees_surviving: "RefoSec — trees surviving (auto)",
  nutrition_reached: "Wellbeing — nutrition reached (auto)",
  placements_count: "Edu4Talent — placements (auto)",
  mentoring_sessions_count: "Edu4Talent — mentoring sessions (auto)",
  training_completed_count: "Edu4Talent — training completed (auto)",
  healthcare_activities_count: "Wellbeing — healthcare activities (auto)",
  academic_improved_count: "Education — improved performance (auto)",
  manual: "Manual entry",
};

export const indicatorDataSourceLabel = (id) =>
  INDICATOR_DATA_SOURCES[id] || id;

export const DEPARTMENTS = {
  education: "Education",
  wellbeing: "Wellbeing",
  edu4talent: "Edu4Talent",
  refosec: "RefoSec",
  finance: "Finance",
  monitoring_evaluation: "Monitoring & Evaluation",
  administration: "Administration",
  executive: "Executive Office",
};

export const departmentLabel = (id) => DEPARTMENTS[id] || id || "—";

export const ASSET_CATEGORIES = {
  equipment: "Equipment",
  furniture: "Furniture",
  vehicle: "Vehicle",
  it_device: "IT Device",
  building: "Building",
  other: "Other",
};

export const assetCategoryLabel = (id) => ASSET_CATEGORIES[id] || id || "Other";

export const ASSET_CONDITIONS = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  damaged: "Damaged",
};

export const assetConditionLabel = (id) => ASSET_CONDITIONS[id] || id || "—";

export const ASSET_CONDITION_STYLES = {
  new: "bg-primary/10 text-primary border-primary/25",
  good: "bg-primary/10 text-primary border-primary/25",
  fair: "bg-accent/10 text-accent border-accent/25",
  poor: "bg-amber-100 text-amber-700 border-amber-200",
  damaged: "bg-destructive/10 text-destructive border-destructive/25",
};

export const STAFF_ATTENDANCE_STATUSES = {
  present: "Present",
  absent: "Absent",
  leave: "On leave",
  remote: "Remote",
  sick: "Sick",
};

export const staffAttendanceLabel = (id) =>
  STAFF_ATTENDANCE_STATUSES[id] || id || "—";

export const STAFF_ATTENDANCE_STYLES = {
  present: "bg-primary/10 text-primary border-primary/25",
  remote: "bg-accent/10 text-accent border-accent/25",
  leave: "bg-amber-100 text-amber-700 border-amber-200",
  sick: "bg-amber-100 text-amber-700 border-amber-200",
  absent: "bg-destructive/10 text-destructive border-destructive/25",
};

export const DOCUMENT_TYPES = {
  report: "Report",
  receipt: "Receipt",
  photo: "Photo",
  certificate: "Certificate",
  agreement: "Agreement",
  other: "Other",
};

export const documentTypeLabel = (id) => DOCUMENT_TYPES[id] || id || "Other";

export const PROGRAMME_OPTIONS = [
  { id: "education", label: "Education" },
  { id: "wellbeing", label: "Wellbeing" },
  { id: "arts_sports", label: "Arts & Sports" },
  { id: "nutrition", label: "Nutrition — Dzikwa Kitchen" },
  { id: "edu4talent", label: "Edu4Talent (legacy)" },
  { id: "refosec", label: "RefoSec" },
  { id: "unrestricted", label: "Unrestricted" },
];

export const programmeOptionLabel = (id) =>
  PROGRAMME_OPTIONS.find((p) => p.id === id)?.label || id;

export const EDUCATION_LEVELS = {
  primary: "Primary",
  secondary: "Secondary",
  higher: "Higher / Tertiary",
};

export const educationLevelLabel = (id) => EDUCATION_LEVELS[id] || "Not set";

export const SPONSORSHIP_STATUSES = {
  none: "None",
  partial: "Partial",
  full: "Full",
  seeking: "Seeking",
};

export const sponsorshipLabel = (id) => SPONSORSHIP_STATUSES[id] || "None";

// Arts & Sports module — wellbeing + education staff + oversight may record.
export const canWriteArtsSports = (role) =>
  ["admin", "executive", "programme_manager", "wellbeing_staff", "education_staff"].includes(role);

// Nutrition module — wellbeing staff + oversight may record.
export const canWriteNutrition = (role) =>
  ["admin", "executive", "programme_manager", "wellbeing_staff"].includes(role);

// Birth Certificates & IDs — wellbeing staff + oversight may record.
export const canWriteBirthCerts = (role) =>
  ["admin", "executive", "programme_manager", "wellbeing_staff"].includes(role);

// Special Grants — oversight + finance staff may record; board is view-only.
export const canViewGrants = (role) =>
  ["admin", "executive", "programme_manager", "finance_staff", "me_staff", "board"].includes(role);
export const canWriteGrants = (role) =>
  ["admin", "executive", "programme_manager", "finance_staff"].includes(role);

// Visitors & Volunteers — any non-board staff may record.
export const canWriteVisitorsVolunteers = (role) => Boolean(role) && role !== "board";

export const BIRTH_CERT_STATUSES = {
  not_started: "Not started",
  applied: "Applied",
  collected: "Collected",
};
export const birthCertStatusLabel = (id) => BIRTH_CERT_STATUSES[id] || "Not started";

export const GRANT_STATUSES = {
  active: "Active",
  completed: "Completed",
  report_due: "Report due",
  overdue: "Overdue",
};
export const grantStatusLabel = (id) => GRANT_STATUSES[id] || id || "—";

export const GRANT_STATUS_STYLES = {
  active: "bg-primary/10 text-primary border-primary/25",
  completed: "bg-muted text-muted-foreground border-border",
  report_due: "bg-amber-100 text-amber-700 border-amber-200",
  overdue: "bg-destructive/10 text-destructive border-destructive/25",
};

export const REPORTING_FREQUENCIES = {
  quarterly: "Quarterly",
  semi_annual: "Semi-annual",
  annual: "Annual",
  other: "Other",
};
export const reportingFrequencyLabel = (id) => REPORTING_FREQUENCIES[id] || id || "—";

// ---- Time & Attendance + Leave Management -------------------------------
// Every logged-in staff account can clock in/out and submit leave — this is
// gated only by being a valid authenticated user, not by programme role.
export const canUseTimeClock = (role) => Boolean(role);

// Only Admin and Executive Management can view all-staff attendance/leave,
// approve leave, or change the standard start time / leave allocation.
export const canManageAttendance = (role) =>
  ["admin", "executive"].includes(role);
export const canApproveLeave = (role) => ["admin", "executive"].includes(role);
export const canManageTimeSettings = (role) => role === "admin";

export const LEAVE_TYPES = {
  annual: "Annual",
  sick: "Sick",
  compassionate: "Compassionate",
  other: "Other",
};
export const leaveTypeLabel = (id) => LEAVE_TYPES[id] || id || "—";

export const LEAVE_STATUSES = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};
export const leaveStatusLabel = (id) => LEAVE_STATUSES[id] || id || "—";

export const LEAVE_STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  approved: "bg-primary/10 text-primary border-primary/25",
  rejected: "bg-destructive/10 text-destructive border-destructive/25",
};

export const ATTENDANCE_STATUS_STYLES = {
  present: "bg-primary/10 text-primary border-primary/25",
  late: "bg-amber-100 text-amber-700 border-amber-200",
  on_leave: "bg-accent/10 text-accent border-accent/25",
  absent: "bg-destructive/10 text-destructive border-destructive/25",
};

export const attendanceStatusLabel = (id) =>
  ({ present: "Present", late: "Late", on_leave: "On leave", absent: "Absent" })[id] || id || "—";

// ---- Location verification (geofence) ----------------------------------
export const LOCATION_STATUS_STYLES = {
  verified: "bg-primary/10 text-primary border-primary/25",
  field_exempt: "bg-amber-100 text-amber-700 border-amber-200",
};

export const locationStatusLabel = (id) =>
  ({ verified: "Verified", field_exempt: "Field exempt" })[id] || "Not verified";

export const locationStatusCaption = (id) =>
  id === "field_exempt"
    ? "Location not verified — field exempt"
    : id === "verified"
      ? "Within approved location"
      : "—";

// RefoSec staff are field-exempt by default (changing outdoor sites).
export const isRoleFieldExempt = (role) => role === "refosec_staff";

// A staff member is field-exempt if their role is exempt OR their per-user
// flag is set.
export const isStaffFieldExempt = (user) =>
  isRoleFieldExempt(user?.role) || user?.field_exempt === true;

export const GRANT_PROGRAMME_OPTIONS = [
  { id: "education", label: "Education" },
  { id: "wellbeing", label: "Wellbeing" },
  { id: "arts_sports", label: "Arts & Sports" },
  { id: "nutrition", label: "Nutrition — Dzikwa Kitchen" },
  { id: "refosec", label: "RefoSec" },
];

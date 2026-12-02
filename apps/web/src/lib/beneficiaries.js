export const ageFromDob = (dob) => {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
};

export const ageGroup = (dob) => {
  const age = ageFromDob(dob);
  if (age === null) return "unknown";
  if (age < 12) return "under-12";
  if (age <= 17) return "12-17";
  return "18+";
};

export const initials = (name) =>
  (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

export const STATUS_STYLES = {
  active: "bg-primary/10 text-primary border-primary/25",
  inactive: "bg-muted text-muted-foreground border-border",
  graduated: "bg-accent/10 text-accent border-accent/25",
};

export const statusLabel = (status) =>
  status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";

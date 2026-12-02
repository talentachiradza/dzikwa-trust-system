import React from "react";

// Brand chart colours — teal family, consistent with the rest of the app.
export const CHART_TEAL = "#06636B";
export const CHART_TEAL_LIGHT = "#0A8A90";
export const CHART_AMBER = "#b45309";
export const CHART_SLATE = "#94a3b8";

// Shared axis tick style — Poppins (loaded globally) + muted foreground.
export const CHART_TICK = {
  fontSize: 12,
  fill: "hsl(187 10% 42%)",
  fontFamily: "Poppins, ui-sans-serif, system-ui, sans-serif",
};

export const CHART_GRID = "hsl(187 14% 85%)";
export const CHART_CURSOR = "hsl(183 28% 92%)";

// Clean "no data yet" state for a chart that would otherwise be empty/broken.
export const NoChartData = ({ label = "No data yet — records will appear here once they are logged." }) => (
  <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-border bg-muted/20 px-6 text-center text-sm text-muted-foreground">
    {label}
  </div>
);

// Scrollable chart frame: on very small screens the chart keeps a legible
// min-width and scrolls horizontally inside its own container instead of
// shrinking to an illegible size.
export const ChartFrame = ({ children, minWidth = 480, height = 260, className = "" }) => (
  <div className={`overflow-x-auto ${className}`}>
    <div style={{ height, minWidth }}>
      {children}
    </div>
  </div>
);

const ChartCard = ({ kicker, title, subtitle, children, className = "" }) => (
  <section className={`rounded-md border border-border bg-card p-6 ${className}`}>
    <div className="mb-4 border-b border-border pb-3">
      {kicker && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">{kicker}</p>
      )}
      <h3 className="mt-1 text-lg font-extrabold tracking-tight">{title}</h3>
      {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
    </div>
    {children}
  </section>
);

export default ChartCard;

// ---- month helpers (rolling N months, label "Mon YY") ----
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Returns an array of {key, label, year, month} for the last `count` months
// ending at the current month (inclusive), oldest first.
export const lastMonths = (count, ref = new Date()) => {
  const out = [];
  const d = new Date(ref.getFullYear(), ref.getMonth(), 1);
  for (let i = count - 1; i >= 0; i -= 1) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({
      key: `${m.getFullYear()}-${String(m.getMonth()).padStart(2, "0")}`,
      label: `${MONTH_NAMES[m.getMonth()]} ${String(m.getFullYear()).slice(2)}`,
      year: m.getFullYear(),
      month: m.getMonth(),
    });
  }
  return out;
};

export const monthKeyOf = (dateStr) => {
  if (!dateStr) return null;
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return null;
  return `${dt.getFullYear()}-${String(dt.getMonth()).padStart(2, "0")}`;
};

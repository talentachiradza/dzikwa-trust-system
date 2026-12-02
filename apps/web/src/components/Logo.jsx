import React from "react";
import { cn } from "@/lib/utils";

// Dzikwa Trust logo. Used in the sidebar, mobile bar and login.
const LOGO_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTmX2xPlEE7SqOHiW2i_XVPcxcnMrndpulRfg&s";

const Logo = ({ dark = false, compact = false, className }) => (
  <div className={cn("flex items-center gap-3", className)}>
    <img
      src={LOGO_URL}
      alt="Dzikwa Trust logo"
      className="h-11 w-11 shrink-0 rounded-md object-cover"
    />
    {!compact && (
      <div className="leading-tight">
        <p className={cn("text-[15px] font-extrabold tracking-tight", dark ? "text-white" : "text-foreground")}>
          Dzikwa Trust
        </p>
        <p className={cn("text-[10px] font-medium uppercase tracking-[0.22em]", dark ? "text-white/60" : "text-muted-foreground")}>
          Management System
        </p>
      </div>
    )}
  </div>
);

export default Logo;

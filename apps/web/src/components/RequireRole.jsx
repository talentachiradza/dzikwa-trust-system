import React from "react";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { roleLabel } from "@/lib/roles";

const RequireRole = ({ roles, children }) => {
  const { user } = useAuth();
  const role = user?.role;

  if (!role || !roles.includes(role)) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-md border border-dashed border-border bg-card p-10 text-center">
        <ShieldAlert className="mb-4 h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-bold text-foreground">Restricted area</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Your role ({roleLabel(role)}) does not have access to this section. Contact an
          administrator if you believe this is a mistake.
        </p>
      </div>
    );
  }

  return children;
};

export default RequireRole;

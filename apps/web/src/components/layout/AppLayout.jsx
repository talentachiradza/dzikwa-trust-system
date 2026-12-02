import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, Menu } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { NAV_ITEMS, roleLabel } from "@/lib/roles";
import Logo from "@/components/Logo";
import GlobalSearch from "@/components/GlobalSearch";
import NotificationCenter from "@/components/NotificationCenter";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

const NavItems = ({ onNavigate }) => {
  const { user } = useAuth();
  const role = user?.role || "board";

  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "border-white bg-sidebar-accent text-white"
                : "border-transparent text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-white",
            )
          }
        >
          <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
};

const UserBlock = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex items-center gap-3 border-t border-sidebar-border pt-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
        {(user?.name || user?.email || "?")
          .split(" ")
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join("")}
      </div>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-semibold text-white">{user?.name || user?.email}</p>
        <p className="truncate text-[11px] uppercase tracking-[0.14em] text-sidebar-foreground/60">
          {roleLabel(user?.role)}
        </p>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        title="Sign out"
        className="rounded-md p-2 text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-white"
      >
        <LogOut className="h-4 w-4" strokeWidth={1.8} />
      </button>
    </div>
  );
};

const AppLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] bg-background">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar px-4 py-6 md:flex">
        <div className="mb-8 px-2">
          <Logo dark />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavItems />
        </div>
        <UserBlock />
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-background px-4 py-3 md:hidden">
        <Logo compact />
        <div className="flex flex-1 items-center justify-end gap-2">
          <GlobalSearch className="w-full max-w-[200px]" onNavigate={() => setMobileOpen(false)} />
          <NotificationCenter />
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Open navigation">
                <Menu className="h-5 w-5" strokeWidth={1.8} />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col bg-sidebar p-5 text-sidebar-foreground">
              <div className="mb-8">
                <Logo dark />
              </div>
              <div className="flex-1 overflow-y-auto">
                <NavItems onNavigate={() => setMobileOpen(false)} />
              </div>
              <UserBlock />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Desktop top bar with global search */}
      <header className="no-print sticky top-0 z-20 hidden items-center justify-between border-b border-border bg-background/95 px-6 py-2.5 backdrop-blur md:flex md:pl-64">
        <GlobalSearch className="w-full max-w-md" />
        <div className="ml-4 flex items-center gap-3">
          <p className="hidden text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground lg:block">
            Dzikwa Trust Management System
          </p>
          <NotificationCenter />
        </div>
      </header>

      <main className="md:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-10 md:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AppLayout;

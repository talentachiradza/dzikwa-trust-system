import React, { useState } from "react";
import { Helmet } from "react-helmet";
import { useNavigate, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import Logo from "@/components/Logo";
import { PROGRAMMES } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const LoginPage = () => {
  const { login, isAuthed } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthed) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err?.status === 400
          ? "Invalid email or password. Please try again."
          : "Could not sign you in. Please check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-[100dvh] bg-background md:grid-cols-2">
      <Helmet>
        <title>Sign in — Dzikwa Trust Management System</title>
        <meta
          name="description"
          content="Secure sign-in for the Dzikwa Trust Management System, supporting vulnerable children in Dzivarasekwa, Zimbabwe."
        />
      </Helmet>

      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between bg-primary p-10 text-primary-foreground md:flex">
        <Logo dark />
        <div>
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-white/60">
            Dzivarasekwa · Harare · Zimbabwe
          </p>
          <h1 className="max-w-md text-4xl font-black leading-[1.05] tracking-tight lg:text-5xl">
            Every child counted. Every story followed.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-white/75">
            The Dzikwa Trust Management System is the single source of truth for the children we
            support — one Beneficiary ID linking education, wellbeing, talent and family-strengthening
            programmes.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-white/20 bg-white/20">
          {PROGRAMMES.map((p) => (
            <div key={p.id} className="bg-primary px-4 py-3">
              <p.icon className="mb-2 h-4 w-4 text-white/80" strokeWidth={1.8} />
              <p className="text-sm font-bold">{p.name}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 md:hidden">
            <Logo />
          </div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
            Staff sign in
          </p>
          <h2 className="text-2xl font-black tracking-tight text-foreground">Welcome back</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in with the account created by your administrator.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@dzikwatrust.org"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
              />
            </div>

            {error && (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign in
            </Button>
          </form>

          <p className="mt-8 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            Access is restricted to authorised Dzikwa Trust staff and trustees. Accounts are created
            and managed by the system administrator.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

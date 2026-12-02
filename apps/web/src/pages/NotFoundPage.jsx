import React from "react";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";

const NotFoundPage = () => (
  <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
    <Helmet>
      <title>Page not found — Dzikwa Trust Management System</title>
      <meta name="description" content="The requested page could not be found." />
    </Helmet>
    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">Error 404</p>
    <h1 className="mt-2 text-4xl font-black tracking-tight text-foreground">Page not found</h1>
    <p className="mt-2 max-w-sm text-sm text-muted-foreground">
      The page you are looking for does not exist or you may not have access to it.
    </p>
    <Link to="/" className="mt-6 text-sm font-bold text-primary hover:underline">
      Return to the dashboard
    </Link>
  </div>
);

export default NotFoundPage;

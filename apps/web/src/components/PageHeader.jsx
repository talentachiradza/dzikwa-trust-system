import React from "react";

// Editorial page header with a caption rail carrying section metadata.
const PageHeader = ({ kicker, title, description, actions }) => (
  <div className="mb-8 border-b border-border pb-6">
    {kicker && (
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-accent">
        {kicker}
      </p>
    )}
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  </div>
);

export default PageHeader;

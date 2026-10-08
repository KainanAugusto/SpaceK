import type { ReactNode } from "react";

export function PageIntro({ title, description, icon }: { title: string; description: string; icon: ReactNode }) {
  return (
    <header className="intro-shell flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
      <div aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">{icon}</div>
      <div className="min-w-0">
        <h1 className="display-gradient font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </header>
  );
}

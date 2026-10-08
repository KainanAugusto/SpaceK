"use client";

import { Menu, Orbit, X } from "lucide-react";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { ThemeToggle } from "./ThemeToggle";

const ROUTES = [
  { href: "/", key: "home" },
  { href: "/launches", key: "launches" },
  { href: "/companies", key: "companies" },
  { href: "/analytics", key: "analytics" },
  { href: "/map", key: "map" },
] as const;

export function SiteHeader() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm" onKeyDown={(event) => { if (event.key === "Escape") setMenuOpen(false); }}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
        <Link className="flex shrink-0 items-center gap-2 font-display text-lg font-semibold tracking-tight" href="/">
          <span className="flex size-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary"><Orbit aria-hidden className="size-5" /></span>SpaceK
        </Link>
        <nav aria-label={t("primary")} className={cn("order-last min-w-0 w-full md:order-none md:block md:w-auto md:flex-1", !menuOpen && "hidden")} id={menuId}>
          <ul className="grid grid-cols-3 items-center gap-1 text-sm md:flex">
            {ROUTES.map((route) => {
              const active = route.href === "/" ? pathname === "/" : pathname === route.href || pathname.startsWith(`${route.href}/`);
              return (
                <li key={route.href}>
                  <Link aria-current={active ? "page" : undefined} className={cn("flex min-h-11 items-center whitespace-nowrap rounded-md px-2.5 transition-colors", active ? "bg-secondary font-medium text-primary" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground")} href={route.href} onClick={() => setMenuOpen(false)}>{t(route.key)}</Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <LocaleSwitcher /><ThemeToggle />
          <button aria-controls={menuId} aria-expanded={menuOpen} aria-label={t(menuOpen ? "closeMenu" : "openMenu")} className="flex size-10 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground md:hidden" onClick={() => setMenuOpen((open) => !open)} type="button">
            {menuOpen ? <X aria-hidden className="size-4" /> : <Menu aria-hidden className="size-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}

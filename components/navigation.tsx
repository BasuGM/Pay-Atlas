"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined } from "lucide-react";

const routes = [
  ["/", "Overview"], ["/explore/", "Explorer"], ["/compare/", "Compare"], ["/data/", "Data & methodology"],
] as const;

export function Navigation() {
  const pathname = usePathname();
  const active = pathname === "/" ? "/" : `/${pathname.split("/").filter(Boolean).join("/")}/`;
  return <header className="site-header">
    <div className="site-frame header-inner">
      <Link className="wordmark" href="/" aria-label="PayAtlas home"><span className="wordmark-icon"><ChartNoAxesCombined size={22} /></span>PayAtlas</Link>
      <nav aria-label="Main navigation">
        {routes.map(([href, label]) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{label}</Link>)}
      </nav>
    </div>
  </header>;
}

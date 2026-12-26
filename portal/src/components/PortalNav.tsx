"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, LayoutGrid, ShieldCheck } from "lucide-react";

interface PortalNavProps {
  pendingCount?: number;
  isAdmin?: boolean;
}

export function PortalNav({ pendingCount = 0, isAdmin = false }: PortalNavProps) {
  const pathname = usePathname();

  const items = [
    { href: "/", label: "Radar Catalog", icon: LayoutGrid },
    { href: "/overview", label: "Vision & Architecture", icon: Compass },
    {
      href: "/access",
      label: isAdmin ? "Access Approvals" : "Request Access",
      icon: ShieldCheck,
      badge: isAdmin && pendingCount > 0 ? pendingCount : undefined,
    },
  ];

  return (
    <nav aria-label="Primary portal navigation" className="flex items-center gap-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)] ${
              active
                ? "bg-[var(--radar-blue-tint)] text-[var(--radar-blue-text)]"
                : "text-[var(--radar-text-muted)] hover:bg-[var(--radar-surface-hover)] hover:text-[var(--radar-text)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{item.label}</span>
            {item.badge ? (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--radar-blue)] px-1 text-[10px] font-semibold text-white">
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

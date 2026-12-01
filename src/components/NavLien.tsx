"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLien({ href, children, exact = false }: { href: string; children: React.ReactNode; exact?: boolean }) {
  const chemin = usePathname();
  const actif = exact ? chemin === href : chemin === href || chemin.startsWith(href + "/");
  return (
    <Link href={href} aria-current={actif ? "page" : undefined}>
      {children}
    </Link>
  );
}

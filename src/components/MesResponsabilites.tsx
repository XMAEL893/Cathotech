import Link from "next/link";
import type { Utilisateur } from "@/lib/auth";
import { mesResponsabilites } from "@/lib/droits";
import { lierLocationsAuCompte } from "@/lib/loyers";
import { ESPACES, libelleEspace } from "@/lib/espaces";

/** Raccourcis vers ce que la personne anime : sa CEB, ses groupes de catéchèse, ses mouvements. */
export async function MesResponsabilites({ u }: { u: Utilisateur | null }) {
  const r = await mesResponsabilites(u);
  const liens = [
    ...(u?.accesLimite ? ESPACES.filter((e) => u.espaces.includes(e)).map((e) => ({ href: e, libelle: libelleEspace(e), type: "Mon service" })) : []),
    ...r.cebs.map((c) => ({ href: `/ceb/${c.id}`, libelle: c.nom, type: "CEB" })),
    ...r.groupes.map((g) => ({ href: `/catechese/groupe/${g.id}`, libelle: g.nom, type: `Catéchèse ${g.anneePastorale}` })),
    ...r.mouvements.map((m) => ({ href: `/mouvements/${m.id}`, libelle: m.nom, type: "Mouvement" })),
    ...(u && (await lierLocationsAuCompte(u)) > 0 ? [{ href: "/loyer", libelle: "Mon loyer", type: "Magasin loué" }] : []),
  ];
  if (!liens.length) return null;
  return (
    <section className="carte">
      <h2>Mes écrans</h2>
      {liens.map((l) => (
        <Link key={l.href} href={l.href} className="ligne" style={{ textDecoration: "none", color: "inherit" }}>
          <span style={{ fontWeight: 600 }}>{l.libelle}</span>
          <span className="muted petit">{l.type} →</span>
        </Link>
      ))}
    </section>
  );
}

import Link from "next/link";
import type { Utilisateur } from "@/lib/auth";
import { mesResponsabilites } from "@/lib/droits";

/** Raccourcis vers ce que la personne anime : sa CEB, ses groupes de catéchèse, ses mouvements. */
export async function MesResponsabilites({ u }: { u: Utilisateur | null }) {
  const r = await mesResponsabilites(u);
  const liens = [
    ...r.cebs.map((c) => ({ href: `/ceb/${c.id}`, libelle: c.nom, type: "CEB" })),
    ...r.groupes.map((g) => ({ href: `/catechese/groupe/${g.id}`, libelle: g.nom, type: `Catéchèse ${g.anneePastorale}` })),
    ...r.mouvements.map((m) => ({ href: `/mouvements/${m.id}`, libelle: m.nom, type: "Mouvement" })),
  ];
  if (!liens.length) return null;
  return (
    <section className="carte">
      <h2>Mes responsabilités</h2>
      {liens.map((l) => (
        <Link key={l.href} href={l.href} className="ligne" style={{ textDecoration: "none", color: "inherit" }}>
          <span style={{ fontWeight: 600 }}>{l.libelle}</span>
          <span className="muted petit">{l.type} →</span>
        </Link>
      ))}
    </section>
  );
}

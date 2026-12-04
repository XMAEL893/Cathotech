import Link from "next/link";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { anneePastorale } from "@/lib/catechese";
import { BoutonImprimer } from "@/components/BoutonImprimer";

export const metadata = { title: "Annuaire des responsables" };

const SECTIONS: { role: Role; titre: string }[] = [
  { role: "PRETRE", titre: "Prêtres" },
  { role: "SECRETARIAT", titre: "Secrétariat" },
  { role: "ADMIN", titre: "Administrateurs du logiciel" },
  { role: "CATECHISTE", titre: "Catéchistes" },
  { role: "RESPONSABLE_CEB", titre: "Responsables de CEB" },
  { role: "RESPONSABLE_MOUVEMENT", titre: "Responsables de mouvements et chorales" },
];

export default async function Annuaire() {
  const annee = anneePastorale();
  const personnes = await db.utilisateur.findMany({
    where: { NOT: { roles: { equals: ["PAROISSIEN"] } } },
    include: {
      cebsGerees: { select: { nom: true } },
      mouvementsGeres: { select: { nom: true } },
      groupesCatechese: { where: { anneePastorale: annee }, select: { nom: true } },
    },
    orderBy: [{ nom: "asc" }, { prenoms: "asc" }],
  });
  const detail = (p: (typeof personnes)[number], r: Role) =>
    r === "RESPONSABLE_CEB" ? p.cebsGerees.map((c) => c.nom).join(", ")
    : r === "RESPONSABLE_MOUVEMENT" ? p.mouvementsGeres.map((m) => m.nom).join(", ")
    : r === "CATECHISTE" ? p.groupesCatechese.map((g) => g.nom).join(", ")
    : "";

  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <p className="muted">Toutes les personnes qui ont un rôle dans la paroisse. Les rôles se donnent dans Paramètres → Comptes et rôles.</p>
        <BoutonImprimer libelle="Imprimer l'annuaire" />
      </div>
      <h1>Annuaire des responsables</h1>
      <div className="grille">
        {SECTIONS.map(({ role, titre }) => {
          const liste = personnes.filter((p) => p.roles.includes(role));
          return (
            <section className="carte" key={role}>
              <h2>{titre} ({liste.length})</h2>
              {liste.length === 0 && <p className="muted">Personne pour l&apos;instant.</p>}
              {liste.map((p) => (
                <div className="ligne" key={p.id}>
                  <div className="pile">
                    <span style={{ fontWeight: 600 }}>{p.prenoms} {p.nom}</span>
                    {detail(p, role) && <span className="muted petit">{detail(p, role)}</span>}
                  </div>
                  <a href={`tel:${p.telephone}`} className="petit" style={{ whiteSpace: "nowrap" }}>{p.telephone}</a>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <p className="muted petit sans-impression">
        Voir aussi : <Link href="/admin/catechese/liste">tous les catéchumènes</Link> · <Link href="/admin/catechese/catechistes">les catéchistes et leurs groupes</Link> · <Link href="/admin/paroissiens">familles et paroissiens</Link> · <Link href="/admin/mouvements">membres des mouvements</Link>
      </p>
    </>
  );
}

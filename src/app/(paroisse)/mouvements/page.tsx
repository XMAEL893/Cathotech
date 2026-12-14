import Link from "next/link";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { demanderAdhesion } from "@/app/actions/mouvements";
import { dateCourte, fcfa, heure, jourUtc } from "@/lib/format";
import { libelleRencontre, trierRencontres } from "@/lib/rencontres";

export const metadata = { title: "Mouvements et chorales" };
export const dynamic = "force-dynamic";

export default async function Mouvements({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);
  // Un responsable de mouvement ne voit que ses propres mouvements (ceux qu'il dirige ou dont il est membre).
  const estResponsableQuelquePart = !!u && !gestion && (await db.mouvement.count({ where: { actif: true, responsables: { some: { id: u.id } } } })) > 0;
  const mouvements = await db.mouvement.findMany({
    where: estResponsableQuelquePart
      ? { actif: true, OR: [{ responsables: { some: { id: u!.id } } }, { membres: { some: { utilisateurId: u!.id, actif: true } } }] }
      : { actif: true },
    orderBy: { nom: "asc" },
    include: {
      rencontres: true,
      activites: { where: { date: { gte: jourUtc() } }, orderBy: { date: "asc" }, take: 2 },
      responsables: { select: { id: true, prenoms: true, nom: true } },
      membres: u ? { where: { utilisateurId: u.id }, select: { actif: true, enAttente: true } } : false,
      _count: { select: { membres: { where: { actif: true, enAttente: false } } } },
    },
  });
  return (
    <main className="page">
      <h1>Mouvements et chorales</h1>
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
      {estResponsableQuelquePart && <p className="muted petit">Vous voyez ici les mouvements dont vous êtes responsable.</p>}
      <div className="grille">
        {mouvements.map((m) => {
          const moi = m.membres?.[0];
          const estResponsable = m.responsables.some((r) => r.id === u?.id);
          const responsable = gestion || estResponsable;
          // La cotisation interne ne s'affiche qu'aux membres du groupe et à son responsable, pas au secrétariat.
          const voitCotisation = estResponsable || (moi?.actif && !moi.enAttente);
          return (
            <section className="carte" key={m.id}>
              <h2>{m.nom}</h2>
              {m.description && <p className="muted">{m.description}</p>}
              <p className="petit muted">
                {m._count.membres} membre(s){m.responsables.length ? ` · Responsable : ${m.responsables.map((r) => `${r.prenoms} ${r.nom}`).join(", ")}` : ""}
                {voitCotisation && m.cotisation > 0 ? ` · Cotisation : ${fcfa(m.cotisation)} / mois` : ""}
              </p>
              {trierRencontres(m.rencontres).map((r) => (
                <span key={r.id} className="puce" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}><strong>{libelleRencontre(r)}</strong> · {r.titre}{r.lieu ? ` · ${r.lieu}` : ""}</span>
              ))}
              {m.activites.map((a) => (
                <span key={a.id} className="puce" style={{ alignSelf: "flex-start" }}>{dateCourte(a.date)} {heure(a.date)} · {a.titre}</span>
              ))}
              <div className="rangee">
                {responsable && <Link className="btn btn-petit" href={`/mouvements/${m.id}`}>Gérer</Link>}
                {u && !moi?.actif && (
                  <details>
                    <summary className="btn btn-petit btn-second" style={{ listStyle: "none" }}>Rejoindre</summary>
                    <form action={demanderAdhesion} className="formulaire" style={{ marginTop: 8 }}>
                      <input type="hidden" name="mouvementId" value={m.id} />
                      <label className="champ">Votre numéro de téléphone (obligatoire)
                        <input name="telephone" type="tel" inputMode="tel" defaultValue={u.telephone} required minLength={8} placeholder="07 00 00 00 00" />
                      </label>
                      <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Envoyer ma demande</button>
                    </form>
                  </details>
                )}
                {moi?.actif && <span className={moi.enAttente ? "pill pill-attente" : "pill pill-ok"}>{moi.enAttente ? "Demande envoyée" : "Membre"}</span>}
                {!u && <Link className="petit" href="/connexion?retour=/mouvements">Se connecter pour rejoindre</Link>}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}

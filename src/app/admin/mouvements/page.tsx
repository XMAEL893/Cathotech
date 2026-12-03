import { db } from "@/lib/db";
import { ajouterActivite, supprimerActivite } from "@/app/actions/admin";
import { dateLongue, jourUtc } from "@/lib/format";
import { Message } from "@/components/Message";

export default async function Mouvements({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const mouvements = await db.mouvement.findMany({
    where: { actif: true },
    orderBy: { nom: "asc" },
    include: { activites: { where: { date: { gte: jourUtc() } }, orderBy: { date: "asc" } } },
  });
  return (
    <>
      <h1>Mouvements et chorales</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      {mouvements.length === 0 && <p className="alerte alerte-info">Aucun mouvement. Ajoutez-les dans les Paramètres.</p>}
      {mouvements.length > 0 && (
        <section className="carte" style={{ maxWidth: 820 }}>
          <h2>Ajouter une activité</h2>
          <form action={ajouterActivite} className="form-ligne">
            <label className="champ">Mouvement
              <select name="mouvementId" required>{mouvements.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
            </label>
            <label className="champ">Activité<input name="titre" placeholder="Ex. : Réunion hebdomadaire" required /></label>
            <label className="champ">Date et heure<input type="datetime-local" name="date" required /></label>
            <label className="champ">Lieu<input name="lieu" placeholder="Salle paroissiale" /></label>
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </section>
      )}
      <div className="grille">
        {mouvements.map((m) => (
          <section className="carte" key={m.id}>
            <div className="rangee" style={{ justifyContent: "space-between" }}>
              <h2>{m.nom}</h2>
              <a className="btn btn-petit btn-second" href={`/mouvements/${m.id}`}>Membres et cotisations</a>
            </div>
            {m.activites.length === 0 && <p className="muted petit">Aucune activité à venir.</p>}
            {m.activites.map((a) => (
              <div className="ligne" key={a.id}>
                <div className="pile">
                  <span style={{ fontWeight: 500 }}>{a.titre}</span>
                  <span className="muted petit">{dateLongue(a.date)} · {a.date.toISOString().slice(11, 16).replace(":", "h")}{a.lieu ? ` · ${a.lieu}` : ""}</span>
                </div>
                <form action={supprimerActivite}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="btn btn-petit btn-danger" type="submit">Retirer</button>
                </form>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}

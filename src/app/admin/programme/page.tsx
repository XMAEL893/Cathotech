import { db } from "@/lib/db";
import { ajouterEvenement, supprimerEvenement } from "@/app/actions/programme";
import { dateLongue, heure, jourUtc, LIBELLE_CATEGORIE } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Programme de l'église" };

export default async function Programme({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const evenements = await db.evenement.findMany({ where: { debut: { gte: jourUtc() } }, orderBy: { debut: "asc" }, take: 200 });
  return (
    <>
      <h1>Programme de l&apos;église</h1>
      <p className="muted">Messes particulières, célébrations, retraites, fêtes paroissiales… Tout ce qui est ajouté ici apparaît dans l&apos;Agenda des paroissiens, à côté du calendrier liturgique.</p>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <section className="carte" style={{ maxWidth: 820 }}>
        <h2>Ajouter au programme</h2>
        <form action={ajouterEvenement} className="formulaire">
          <div className="form-ligne">
            <label className="champ">Titre<input name="titre" placeholder="Ex. : Messe des familles" required /></label>
            <label className="champ">Catégorie
              <select name="categorie" defaultValue="ACTIVITE">{Object.entries(LIBELLE_CATEGORIE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
          </div>
          <div className="form-ligne">
            <label className="champ">Début<input type="datetime-local" name="debut" required /></label>
            <label className="champ">Fin (facultatif)<input type="datetime-local" name="fin" /></label>
            <label className="champ">Lieu<input name="lieu" placeholder="Église paroissiale" /></label>
          </div>
          <label className="champ">Description (facultatif)<textarea name="description" rows={2} /></label>
          <label className="champ" style={{ maxWidth: 320 }}>Répéter chaque semaine (nombre de fois)
            <input name="repetitions" type="number" min={1} max={52} defaultValue={1} />
          </label>
          <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
        </form>
      </section>
      <section className="carte">
        <h2>À venir ({evenements.length})</h2>
        {evenements.length === 0 && <p className="muted">Rien au programme pour l&apos;instant.</p>}
        {evenements.map((e) => (
          <div className="ligne" key={e.id}>
            <div className="pile">
              <span style={{ fontWeight: 600 }}>{e.titre}</span>
              <span className="muted petit">
                {LIBELLE_CATEGORIE[e.categorie]} · {dateLongue(e.debut)} à {heure(e.debut)}{e.fin ? ` → ${heure(e.fin)}` : ""}{e.lieu ? ` · ${e.lieu}` : ""}
              </span>
            </div>
            <form action={supprimerEvenement}><input type="hidden" name="id" value={e.id} /><button className="btn btn-petit btn-danger" type="submit">Retirer</button></form>
          </div>
        ))}
      </section>
    </>
  );
}

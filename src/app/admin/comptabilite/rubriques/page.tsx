import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { exigerRole, ROLES_GESTION } from "@/lib/auth";
import { enregistrerRubrique, reglerCaisse } from "@/app/actions/compta";
import { dateIso } from "@/lib/format";
import { Message } from "@/components/Message";

export const metadata = { title: "Rubriques de comptabilité" };

export default async function Rubriques({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerRole(ROLES_GESTION);
  const sp = await searchParams;
  const [p, rubriques] = await Promise.all([getParametres(), db.rubriqueCompta.findMany({ orderBy: [{ ordre: "asc" }, { nom: "asc" }] })]);
  const Liste = ({ sens }: { sens: "RECETTE" | "DEPENSE" }) => (
    <section className="carte">
      <h2>{sens === "RECETTE" ? "Rubriques de recettes" : "Rubriques de dépenses"}</h2>
      {rubriques.filter((r) => r.sens === sens).map((r) => (
        <form key={r.id} action={enregistrerRubrique} className="form-ligne" style={{ alignItems: "flex-end" }}>
          <input type="hidden" name="id" value={r.id} />
          <label className="champ">Nom<input name="nom" defaultValue={r.nom} /></label>
          {sens === "RECETTE" && (
            <label className="champ" style={{ flex: "0 1 110px" }}>% diocèse<input name="partDiocese" inputMode="numeric" defaultValue={r.partDiocese} /></label>
          )}
          <label className="choix" style={{ flex: "0 0 auto", minHeight: 46 }}><input type="checkbox" name="actif" defaultChecked={r.actif} />Active</label>
          <button className="btn btn-second btn-petit" type="submit">OK</button>
        </form>
      ))}
      <form action={enregistrerRubrique} className="form-ligne" style={{ alignItems: "flex-end", marginTop: 12 }}>
        <input type="hidden" name="sens" value={sens} />
        <label className="champ">Nouvelle rubrique<input name="nom" required /></label>
        {sens === "RECETTE" && <label className="champ" style={{ flex: "0 1 110px" }}>% diocèse<input name="partDiocese" inputMode="numeric" defaultValue={0} /></label>}
        <button className="btn btn-petit" type="submit">Ajouter</button>
      </form>
    </section>
  );
  return (
    <>
      <Link className="btn btn-second btn-petit" href="/admin/comptabilite">← Retour à la comptabilité</Link>
      <h1>Rubriques et solde de départ</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <section className="carte" style={{ maxWidth: 720 }}>
        <h2>Solde de départ</h2>
        <p className="muted">L&apos;argent qui se trouvait en caisse le jour où la paroisse a commencé sa comptabilité dans CATHOTech. Les paiements antérieurs à cette date ne sont pas comptés.</p>
        <form action={reglerCaisse} className="form-ligne" style={{ alignItems: "flex-end" }}>
          <label className="champ">Date de départ<input type="date" name="debutCompta" defaultValue={p.debutCompta ? dateIso(p.debutCompta) : ""} /></label>
          <label className="champ">Montant en caisse (F CFA)<input name="soldeInitial" inputMode="numeric" defaultValue={p.soldeInitial} /></label>
          <button className="btn btn-petit" type="submit">Enregistrer</button>
        </form>
      </section>
      <p className="muted">Le pourcentage « diocèse » indique la part de la rubrique à reverser (par exemple 100 % pour les quêtes impérées). Les rubriques Offrandes de messe, Dîme, Denier du culte et Dons sont remplies automatiquement par l&apos;application.</p>
      <div className="grille">
        <Liste sens="RECETTE" />
        <Liste sens="DEPENSE" />
      </div>
    </>
  );
}

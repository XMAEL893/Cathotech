import { db } from "@/lib/db";
import { traiterIntention } from "@/app/actions/priere";
import { dateCourte } from "@/lib/format";

export const metadata = { title: "Intentions de prière" };

function Bouton({ id, action, libelle, style = "btn-second" }: { id?: string; action: string; libelle: string; style?: string }) {
  return (
    <form action={traiterIntention}>
      {id && <input type="hidden" name="id" value={id} />}
      <input type="hidden" name="action" value={action} />
      <button className={`btn btn-petit ${style}`} type="submit">{libelle}</button>
    </form>
  );
}

export default async function IntentionsAdmin() {
  const [nouvelles, recentes] = await Promise.all([
    db.intentionPriere.findMany({ where: { prieeLe: null }, orderBy: { creeLe: "asc" } }),
    db.intentionPriere.findMany({ where: { prieeLe: { not: null } }, orderBy: { prieeLe: "desc" }, take: 30 }),
  ]);
  const Ligne = ({ i }: { i: (typeof nouvelles)[number] }) => (
    <div className="ligne" style={{ alignItems: "flex-start" }}>
      <div className="pile" style={{ flex: 1 }}>
        <span style={{ whiteSpace: "pre-line" }}>{i.texte}</span>
        <span className="muted petit">
          {i.prenom} · {dateCourte(i.creeLe)} · {i.publique ? (i.validee ? "affichée sur le mur" : "souhaite la partager") : "privée"}
        </span>
      </div>
      <div className="rangee" style={{ gap: 6 }}>
        {!i.prieeLe && <Bouton id={i.id} action="priee" libelle="Portée dans la prière" style="" />}
        {i.publique && !i.validee && <Bouton id={i.id} action="valider" libelle="Afficher sur le mur" />}
        {i.publique && i.validee && <Bouton id={i.id} action="masquer" libelle="Retirer du mur" style="btn-danger" />}
      </div>
    </div>
  );
  return (
    <>
      <h1>Intentions de prière</h1>
      <p className="muted">Intentions confiées depuis l&apos;application. Celles que la personne a voulu partager n&apos;apparaissent sur le mur de prière qu&apos;après votre accord.</p>
      <section className="carte">
        <div className="rangee" style={{ justifyContent: "space-between" }}>
          <h2>À porter dans la prière ({nouvelles.length})</h2>
          {nouvelles.length > 1 && <Bouton action="toutes-priees" libelle="Toutes portées à la messe" />}
        </div>
        {nouvelles.length === 0 && <p className="muted">Aucune nouvelle intention.</p>}
        {nouvelles.map((i) => <Ligne key={i.id} i={i} />)}
      </section>
      <section className="carte">
        <h2>Déjà portées</h2>
        {recentes.map((i) => <Ligne key={i.id} i={i} />)}
      </section>
    </>
  );
}

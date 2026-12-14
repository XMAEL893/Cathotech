import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { creerDemande } from "@/app/actions/messe";
import { dateIso, fcfa, jourUtc } from "@/lib/format";
import { NATURES } from "@/lib/intentions";

export const metadata = { title: "Demander une messe" };
export const dynamic = "force-dynamic";

export default async function PageMesse({ searchParams }: { searchParams: Promise<{ erreur?: string; intention?: string }> }) {
  const u = await exigerConnexion("/messe");
  const { erreur, intention } = await searchParams;
  const types = await db.typeOffrande.findMany({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { montant: "asc" }] });
  const demain = new Date(jourUtc().getTime() + 86400000);

  return (
    <main className="page page-etroite">
      <h1>Demander une messe</h1>
      {erreur && <p className="alerte alerte-erreur" role="alert">{erreur}</p>}
      {types.length === 0 ? (
        <p className="alerte alerte-info">Les types de messe ne sont pas encore configurés. Le secrétariat doit les ajouter dans les Paramètres.</p>
      ) : (
        <form action={creerDemande} className="formulaire">
          <fieldset>
            <legend>Type de messe</legend>
            {types.map((t, i) => (
              <label className="choix" key={t.id}>
                <input type="radio" name="typeId" value={t.id} defaultChecked={i === 0} required />
                <span>{t.nom}{t.nbMesses > 1 ? ` (${t.nbMesses} messes)` : ""}</span>
                <span style={{ fontWeight: 700 }}>{fcfa(t.montant)}</span>
              </label>
            ))}
          </fieldset>
<label className="champ">La messe est demandée
            <select name="nature" defaultValue="" required>
              <option value="" disabled>Choisir…</option>
              {NATURES.map((n) => <option key={n.nature} value={n.nature}>{n.choix}</option>)}
            </select>
          </label>
          <label className="champ">Intention
            <textarea name="intention" rows={3} maxLength={500} placeholder="Ex. : pour le repos de l'âme de…" defaultValue={intention?.slice(0, 500) ?? ""} required />
          </label>
          <div className="form-ligne">
            <label className="champ">Date souhaitée
              <input type="date" name="date" min={dateIso(jourUtc())} defaultValue={dateIso(demain)} required />
            </label>
            <label className="champ">Messe de (facultatif)
              <input name="heure" placeholder="Ex. : 9h30" />
            </label>
          </div>
          <label className="champ">Demandée par
            <input name="demandeur" defaultValue={`${u.prenoms} ${u.nom}`} />
          </label>
          <button className="btn" type="submit">Continuer vers le paiement</button>
          <p className="muted petit">La date sera confirmée par le secrétariat après le paiement.</p>
        </form>
      )}
    </main>
  );
}

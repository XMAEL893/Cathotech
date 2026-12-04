import { db } from "@/lib/db";
import { payerVersement } from "@/app/actions/redevances";
import { libelleMois, moisPayables, situationMouvements } from "@/lib/redevances";
import { dateCourte, fcfa } from "@/lib/format";

/** Bloc « Contribution à la paroisse » dans la page d'un groupe, pour ses responsables. */
export async function ContributionParoisse({ mouvementId }: { mouvementId: string }) {
  const [s] = await situationMouvements([mouvementId]);
  if (!s || !s.redevance) return null;
  const payables = moisPayables(s).slice(0, 15);
  const derniers = await db.versementMouvement.findMany({ where: { mouvementId, statut: "PAYEE" }, orderBy: { payeLe: "desc" }, take: 5 });
  return (
    <section className="carte pile" id="contribution">
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Contribution à la paroisse</h2>
        {s.retard.length ? <span className="pill pill-erreur">{s.retard.length} mois en retard · {fcfa(s.montantRetard)}</span> : <span className="pill pill-ok">À jour</span>}
      </div>
      <p className="muted" style={{ margin: 0 }}>Votre groupe verse <strong>{fcfa(s.redevance)}</strong> par mois à la paroisse. Cochez les mois à régler et payez par Mobile Money.</p>
      {payables.length > 0 && (
        <form action={payerVersement} className="pile" style={{ gap: 10 }}>
          <input type="hidden" name="mouvementId" value={mouvementId} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 6 }}>
            {payables.map((m) => (
              <label key={m} className="choix" style={{ minHeight: 42, fontSize: 14 }}>
                <span>{libelleMois(m)}{s.retard.includes(m) ? " ⚠" : ""}</span>
                <input type="checkbox" name="mois" value={m} defaultChecked={s.retard.includes(m)} />
              </label>
            ))}
          </div>
          <button className="btn btn-or" type="submit" style={{ alignSelf: "flex-start" }}>Payer les mois cochés</button>
        </form>
      )}
      {derniers.length > 0 && (
        <div>
          <h3 style={{ margin: "8px 0 4px" }}>Derniers versements</h3>
          {derniers.map((v) => (
            <div className="ligne" key={v.id} style={{ minHeight: 0, padding: "6px 0" }}>
              <span className="petit">{v.mois.map(libelleMois).join(", ")}</span>
              <span className="petit muted">{fcfa(v.montant)} · {v.payeLe ? dateCourte(v.payeLe) : ""} · reçu {v.numeroRecu}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

import Link from "next/link";
import { utilisateurCourant } from "@/lib/auth";
import { campagnesAvecTotaux } from "@/lib/campagnes";
import { donnerCampagne } from "@/app/actions/campagnes";
import { dateLongue } from "@/lib/format";
import { BarreCampagne } from "@/components/BarreCampagne";

export const metadata = { title: "Campagnes de dons" };
export const dynamic = "force-dynamic";

export default async function Dons({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const sp = await searchParams;
  const u = await utilisateurCourant();
  const campagnes = await campagnesAvecTotaux({ active: true });
  return (
    <main className="page page-etroite">
      <h1>Campagnes de dons</h1>
      <p className="muted">Soutenez les projets de la paroisse. Chaque don est payé par Mobile Money et vous recevez un reçu.</p>
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
      {campagnes.length === 0 && <p className="carte muted">Aucune campagne en cours pour l&apos;instant.</p>}
      {campagnes.map((c) => (
        <section className="carte pile" key={c.id} id={c.id}>
          <h2 style={{ margin: 0 }}>{c.titre}</h2>
          {c.description && <p style={{ margin: 0, whiteSpace: "pre-line" }}>{c.description}</p>}
          {c.finLe && <span className="muted petit">Jusqu&apos;au {dateLongue(c.finLe)}</span>}
          <BarreCampagne recu={c.recu} objectif={c.objectif} pourcent={c.pourcent} dons={c.dons} />
          {u ? (
            <form action={donnerCampagne} className="pile" style={{ gap: 10 }}>
              <input type="hidden" name="campagneId" value={c.id} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
                {[1000, 5000, 10000, 25000].map((m) => (
                  <label className="choix" key={m} style={{ justifyContent: "center", minHeight: 46, whiteSpace: "nowrap", padding: "0 10px" }}>
                    <input type="radio" name="montant" value={m} defaultChecked={m === 5000} />
                    {new Intl.NumberFormat("fr-FR").format(m).replace(/ | /g, " ")} F
                  </label>
                ))}
              </div>
              <details>
                <summary className="petit">Autre montant ou autre nom</summary>
                <div className="pile" style={{ gap: 8, marginTop: 8 }}>
                  <label className="champ">Montant (F CFA)<input name="autreMontant" inputMode="numeric" placeholder="Ex. : 15000" /></label>
                  <label className="champ">Au nom de<input name="nomDonateur" defaultValue={`${u.prenoms} ${u.nom}`} /></label>
                </div>
              </details>
              <button className="btn btn-or" type="submit">Donner</button>
            </form>
          ) : (
            <Link href="/connexion?retour=/dons" className="btn" style={{ alignSelf: "flex-start" }}>Se connecter pour donner</Link>
          )}
        </section>
      ))}
    </main>
  );
}

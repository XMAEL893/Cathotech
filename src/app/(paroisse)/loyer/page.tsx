import Link from "next/link";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { estExterne } from "@/lib/garde";
import { payerLoyer } from "@/app/actions/loyers";
import { lierLocationsAuCompte, moisPayablesLoyer, situationLocations } from "@/lib/loyers";
import { libelleMois } from "@/lib/redevances";
import { dateCourte, fcfa } from "@/lib/format";

export const metadata = { title: "Mon loyer" };
export const dynamic = "force-dynamic";

export default async function MonLoyer({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = await exigerConnexion("/loyer");
  await lierLocationsAuCompte(u);
  const locations = await situationLocations({ utilisateurId: u.id });
  const recents = await db.versementLoyer.findMany({ where: { statut: "PAYEE", location: { utilisateurId: u.id } }, include: { location: { include: { local: true } } }, orderBy: { payeLe: "desc" }, take: 10 });
  return (
    <main className="page page-etroite">
      {!estExterne(u) && <Link href="/mes-demandes">← Mon espace</Link>}
      <h1>Mon loyer</h1>
      {estExterne(u) && <p className="muted" style={{ marginTop: 0 }}>Bonjour {u.prenoms || u.nom}. Retrouvez ici vos loyers, payez par Mobile Money et gardez vos reçus.</p>}
      {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
      {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
      {locations.length === 0 && (
        <p className="muted">Aucune location n&apos;est enregistrée à votre nom. Si vous louez un local de la paroisse, demandez au secrétariat d&apos;indiquer votre numéro de téléphone ({u.telephone}) sur votre bail.</p>
      )}
      {locations.map((l) => {
        const payables = l.terminee ? l.retard : moisPayablesLoyer(l).slice(0, 15);
        return (
          <section className="carte pile" key={l.id}>
            <div className="rangee" style={{ justifyContent: "space-between" }}>
              <h2 style={{ margin: 0 }}>{l.local.nom}</h2>
              {l.retard.length ? <span className="pill pill-erreur">{l.retard.length} mois impayé(s) · {fcfa(l.montantRetard)}</span> : <span className="pill pill-ok">À jour</span>}
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Loyer : <strong>{fcfa(l.loyer)}</strong> par mois · depuis {libelleMois(l.debut)}
              {l.fin ? ` · bail terminé fin ${libelleMois(l.fin)}` : ""}
            </p>
            {payables.length > 0 ? (
              <form action={payerLoyer} className="pile" style={{ gap: 10 }}>
                <input type="hidden" name="locationId" value={l.id} />
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 6 }}>
                  {payables.map((m) => (
                    <label key={m} className="choix" style={{ minHeight: 42, fontSize: 14 }}>
                      <span>{libelleMois(m)}{l.retard.includes(m) ? " ⚠" : ""}</span>
                      <input type="checkbox" name="mois" value={m} defaultChecked={l.retard.includes(m)} />
                    </label>
                  ))}
                </div>
                <button className="btn btn-or" type="submit" style={{ alignSelf: "flex-start" }}>Payer les mois cochés</button>
              </form>
            ) : (
              <p className="petit muted" style={{ margin: 0 }}>Rien à payer pour le moment.</p>
            )}
          </section>
        );
      })}
      {recents.length > 0 && (
        <section className="carte">
          <h2>Mes derniers paiements</h2>
          {recents.map((v) => (
            <div className="ligne" key={v.id} style={{ minHeight: 0, padding: "6px 0" }}>
              <span className="petit">{v.location.local.nom} · {v.mois.map(libelleMois).join(", ")}</span>
              <span className="petit muted">{fcfa(v.montant)} · {v.payeLe ? dateCourte(v.payeLe) : ""} · reçu {v.numeroRecu}</span>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { modeSimulation } from "@/lib/paiement";
import { payerContributionSimulation } from "@/app/actions/offrandes";
import { fcfa, LIBELLE_CONTRIBUTION } from "@/lib/format";
import { ChoixOperateur } from "@/components/Operateurs";

export const metadata = { title: "Paiement" };
export const dynamic = "force-dynamic";

export default async function PaiementContribution({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { erreur } = await searchParams;
  const u = await exigerConnexion(`/offrandes/paiement/${id}`);
  const c = await db.contribution.findFirst({ where: { id, utilisateurId: u.id } });
  if (!c) notFound();
  if (c.statut !== "EN_ATTENTE_PAIEMENT") redirect(`/offrandes/recu/${id}`);
  if (!modeSimulation()) redirect("/offrandes");
  return (
    <main className="page page-etroite">
      <h1>Paiement</h1>
      <p className="alerte alerte-info">Mode test : aucun argent n&apos;est prélevé. Le vrai paiement Mobile Money s&apos;activera quand le compte marchand de la paroisse sera ouvert.</p>
      {erreur && <p className="alerte alerte-erreur" role="alert">{erreur}</p>}
      <section className="carte">
        <div className="ligne"><span className="muted">Contribution</span><span>{LIBELLE_CONTRIBUTION[c.type]}{c.periode && c.type === "DIME" ? ` · ${c.periode}` : ""} {c.annee}</span></div>
        <div className="ligne"><span className="muted">Au nom de</span><span>{c.nomDonateur}</span></div>
        <div className="ligne"><strong>Montant</strong><strong>{fcfa(c.montant)}</strong></div>
      </section>
      <form action={payerContributionSimulation} className="formulaire">
        <input type="hidden" name="id" value={c.id} />
        <ChoixOperateur />
        <label className="champ">Numéro Mobile Money<input type="tel" name="telephone" defaultValue={u.telephone} required /></label>
        <button className="btn" type="submit">Payer {fcfa(c.montant)}</button>
      </form>
    </main>
  );
}

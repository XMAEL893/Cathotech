import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { modeSimulation } from "@/lib/paiement";
import { payerLoyerSimulation } from "@/app/actions/loyers";
import { libelleMois } from "@/lib/redevances";
import { fcfa } from "@/lib/format";
import { ChoixOperateur } from "@/components/Operateurs";

export const metadata = { title: "Paiement du loyer" };
export const dynamic = "force-dynamic";

export default async function PaiementLoyer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { erreur } = await searchParams;
  const u = await exigerConnexion("/loyer");
  const v = await db.versementLoyer.findUnique({ where: { id }, include: { location: { include: { local: true } } } });
  if (!v || v.location.utilisateurId !== u.id) notFound();
  if (v.statut !== "EN_ATTENTE_PAIEMENT" || !modeSimulation()) redirect("/loyer");
  return (
    <main className="page page-etroite">
      <h1>Paiement du loyer</h1>
      <p className="alerte alerte-info">Mode test : aucun argent n&apos;est prélevé. Le vrai paiement Mobile Money s&apos;activera quand le compte marchand de la paroisse sera ouvert.</p>
      {erreur && <p className="alerte alerte-erreur" role="alert">{erreur}</p>}
      <section className="carte">
        <div className="ligne"><span className="muted">Local</span><span>{v.location.local.nom}</span></div>
        <div className="ligne"><span className="muted">Mois</span><span style={{ textAlign: "right" }}>{v.mois.map(libelleMois).join(", ")}</span></div>
        <div className="ligne"><strong>Montant</strong><strong>{fcfa(v.montant)}</strong></div>
      </section>
      <form action={payerLoyerSimulation} className="formulaire">
        <input type="hidden" name="id" value={v.id} />
        <ChoixOperateur />
        <label className="champ">Numéro Mobile Money<input type="tel" name="telephone" defaultValue={u.telephone} required /></label>
        <button className="btn" type="submit">Payer {fcfa(v.montant)}</button>
      </form>
    </main>
  );
}

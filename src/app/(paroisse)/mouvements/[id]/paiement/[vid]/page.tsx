import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { modeSimulation } from "@/lib/paiement";
import { payerVersementSimulation } from "@/app/actions/redevances";
import { libelleMois } from "@/lib/redevances";
import { fcfa } from "@/lib/format";
import { ChoixOperateur } from "@/components/Operateurs";

export const metadata = { title: "Paiement" };
export const dynamic = "force-dynamic";

export default async function PaiementVersement({ params, searchParams }: { params: Promise<{ id: string; vid: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id, vid } = await params;
  const { erreur } = await searchParams;
  const u = await exigerConnexion(`/mouvements/${id}`);
  const v = await db.versementMouvement.findFirst({ where: { id: vid, mouvementId: id, utilisateurId: u.id }, include: { mouvement: true } });
  if (!v) notFound();
  if (v.statut !== "EN_ATTENTE_PAIEMENT" || !modeSimulation()) redirect(`/mouvements/${id}`);
  return (
    <main className="page page-etroite">
      <h1>Paiement</h1>
      <p className="alerte alerte-info">Mode test : aucun argent n&apos;est prélevé. Le vrai paiement Mobile Money s&apos;activera quand le compte marchand de la paroisse sera ouvert.</p>
      {erreur && <p className="alerte alerte-erreur" role="alert">{erreur}</p>}
      <section className="carte">
        <div className="ligne"><span className="muted">Groupe</span><span>{v.mouvement.nom}</span></div>
        <div className="ligne"><span className="muted">Mois</span><span style={{ textAlign: "right" }}>{v.mois.map(libelleMois).join(", ")}</span></div>
        <div className="ligne"><strong>Montant</strong><strong>{fcfa(v.montant)}</strong></div>
      </section>
      <form action={payerVersementSimulation} className="formulaire">
        <input type="hidden" name="id" value={v.id} />
        <ChoixOperateur />
        <label className="champ">Numéro Mobile Money<input type="tel" name="telephone" defaultValue={u.telephone} required /></label>
        <button className="btn" type="submit">Payer {fcfa(v.montant)}</button>
      </form>
    </main>
  );
}

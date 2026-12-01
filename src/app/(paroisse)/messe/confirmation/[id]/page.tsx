import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { verifierTransaction } from "@/lib/paiement";
import { classeStatut, dateLongue, fcfa, LIBELLE_PAIEMENT, LIBELLE_STATUT } from "@/lib/format";
import { Coche } from "@/components/Icones";

export const metadata = { title: "Confirmation" };
export const dynamic = "force-dynamic";

export default async function Confirmation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await exigerConnexion(`/messe/confirmation/${id}`);
  let d = await db.demandeMesse.findFirst({ where: { id, utilisateurId: u.id }, include: { type: true } });
  if (!d) notFound();
  if (d.statut === "EN_ATTENTE_PAIEMENT" && d.transactionId) {
    await verifierTransaction(d.transactionId);
    d = await db.demandeMesse.findFirstOrThrow({ where: { id }, include: { type: true } });
  }
  const payee = d.statut !== "EN_ATTENTE_PAIEMENT" && d.statut !== "ANNULEE";

  return (
    <main className="page page-etroite" style={{ textAlign: "center", alignItems: "center" }}>
      {payee ? (
        <>
          <div style={{ width: 72, height: 72, borderRadius: 999, background: "var(--vert-clair)", color: "var(--vert)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Coche />
          </div>
          <h1>Offrande reçue</h1>
          <p className="muted">Votre demande est transmise au secrétariat. Vous verrez ici quand la date sera confirmée.</p>
        </>
      ) : (
        <>
          <h1>Paiement en attente</h1>
          <p className="muted">Nous n&apos;avons pas encore reçu la confirmation du paiement. Si vous avez validé sur votre téléphone, patientez une minute puis rechargez cette page.</p>
        </>
      )}
      <section className="carte" style={{ alignSelf: "stretch", textAlign: "left" }}>
        <div className="ligne"><span className="muted">Référence</span><span>{d.reference}</span></div>
        <div className="ligne"><span className="muted">Type</span><span>{d.type.nom}</span></div>
        <div className="ligne"><span className="muted">Date souhaitée</span><span>{dateLongue(d.dateSouhaitee)}</span></div>
        <div className="ligne"><span className="muted">Montant</span><span>{fcfa(d.montant)}</span></div>
        {d.modePaiement && <div className="ligne"><span className="muted">Payé par</span><span>{LIBELLE_PAIEMENT[d.modePaiement]}</span></div>}
        <div className="ligne"><span className="muted">Statut</span><span className={classeStatut(d.statut)}>{LIBELLE_STATUT[d.statut]}</span></div>
      </section>
      <Link href="/" className="btn" style={{ alignSelf: "stretch" }}>Retour à l&apos;accueil</Link>
    </main>
  );
}

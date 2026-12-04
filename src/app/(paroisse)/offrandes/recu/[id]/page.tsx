import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { aUnRole, exigerConnexion, ROLES_EQUIPE } from "@/lib/auth";
import { verifierTransaction } from "@/lib/paiement";
import { dateNumerique, fcfa, LIBELLE_CONTRIBUTION, LIBELLE_PAIEMENT } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { Croix } from "@/components/Icones";

export const metadata = { title: "Reçu" };
export const dynamic = "force-dynamic";

export default async function Recu({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await exigerConnexion(`/offrandes/recu/${id}`);
  const equipe = aUnRole(u, ROLES_EQUIPE);
  let c = await db.contribution.findFirst({ where: { id, ...(equipe ? {} : { utilisateurId: u.id }) }, include: { campagne: true } });
  if (!c) notFound();
  if (c.statut === "EN_ATTENTE_PAIEMENT" && c.transactionId) {
    await verifierTransaction(c.transactionId);
    c = await db.contribution.findUniqueOrThrow({ where: { id }, include: { campagne: true } });
  }
  const p = await getParametres();
  if (c.statut !== "PAYEE") {
    return (
      <main className="page page-etroite">
        <h1>Paiement en attente</h1>
        <p className="muted">Nous n&apos;avons pas encore reçu la confirmation du paiement. Si vous avez validé sur votre téléphone, patientez une minute puis rechargez cette page.</p>
        <Link href="/offrandes" className="btn btn-second">Retour</Link>
      </main>
    );
  }
  return (
    <main className="page page-etroite">
      <p className="alerte alerte-ok sans-impression" role="status">Merci pour votre générosité. Que Dieu vous bénisse.</p>
      <article className="carte extrait">
        <div className="rangee" style={{ gap: 12 }}>
          <Croix />
          <div className="pile"><span className="muted petit">Paroisse</span><strong>{p.nomParoisse}</strong></div>
        </div>
        <h1 style={{ fontSize: 22 }}>Reçu n° {c.numeroRecu}</h1>
        <div>
          <div className="ligne"><span className="muted">Reçu de</span><strong>{c.nomDonateur}</strong></div>
          <div className="ligne"><span className="muted">Objet</span><span>{c.campagne ? `Don · ${c.campagne.titre}` : <>{LIBELLE_CONTRIBUTION[c.type]}{c.periode && c.type === "DIME" ? ` · ${c.periode}` : ""} {c.annee}</>}</span></div>
          <div className="ligne"><span className="muted">Montant</span><strong>{fcfa(c.montant)}</strong></div>
          <div className="ligne"><span className="muted">Payé par</span><span>{c.modePaiement ? LIBELLE_PAIEMENT[c.modePaiement] : "—"}</span></div>
          <div className="ligne"><span className="muted">Date</span><span>{dateNumerique(c.payeeLe ?? c.creeLe)}</span></div>
        </div>
      </article>
      <div className="rangee sans-impression">
        <BoutonImprimer libelle="Imprimer le reçu" />
        <Link href={equipe ? "/admin/contributions" : "/offrandes"} className="btn btn-second">Retour</Link>
      </div>
    </main>
  );
}

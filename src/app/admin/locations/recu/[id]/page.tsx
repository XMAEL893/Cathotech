import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { libelleMois } from "@/lib/redevances";
import { dateNumerique, fcfa, LIBELLE_PAIEMENT } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { Croix } from "@/components/Icones";

export const metadata = { title: "Reçu de loyer" };

export default async function RecuLoyer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, v] = await Promise.all([getParametres(), db.versementLoyer.findUnique({ where: { id }, include: { location: { include: { local: true } } } })]);
  if (!v || v.statut !== "PAYEE") notFound();
  return (
    <>
      <div className="rangee sans-impression" style={{ justifyContent: "space-between" }}>
        <Link href={`/admin/locations#${v.location.localId}`}>← Magasins et locaux</Link>
        <BoutonImprimer libelle="Imprimer le reçu" />
      </div>
      <article className="carte extrait" style={{ maxWidth: 620 }}>
        <div className="rangee" style={{ gap: 12 }}><Croix /><div className="pile"><span className="muted petit">Paroisse</span><strong>{p.nomParoisse}</strong></div></div>
        <h1 style={{ fontSize: 22 }}>Reçu de loyer n° {v.numeroRecu}</h1>
        <div className="ligne"><span className="muted">Reçu de</span><strong>{v.location.locataire}</strong></div>
        <div className="ligne"><span className="muted">Local</span><span>{v.location.local.nom}</span></div>
        <div className="ligne"><span className="muted">Mois payés</span><span style={{ textAlign: "right" }}>{v.mois.map(libelleMois).join(", ")}</span></div>
        <div className="ligne"><span className="muted">Montant</span><strong>{fcfa(v.montant)}</strong></div>
        <div className="ligne"><span className="muted">Payé par</span><span>{v.modePaiement ? LIBELLE_PAIEMENT[v.modePaiement] : "—"}</span></div>
        <div className="ligne"><span className="muted">Date</span><span>{dateNumerique(v.payeLe)}</span></div>
        <div style={{ minHeight: 70, textAlign: "right", marginTop: 16 }}><strong>Pour la paroisse</strong><br /><span className="muted petit">Signature et cachet</span></div>
      </article>
    </>
  );
}

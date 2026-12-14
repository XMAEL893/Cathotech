import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { libelleMois } from "@/lib/redevances";
import { dateNumerique, fcfa, LIBELLE_PAIEMENT } from "@/lib/format";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { DocumentOfficiel } from "@/components/DocumentOfficiel";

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
      <DocumentOfficiel
        format="recu"
        paroisse={p.nomParoisse}
        diocese={p.nomDiocese}
        titre="Reçu de loyer"
        numero={v.numeroRecu}
        lignes={[
          ["Reçu de", v.location.locataire],
          ["Local", v.location.local.nom],
          ["Mois payés", v.mois.map(libelleMois).join(", ")],
          ["Montant", fcfa(v.montant)],
          ["Payé par", v.modePaiement ? LIBELLE_PAIEMENT[v.modePaiement] : "—"],
          ["Date du paiement", dateNumerique(v.payeLe)],
        ]}
        signataire="Pour la paroisse"
        dateDelivrance={v.payeLe ?? new Date()}
      />
    </>
  );
}

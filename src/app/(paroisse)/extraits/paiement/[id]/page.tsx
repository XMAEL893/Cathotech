import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { modeSimulation } from "@/lib/paiement";
import { payerExtraitSimulation } from "@/app/actions/extraits";
import { fcfa, sacrementParType } from "@/lib/format";
import { ChoixOperateur } from "@/components/Operateurs";

export const metadata = { title: "Paiement" };
export const dynamic = "force-dynamic";

export default async function PaiementExtrait({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { erreur } = await searchParams;
  const u = await exigerConnexion(`/extraits/paiement/${id}`);
  const e = await db.demandeExtrait.findFirst({ where: { id, utilisateurId: u.id } });
  if (!e) notFound();
  if (e.statut !== "EN_ATTENTE_PAIEMENT" || !modeSimulation()) redirect("/extraits");
  return (
    <main className="page page-etroite">
      <h1>Paiement</h1>
      <p className="alerte alerte-info">Mode test : aucun argent n&apos;est prélevé. Le vrai paiement Mobile Money s&apos;activera quand le compte marchand de la paroisse sera ouvert.</p>
      {erreur && <p className="alerte alerte-erreur" role="alert">{erreur}</p>}
      <section className="carte">
        <div className="ligne"><span className="muted">Extrait</span><span>{sacrementParType(e.type).libelle}{e.copies > 1 ? ` · ${e.copies} copies` : ""}</span></div>
        <div className="ligne"><span className="muted">Personne</span><span>{e.prenoms} {e.nom}</span></div>
        <div className="ligne"><strong>Montant</strong><strong>{fcfa(e.montant)}</strong></div>
      </section>
      <form action={payerExtraitSimulation} className="formulaire">
        <input type="hidden" name="id" value={e.id} />
        <ChoixOperateur />
        <label className="champ">Numéro Mobile Money<input type="tel" name="telephone" defaultValue={u.telephone} required /></label>
        <button className="btn" type="submit">Payer {fcfa(e.montant)}</button>
      </form>
    </main>
  );
}

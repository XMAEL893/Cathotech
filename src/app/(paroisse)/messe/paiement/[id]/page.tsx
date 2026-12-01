import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { modeSimulation } from "@/lib/paiement";
import { payerSimulation } from "@/app/actions/messe";
import { dateLongue, fcfa } from "@/lib/format";

export const metadata = { title: "Paiement de l'offrande" };
export const dynamic = "force-dynamic";

const OPERATEURS = [
  { id: "ORANGE_MONEY", nom: "Orange Money", couleur: "#F47A00" },
  { id: "MTN_MOMO", nom: "MTN MoMo", couleur: "#E8B800" },
  { id: "MOOV_MONEY", nom: "Moov Money", couleur: "#0067B1" },
  { id: "WAVE", nom: "Wave", couleur: "#1DC4FF" },
];

export default async function PagePaiement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { erreur } = await searchParams;
  const u = await exigerConnexion(`/messe/paiement/${id}`);
  const d = await db.demandeMesse.findFirst({ where: { id, utilisateurId: u.id }, include: { type: true } });
  if (!d) notFound();
  if (d.statut !== "EN_ATTENTE_PAIEMENT") redirect(`/messe/confirmation/${id}`);
  if (!modeSimulation()) redirect("/mes-demandes");

  return (
    <main className="page page-etroite">
      <h1>Paiement de l&apos;offrande</h1>
      <p className="alerte alerte-info">Mode test : aucun argent n&apos;est prélevé. Le vrai paiement Mobile Money s&apos;activera quand le compte marchand de la paroisse sera ouvert.</p>
      {erreur && <p className="alerte alerte-erreur" role="alert">{erreur}</p>}
      <section className="carte">
        <div className="ligne"><span className="muted">Type</span><span>{d.type.nom}</span></div>
        <div className="ligne"><span className="muted">Date souhaitée</span><span>{dateLongue(d.dateSouhaitee)}</span></div>
        <div className="ligne"><span className="muted">Intention</span><span style={{ textAlign: "right" }}>{d.intention}</span></div>
        <div className="ligne"><strong>Offrande</strong><strong>{fcfa(d.montant)}</strong></div>
      </section>
      <form action={payerSimulation} className="formulaire">
        <input type="hidden" name="demandeId" value={d.id} />
        <fieldset>
          <legend>Choisissez votre opérateur</legend>
          <div className="choix-grille">
            {OPERATEURS.map((o, i) => (
              <label className="choix" key={o.id} style={{ justifyContent: "flex-start" }}>
                <input type="radio" name="mode" value={o.id} defaultChecked={i === 0} required />
                <span className="pastille" style={{ background: o.couleur }} aria-hidden="true" />
                {o.nom}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="champ">Numéro Mobile Money
          <input type="tel" name="telephone" defaultValue={u.telephone} required />
        </label>
        <button className="btn" type="submit">Payer {fcfa(d.montant)}</button>
      </form>
    </main>
  );
}

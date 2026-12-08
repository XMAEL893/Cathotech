import Link from "next/link";
import { MesResponsabilites } from "@/components/MesResponsabilites";
import { db } from "@/lib/db";
import { exigerConnexion } from "@/lib/auth";
import { reprendrePaiement } from "@/app/actions/messe";
import { seDeconnecter } from "@/app/actions/auth";
import { lierLocationsAuCompte } from "@/lib/loyers";
import { classeStatut, dateLongue, fcfa, LIBELLE_STATUT } from "@/lib/format";

export const metadata = { title: "Mes demandes" };
export const dynamic = "force-dynamic";

export default async function MesDemandes() {
  const u = await exigerConnexion("/mes-demandes");
  const demandes = await db.demandeMesse.findMany({
    where: { utilisateurId: u.id },
    include: { type: true },
    orderBy: { creeLe: "desc" },
  });
  const baux = await lierLocationsAuCompte(u);
  return (
    <main className="page page-etroite">
      <MesResponsabilites u={u} />
      {baux > 0 && (
        <Link href="/loyer" className="carte ligne" style={{ textDecoration: "none", color: "inherit" }}>
          <span style={{ fontWeight: 600 }}>Mon loyer</span>
          <span className="muted petit">Payer mon loyer · mes reçus →</span>
        </Link>
      )}
      <h1>Mes demandes de messe</h1>
      <Link href="/messe" className="btn">Nouvelle demande</Link>
      {demandes.length === 0 && <p className="muted">Vous n&apos;avez encore fait aucune demande.</p>}
      {demandes.map((d) => (
        <section className="carte" key={d.id}>
          <div className="rangee" style={{ justifyContent: "space-between" }}>
            <strong>{d.intention}</strong>
            <span className={classeStatut(d.statut)}>{LIBELLE_STATUT[d.statut]}</span>
          </div>
          <p className="muted petit">{d.type.nom} · {dateLongue(d.dateSouhaitee)}{d.heure ? ` · ${d.heure}` : ""} · {fcfa(d.montant)} · {d.reference}</p>
          {d.statut === "EN_ATTENTE_PAIEMENT" && (
            <form action={reprendrePaiement}>
              <input type="hidden" name="demandeId" value={d.id} />
              <button className="btn btn-petit" type="submit">Payer maintenant</button>
            </form>
          )}
        </section>
      ))}
      <section className="carte">
        <h2>Mon compte</h2>
        <p>{u.prenoms} {u.nom} · {u.telephone}</p>
        <form action={seDeconnecter}><button className="btn btn-second btn-petit" type="submit">Se déconnecter</button></form>
      </section>
    </main>
  );
}

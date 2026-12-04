import Link from "next/link";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { campagnesAvecTotaux } from "@/lib/campagnes";
import { enregistrerCampagne, saisirDonCampagne } from "@/app/actions/campagnes";
import { dateCourte, dateIso, fcfa, LIBELLE_PAIEMENT } from "@/lib/format";
import { BarreCampagne } from "@/components/BarreCampagne";
import { Message } from "@/components/Message";

export const metadata = { title: "Campagnes de dons" };

export default async function CampagnesAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; id?: string }> }) {
  const sp = await searchParams;
  const gestion = aUnRole(await utilisateurCourant(), ROLES_GESTION);
  const campagnes = await campagnesAvecTotaux();
  const choisie = campagnes.find((c) => c.id === sp.id);
  const dons = choisie
    ? await db.contribution.findMany({ where: { campagneId: choisie.id, statut: "PAYEE" }, orderBy: { payeeLe: "desc" }, take: 500 })
    : [];

  if (choisie) {
    return (
      <>
        <Link href="/admin/campagnes">← Toutes les campagnes</Link>
        <h1>{choisie.titre}</h1>
        <Message ok={sp.ok} erreur={sp.erreur} />
        <div className="grille">
          <section className="carte pile">
            <h2>Avancement</h2>
            <BarreCampagne recu={choisie.recu} objectif={choisie.objectif} pourcent={choisie.pourcent} dons={choisie.dons} />
            <span className={`pill ${choisie.active ? "pill-ok" : "pill-neutre"}`} style={{ alignSelf: "flex-start" }}>{choisie.active ? "En cours" : "Terminée"}</span>
          </section>
          {gestion && (
            <section className="carte">
              <h2>Enregistrer un don reçu</h2>
              <form action={saisirDonCampagne} className="formulaire">
                <input type="hidden" name="campagneId" value={choisie.id} />
                <div className="form-ligne">
                  <label className="champ">Au nom de<input name="nomDonateur" required /></label>
                  <label className="champ">Montant (F CFA)<input name="montant" inputMode="numeric" required /></label>
                </div>
                <div className="form-ligne">
                  <label className="champ">Payé par
                    <select name="mode" defaultValue="ESPECES">{(["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"] as const).map((m) => <option key={m} value={m}>{LIBELLE_PAIEMENT[m]}</option>)}</select>
                  </label>
                  <label className="champ">Téléphone (facultatif)<input name="telephone" type="tel" /></label>
                </div>
                <button className="btn" type="submit">Enregistrer le don</button>
              </form>
            </section>
          )}
        </div>
        <section className="carte" style={{ marginTop: 20 }}>
          <h2>Donateurs ({dons.length})</h2>
          {dons.length === 0 ? <p className="muted">Aucun don pour l&apos;instant.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead><tr><th>Date</th><th>Donateur</th><th>Payé par</th><th>Reçu</th><th style={{ textAlign: "right" }}>Montant</th></tr></thead>
                <tbody>
                  {dons.map((d) => (
                    <tr key={d.id}>
                      <td>{dateCourte(d.payeeLe ?? d.creeLe)}</td><td>{d.nomDonateur}</td><td>{d.modePaiement ? LIBELLE_PAIEMENT[d.modePaiement] : "—"}</td>
                      <td><Link href={`/offrandes/recu/${d.id}`}>{d.numeroRecu}</Link></td><td style={{ textAlign: "right" }}>{fcfa(d.montant)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {gestion && (
          <section className="carte" style={{ marginTop: 20 }}>
            <details>
              <summary><strong>Modifier ou clôturer la campagne</strong></summary>
              <form action={enregistrerCampagne} className="formulaire" style={{ marginTop: 12 }}>
                <input type="hidden" name="id" value={choisie.id} />
                <label className="champ">Titre<input name="titre" defaultValue={choisie.titre} required /></label>
                <label className="champ">Présentation<textarea name="description" rows={3} defaultValue={choisie.description ?? ""} /></label>
                <div className="form-ligne">
                  <label className="champ">Objectif (F CFA, 0 = sans objectif)<input name="objectif" inputMode="numeric" defaultValue={choisie.objectif} /></label>
                  <label className="champ">Date de fin (facultatif)<input type="date" name="finLe" defaultValue={choisie.finLe ? dateIso(choisie.finLe) : ""} /></label>
                </div>
                <label className="choix"><span>Campagne en cours (visible par les paroissiens)</span><input type="checkbox" name="active" defaultChecked={choisie.active} /></label>
                <button className="btn" type="submit">Enregistrer</button>
              </form>
            </details>
          </section>
        )}
      </>
    );
  }

  return (
    <>
      <h1>Campagnes de dons</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="grille">
        <section className="carte">
          <h2>Campagnes</h2>
          {campagnes.length === 0 && <p className="muted">Aucune campagne pour l&apos;instant.</p>}
          {campagnes.map((c) => (
            <Link key={c.id} href={`/admin/campagnes?id=${c.id}`} className="ligne pile" style={{ textDecoration: "none", color: "inherit", alignItems: "stretch" }}>
              <div className="rangee" style={{ justifyContent: "space-between" }}>
                <strong>{c.titre}</strong>
                <span className={`pill ${c.active ? "pill-ok" : "pill-neutre"}`}>{c.active ? "En cours" : "Terminée"}</span>
              </div>
              <BarreCampagne recu={c.recu} objectif={c.objectif} pourcent={c.pourcent} dons={c.dons} />
            </Link>
          ))}
        </section>
        {gestion && (
          <section className="carte">
            <h2>Lancer une campagne</h2>
            <form action={enregistrerCampagne} className="formulaire">
              <label className="champ">Titre<input name="titre" placeholder="Ex. : Construction du clocher" required /></label>
              <label className="champ">Présentation<textarea name="description" rows={3} placeholder="Pourquoi cette campagne, à quoi servira l'argent…" /></label>
              <div className="form-ligne">
                <label className="champ">Objectif (F CFA)<input name="objectif" inputMode="numeric" placeholder="Ex. : 5000000" /></label>
                <label className="champ">Date de fin (facultatif)<input type="date" name="finLe" /></label>
              </div>
              <label className="choix"><span>Prévenir toute la paroisse (annonce et notification)</span><input type="checkbox" name="prevenir" defaultChecked /></label>
              <button className="btn" type="submit">Lancer la campagne</button>
            </form>
            <p className="muted petit">Les dons des campagnes entrent dans la comptabilité, rubrique « Dons ».</p>
          </section>
        )}
      </div>
    </>
  );
}

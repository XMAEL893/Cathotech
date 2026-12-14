import Link from "next/link";
import type { RubriqueCompta } from "@prisma/client";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { ajouterOperation, supprimerOperation } from "@/app/actions/compta";
import { bilanPeriode, bornesMois, MODES_CAISSE, soldeAu, type LigneBilan } from "@/lib/compta";
import { dateCourte, dateIso, fcfa, MOIS } from "@/lib/format";
import { Message } from "@/components/Message";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Comptabilité" };

function Formulaire({ titre, rubriques, retour, defaut }: { titre: string; rubriques: RubriqueCompta[]; retour: string; defaut: string }) {
  return (
    <section className="carte">
      <h2>{titre}</h2>
      <form action={ajouterOperation} className="formulaire">
        <input type="hidden" name="retour" value={retour} />
        <div className="form-ligne">
          <label className="champ">Date<input type="date" name="date" defaultValue={defaut} required /></label>
          <label className="champ">Montant (F CFA)<input name="montant" inputMode="numeric" required /></label>
        </div>
        <label className="champ">Rubrique
          <select name="rubriqueId" required>{rubriques.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</select>
        </label>
        <label className="champ">Détail<input name="libelle" placeholder={titre.includes("dépense") ? "Ex. : facture CIE de novembre" : "Ex. : quête de la messe de 9h30"} /></label>
        <div className="form-ligne">
          <label className="champ">Mode<select name="mode">{MODES_CAISSE.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className="champ">N° de pièce (facture, bon)<input name="piece" /></label>
        </div>
        <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Enregistrer</button>
      </form>
    </section>
  );
}

function Totaux({ titre, lignes, total }: { titre: string; lignes: LigneBilan[]; total: number }) {
  return (
    <section className="carte">
      <h2>{titre}</h2>
      {lignes.filter((l) => l.montant > 0).map((l) => (
        <div className="ligne" key={l.rubrique.id}>
          <span>{l.rubrique.nom}{l.automatique && <span className="muted petit"> · automatique</span>}</span>
          <strong>{fcfa(l.montant)}</strong>
        </div>
      ))}
      {total === 0 && <p className="muted">Rien ce mois-ci.</p>}
      <div className="ligne"><strong>Total</strong><strong>{fcfa(total)}</strong></div>
    </section>
  );
}

export default async function Comptabilite({ searchParams }: { searchParams: Promise<{ annee?: string; mois?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const maintenant = new Date();
  const annee = Number(sp.annee) || maintenant.getUTCFullYear();
  const mois = Math.min(12, Math.max(1, Number(sp.mois) || maintenant.getUTCMonth() + 1));
  const { debut, fin } = bornesMois(annee, mois);
  const u = await utilisateurCourant();
  const gestion = aUnRole(u, ROLES_GESTION);

  const [bilan, ouverture, operations, rubriques] = await Promise.all([
    bilanPeriode(debut, fin),
    soldeAu(debut),
    db.operationCaisse.findMany({ where: { date: { gte: debut, lt: fin } }, include: { rubrique: true, saisiPar: true }, orderBy: [{ date: "desc" }, { creeLe: "desc" }] }),
    db.rubriqueCompta.findMany({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { nom: "asc" }] }),
  ]);
  const saisissables = rubriques.filter((r) => !r.code || r.code === "REVERSEMENT_DIOCESE");
  const prec = mois === 1 ? { annee: annee - 1, mois: 12 } : { annee, mois: mois - 1 };
  const suiv = mois === 12 ? { annee: annee + 1, mois: 1 } : { annee, mois: mois + 1 };
  const q = `annee=${annee}&mois=${mois}`;
  const retour = `/admin/comptabilite?${q}`;
  const dansLeMois = maintenant >= debut && maintenant < fin;
  const defaut = dateIso(dansLeMois ? maintenant : new Date(fin.getTime() - 864e5));

  return (
    <>
      <h1>Comptabilité · {MOIS[mois - 1]} {annee}</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <div className="rangee">
          <Link className="btn btn-second btn-petit" href={`/admin/comptabilite?annee=${prec.annee}&mois=${prec.mois}`}>← {MOIS[prec.mois - 1]}</Link>
          <ChoixPeriode mode="mois" valeur={`${annee}-${String(mois).padStart(2, "0")}`} motif="/admin/comptabilite?annee={a}&mois={m}" />
          <Link className="btn btn-second btn-petit" href={`/admin/comptabilite?annee=${suiv.annee}&mois=${suiv.mois}`}>{MOIS[suiv.mois - 1]} →</Link>
        </div>
        <div className="rangee">
          <Link className="btn btn-petit" href={`/admin/comptabilite/rapport?${q}`}>Rapport mensuel au diocèse</Link>
          <a className="btn btn-second btn-petit" href={`/admin/comptabilite/export?${q}`}>Télécharger (Excel)</a>
          {gestion && <Link className="btn btn-second btn-petit" href="/admin/comptabilite/rubriques">Rubriques et solde de départ</Link>}
        </div>
      </div>

      <div className="grille-tuiles">
        <div className="carte tuile"><span className="muted petit">En caisse au 1er {MOIS[mois - 1].toLowerCase()}</span><span className="valeur">{fcfa(ouverture)}</span></div>
        <div className="carte tuile"><span className="muted petit">Recettes du mois</span><span className="valeur">{fcfa(bilan.totalRecettes)}</span></div>
        <div className="carte tuile"><span className="muted petit">Dépenses du mois</span><span className="valeur">{fcfa(bilan.totalDepenses)}</span></div>
        <div className="carte tuile"><span className="muted petit">Solde en fin de mois</span><span className="valeur">{fcfa(ouverture + bilan.solde)}</span></div>
      </div>
      {bilan.totalDu > 0 && (
        <p className="alerte alerte-ok">
          Part à reverser au diocèse ce mois-ci : <strong>{fcfa(bilan.totalDu)}</strong>
          {bilan.dejaReverse > 0 && <> · déjà reversé : {fcfa(bilan.dejaReverse)}</>}
        </p>
      )}

      {gestion && (
        <div className="grille">
          <Formulaire titre="Enregistrer une recette (quête, casuel…)" rubriques={saisissables.filter((r) => r.sens === "RECETTE")} retour={retour} defaut={defaut} />
          <Formulaire titre="Enregistrer une dépense" rubriques={saisissables.filter((r) => r.sens === "DEPENSE")} retour={retour} defaut={defaut} />
        </div>
      )}
      <p className="muted petit">Les offrandes de messe, la dîme, le denier du culte et les dons payés dans l&apos;application ou au bureau sont comptés automatiquement.</p>

      <div className="grille">
        <Totaux titre="Recettes par rubrique" lignes={bilan.recettes} total={bilan.totalRecettes} />
        <Totaux titre="Dépenses par rubrique" lignes={bilan.depenses} total={bilan.totalDepenses} />
      </div>

      <h2>Journal de caisse ({operations.length})</h2>
      <div className="tableau-boite">
        <table>
          <thead><tr><th>Date</th><th>Rubrique</th><th>Détail</th><th>Mode</th><th style={{ textAlign: "right" }}>Recette</th><th style={{ textAlign: "right" }}>Dépense</th><th></th></tr></thead>
          <tbody>
            {operations.length === 0 && <tr><td colSpan={7} className="muted">Aucune opération saisie ce mois-ci.</td></tr>}
            {operations.map((o) => (
              <tr key={o.id}>
                <td>{dateCourte(o.date)}</td>
                <td>{o.rubrique.nom}</td>
                <td>{o.libelle}{o.piece && <span className="muted petit"> · pièce {o.piece}</span>}{o.saisiPar && <span className="muted petit"> · {o.saisiPar.prenoms}</span>}</td>
                <td>{o.mode}</td>
                <td style={{ textAlign: "right" }}>{o.rubrique.sens === "RECETTE" ? fcfa(o.montant) : ""}</td>
                <td style={{ textAlign: "right" }}>{o.rubrique.sens === "DEPENSE" ? fcfa(o.montant) : ""}</td>
                <td>
                  {gestion && (
                    <form action={supprimerOperation}>
                      <input type="hidden" name="id" value={o.id} /><input type="hidden" name="retour" value={retour} />
                      <button className="btn btn-petit btn-danger" type="submit" aria-label="Supprimer">×</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

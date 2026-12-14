import Link from "next/link";
import { db } from "@/lib/db";
import { utilisateurCourant } from "@/lib/auth";
import { bilanPeriode, bornesMois, soldeAu } from "@/lib/compta";
import { anneePastorale } from "@/lib/catechese";
import { COULEURS, jourLiturgique, LIBELLE_TEMPS, lienLectures } from "@/lib/liturgie";
import { dateCourte, dateLongue, fcfa, heure, jourUtc, MOIS, SACREMENTS } from "@/lib/format";
import { occurrences, sansDoublon } from "@/lib/rencontres";

export const metadata = { title: "Tableau de bord du curé" };

function Tuile({ href, libelle, valeur, alerte }: { href: string; libelle: string; valeur: number | string; alerte?: boolean }) {
  return (
    <Link href={href} className="carte tuile" style={{ textDecoration: "none", color: "inherit", ...(alerte ? { borderColor: "var(--ambre)" } : {}) }}>
      <span className="muted petit">{libelle}</span>
      <span className="valeur">{valeur}</span>
    </Link>
  );
}

export default async function TableauCure() {
  const u = await utilisateurCourant();
  const maintenant = new Date();
  const aujourdhui = jourUtc();
  const demain = new Date(aujourdhui.getTime() + 864e5);
  const dans7 = new Date(aujourdhui.getTime() + 7 * 864e5);
  const dans14 = new Date(aujourdhui.getTime() + 14 * 864e5);
  const il_y_a_30 = new Date(aujourdhui.getTime() - 30 * 864e5);
  const annee = aujourdhui.getUTCFullYear();
  const lit = jourLiturgique(aujourdhui);
  const moisCourant = aujourdhui.getUTCMonth() + 1;
  const six = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(annee, moisCourant - 1 - (5 - i), 1));
    return { annee: d.getUTCFullYear(), mois: d.getUTCMonth() + 1 };
  });

  const [
    aValider, messesDuJour, intentionsPriere, resaAttente, adhesions, rdv, visitesPrevues, malades,
    actesAnnee, catechumenes, admis, nbFamilles, nbParoissiens, nbComptes, nbAbonnes, evenements, datees,
    caisse, bilans, rencontres,
  ] = await Promise.all([
    db.demandeMesse.count({ where: { statut: "PAYEE" } }),
    db.demandeMesse.findMany({ where: { dateSouhaitee: aujourdhui, statut: { in: ["PAYEE", "VALIDEE"] } }, include: { type: true }, orderBy: { heure: "asc" } }),
    db.intentionPriere.count({ where: { prieeLe: null } }),
    db.reservation.count({ where: { statut: "EN_ATTENTE", fin: { gt: maintenant } } }),
    db.membreMouvement.count({ where: { enAttente: true } }),
    db.creneauRendezVous.findMany({ where: { reserveParId: { not: null }, annule: false, debut: { gte: maintenant, lt: dans7 } }, include: { reservePar: true }, orderBy: { debut: "asc" } }),
    db.visiteMalade.findMany({ where: { faite: false, date: { gte: aujourdhui, lt: dans14 } }, include: { malade: true }, orderBy: { date: "asc" } }),
    db.malade.findMany({ where: { actif: true }, include: { visites: { where: { faite: true }, orderBy: { date: "desc" }, take: 1 }, ceb: true } }),
    db.acteSacrement.groupBy({ by: ["type"], where: { dateCelebration: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) } }, _count: true }),
    db.inscriptionCatechese.count({ where: { groupe: { anneePastorale: anneePastorale(aujourdhui) }, statut: { not: "ABANDON" } } }),
    db.inscriptionCatechese.count({ where: { groupe: { anneePastorale: anneePastorale(aujourdhui) }, statut: "ADMIS" } }),
    db.famille.count(),
    db.paroissien.count(),
    db.utilisateur.count(),
    db.abonnementPush.count(),
    db.evenement.findMany({ where: { debut: { gte: aujourdhui, lt: dans14 } }, orderBy: { debut: "asc" }, take: 8 }),
    db.activiteMouvement.findMany({ where: { date: { gte: aujourdhui, lt: dans7 } }, include: { mouvement: true }, orderBy: { date: "asc" }, take: 8 }),
    soldeAu(demain),
    Promise.all(six.map(async (m) => {
      const { debut, fin } = bornesMois(m.annee, m.mois);
      return { ...m, b: await bilanPeriode(debut, fin) };
    })),
    db.rencontreMouvement.findMany({ where: { mouvement: { actif: true } }, include: { mouvement: true } }),
  ]);
  const activites = [...datees, ...sansDoublon(occurrences(rencontres, maintenant, dans7), datees).map((o) => ({ ...o, id: o.cle }))].slice(0, 12);
  const sansVisite = malades
    .filter((m) => !m.visites[0] || m.visites[0].date < il_y_a_30)
    .sort((a, b) => (a.visites[0]?.date.getTime() ?? 0) - (b.visites[0]?.date.getTime() ?? 0));
  const ceMois = bilans[bilans.length - 1].b;
  const nbActes = (t: string) => actesAnnee.find((a) => a.type === t)?._count ?? 0;
  const couleur = COULEURS[lit.couleur];

  return (
    <>
      <h1>Bonjour{u?.prenoms ? ` ${u.prenoms.split(" ")[0]}` : ""}</h1>

      <section className="carte" style={{ borderTop: `6px solid ${couleur.hex}` }}>
        <div className="rangee" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div className="pile">
            <span className="muted petit" style={{ textTransform: "capitalize" }}>{dateLongue(aujourdhui)}</span>
            <strong style={{ fontSize: 20 }}>{lit.nom}</strong>
            <span className="muted petit">{LIBELLE_TEMPS[lit.temps]} · {lit.semaine} · année {lit.anneeDominicale}, année {lit.anneeFeriale} · couleur {couleur.libelle.toLowerCase()}</span>
          </div>
          <a className="btn btn-second btn-petit" href={lienLectures(aujourdhui)} target="_blank" rel="noopener noreferrer">Lectures du jour (AELF)</a>
        </div>
      </section>

      <h2>À traiter</h2>
      <div className="grille-tuiles">
        <Tuile href="/admin/demandes" libelle="Messes à valider" valeur={aValider} alerte={aValider > 0} />
        <Tuile href="/admin/priere" libelle="Intentions de prière à porter" valeur={intentionsPriere} alerte={intentionsPriere > 0} />
        <Tuile href="/admin/malades" libelle="Malades non visités depuis 30 jours" valeur={sansVisite.length} alerte={sansVisite.length > 0} />
        <Tuile href="/admin/reservations" libelle="Réservations à confirmer" valeur={resaAttente} alerte={resaAttente > 0} />
        <Tuile href="/admin/mouvements" libelle="Adhésions aux mouvements" valeur={adhesions} alerte={adhesions > 0} />
      </div>

      <div className="grille">
        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Intentions de messe d&apos;aujourd&apos;hui ({messesDuJour.length})</h2><Link href="/admin/demandes?vue=du-jour">Imprimer</Link></div>
          {messesDuJour.length === 0 && <p className="muted">Aucune intention pour aujourd&apos;hui.</p>}
          {messesDuJour.map((d) => (
            <div className="ligne" key={d.id}>
              <div className="pile"><span>{d.intention}</span><span className="muted petit">{d.demandeur} · {d.type.nom}</span></div>
              <span className="muted">{d.heure ?? ""}</span>
            </div>
          ))}
        </section>

        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Rendez-vous de la semaine</h2><Link href="/admin/rendez-vous">Gérer</Link></div>
          {rdv.length === 0 && <p className="muted">Aucun rendez-vous pris.</p>}
          {rdv.map((r) => (
            <div className="ligne" key={r.id}>
              <div className="pile">
                <span style={{ textTransform: "capitalize" }}>{dateCourte(r.debut)} · {heure(r.debut)}</span>
                <span className="muted petit">{r.reservePar ? `${r.reservePar.prenoms} ${r.reservePar.nom} · ${r.reservePar.telephone}` : ""}{r.motif ? ` · ${r.motif}` : ""}</span>
              </div>
              <span className="muted petit">{r.pretre}</span>
            </div>
          ))}
        </section>

        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Malades</h2><Link href="/admin/malades">Liste complète</Link></div>
          {visitesPrevues.length > 0 && <p className="petit" style={{ fontWeight: 600, margin: "4px 0" }}>Visites prévues</p>}
          {visitesPrevues.map((v) => (
            <div className="ligne" key={v.id}>
              <span>{v.malade.prenoms} {v.malade.nom}<span className="muted petit">{v.malade.quartier ? ` · ${v.malade.quartier}` : ""}</span></span>
              <span className="muted">{dateCourte(v.date)}{v.visiteur ? ` · ${v.visiteur}` : ""}</span>
            </div>
          ))}
          {sansVisite.length > 0 && <p className="petit" style={{ fontWeight: 600, margin: "8px 0 4px" }}>À visiter en priorité</p>}
          {sansVisite.slice(0, 6).map((m) => (
            <div className="ligne" key={m.id}>
              <span>{m.prenoms} {m.nom}<span className="muted petit">{m.ceb ? ` · ${m.ceb.nom}` : ""}{m.lieu ? ` · ${m.lieu}` : ""}</span></span>
              <span className="muted petit">{m.visites[0] ? `dernière visite ${dateCourte(m.visites[0].date)}` : "jamais visité"}</span>
            </div>
          ))}
          {visitesPrevues.length === 0 && sansVisite.length === 0 && <p className="muted">Tous les malades ont été visités ce mois-ci.</p>}
        </section>

        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Agenda des 14 prochains jours</h2><Link href="/admin/programme">Programme</Link></div>
          {evenements.length + activites.length === 0 && <p className="muted">Rien d&apos;inscrit au programme.</p>}
          {[
            ...evenements.map((e) => ({ id: e.id, date: e.debut, titre: e.titre, detail: e.lieu ?? "" })),
            ...activites.map((a) => ({ id: a.id, date: a.date, titre: a.titre, detail: a.mouvement.nom })),
          ]
            .sort((a, b) => a.date.getTime() - b.date.getTime())
            .map((e) => (
              <div className="ligne" key={e.id}>
                <div className="pile"><span>{e.titre}</span>{e.detail && <span className="muted petit">{e.detail}</span>}</div>
                <span className="muted">{dateCourte(e.date)}</span>
              </div>
            ))}
        </section>
      </div>

      <h2>La paroisse en chiffres</h2>
      <div className="grille">
        <section className="carte">
          <h3 style={{ marginTop: 0 }}>Sacrements célébrés en {annee}</h3>
          {SACREMENTS.map((s) => (
            <div className="ligne" key={s.type}><Link href={`/admin/sacrements?registre=${s.slug}`}>{s.registre}</Link><strong>{nbActes(s.type)}</strong></div>
          ))}
        </section>
        <section className="carte">
          <h3 style={{ marginTop: 0 }}>Communauté</h3>
          <div className="ligne"><span>Familles enregistrées</span><strong>{nbFamilles}</strong></div>
          <div className="ligne"><span>Paroissiens dans le fichier</span><strong>{nbParoissiens}</strong></div>
          <div className="ligne"><span>Comptes dans l&apos;application</span><strong>{nbComptes}</strong></div>
          <div className="ligne"><span>Appareils recevant les annonces</span><strong>{nbAbonnes}</strong></div>
          <div className="ligne"><span>Catéchumènes {anneePastorale(aujourdhui)}</span><strong>{catechumenes}</strong></div>
          <div className="ligne"><span>dont admis aux sacrements</span><strong>{admis}</strong></div>
          <div className="ligne"><span>Malades suivis</span><strong>{malades.length}</strong></div>
        </section>
        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h3 style={{ margin: 0 }}>Finances</h3><Link href="/admin/comptabilite">Comptabilité</Link></div>
          <div className="ligne"><span>En caisse aujourd&apos;hui</span><strong>{fcfa(caisse)}</strong></div>
          <div className="ligne"><span>Reste à reverser au diocèse ({MOIS[moisCourant - 1].toLowerCase()})</span><strong style={{ whiteSpace: "nowrap" }}>{fcfa(Math.max(0, ceMois.totalDu - ceMois.dejaReverse))}</strong></div>
          <table style={{ marginTop: 8 }}>
            <thead><tr><th>Mois</th><th style={{ textAlign: "right" }}>Recettes</th><th style={{ textAlign: "right" }}>Dépenses</th></tr></thead>
            <tbody>
              {[...bilans].reverse().map((m) => (
                <tr key={`${m.annee}-${m.mois}`}>
                  <td><Link href={`/admin/comptabilite?annee=${m.annee}&mois=${m.mois}`}>{MOIS[m.mois - 1]}</Link></td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap", padding: "8px 6px" }}>{fcfa(m.b.totalRecettes)}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap", padding: "8px 6px" }}>{fcfa(m.b.totalDepenses)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { classeStatut, dateCourte, dateLongue, fcfa, jourUtc, LIBELLE_STATUT, LIBELLE_TOUR } from "@/lib/format";

export default async function TableauDeBord() {
  // Un prêtre sans rôle de secrétariat arrive directement sur son tableau de bord.
  if (!aUnRole(await utilisateurCourant(), ROLES_GESTION)) redirect("/admin/cure");
  const aujourdhui = jourUtc();
  const debutMois = new Date(Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth(), 1));
  const dans7 = new Date(aujourdhui.getTime() + 7 * 86400000);
  const [aValider, offrandes, inscrits, cebs, recentes, tours, intentionsDuJour, nbActes, contributions] = await Promise.all([
    db.demandeMesse.count({ where: { statut: "PAYEE" } }),
    db.demandeMesse.aggregate({ _sum: { montant: true }, where: { payeeLe: { gte: debutMois }, statut: { not: "ANNULEE" } } }),
    db.utilisateur.count(),
    db.ceb.count({ where: { actif: true } }),
    db.demandeMesse.findMany({ where: { statut: { not: "EN_ATTENTE_PAIEMENT" } }, orderBy: { creeLe: "desc" }, take: 5 }),
    db.tourPlanning.findMany({ where: { date: { gte: aujourdhui, lt: dans7 } }, include: { ceb: true }, orderBy: { date: "asc" } }),
    db.demandeMesse.count({ where: { dateSouhaitee: aujourdhui, statut: { in: ["VALIDEE", "PAYEE"] } } }),
    db.acteSacrement.count(),
    db.contribution.aggregate({ _sum: { montant: true }, where: { annee: aujourdhui.getUTCFullYear(), statut: "PAYEE" } }),
  ]);
  const derniere = (await getParametres()).derniereSauvegarde;
  const [extraitsAPreparer, mariagesEnCours, funeraillesAOrganiser] = await Promise.all([
    db.demandeExtrait.count({ where: { statut: "A_PREPARER" } }),
    db.dossierMariage.count({ where: { statut: { notIn: ["CELEBRE", "ANNULE"] } } }),
    db.dossierFunerailles.count({ where: { statut: "DEMANDE" } }),
  ]);
  const sauvegardeEnRetard = !derniere || derniere.getTime() < Date.now() - 7 * 864e5;
  const mois = new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(aujourdhui);

  return (
    <>
      <h1>Tableau de bord</h1>
      {sauvegardeEnRetard && (
        <p className="alerte alerte-info rangee" style={{ justifyContent: "space-between", marginBottom: 20 }}>
          <span>{derniere ? "La dernière sauvegarde des données date de plus d'une semaine." : "Aucune sauvegarde des données n'a encore été faite."}</span>
          <Link href="/admin/sauvegarde" className="btn btn-petit">Faire la sauvegarde</Link>
        </p>
      )}
      <div className="grille-tuiles">
        <Link href="/admin/demandes" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Messes à valider</span><span className="valeur">{aValider}</span>
        </Link>
        <Link href="/admin/demandes?vue=du-jour" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Intentions du jour</span><span className="valeur">{intentionsDuJour}</span>
        </Link>
        <Link href="/admin/extraits" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Extraits à préparer</span><span className="valeur">{extraitsAPreparer}</span>
        </Link>
        <Link href="/admin/funerailles" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Funérailles à organiser</span><span className="valeur">{funeraillesAOrganiser}</span>
        </Link>
        <Link href="/admin/mariages" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Dossiers de mariage en cours</span><span className="valeur">{mariagesEnCours}</span>
        </Link>
        <div className="carte tuile"><span className="muted petit">Offrandes de messe en {mois}</span><span className="valeur">{fcfa(offrandes._sum.montant ?? 0)}</span></div>
        <Link href="/admin/contributions" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Dîme et denier {aujourdhui.getUTCFullYear()}</span><span className="valeur">{fcfa(contributions._sum.montant ?? 0)}</span>
        </Link>
        <Link href="/admin/sacrements" className="carte tuile" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="muted petit">Actes dans les registres</span><span className="valeur">{nbActes}</span>
        </Link>
        <div className="carte tuile"><span className="muted petit">Comptes inscrits</span><span className="valeur">{inscrits}</span></div>
        <div className="carte tuile"><span className="muted petit">CEB actives</span><span className="valeur">{cebs}</span></div>
      </div>
      <div className="grille">
        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Demandes récentes</h2><Link href="/admin/demandes?vue=toutes">Tout voir</Link></div>
          {recentes.length === 0 && <p className="muted">Aucune demande pour l&apos;instant.</p>}
          {recentes.map((d) => (
            <div className="ligne" key={d.id}>
              <div className="pile"><span style={{ fontWeight: 500 }}>{d.intention}</span><span className="muted petit">{d.demandeur} · {dateCourte(d.dateSouhaitee)}</span></div>
              <span className={classeStatut(d.statut)}>{LIBELLE_STATUT[d.statut]}</span>
            </div>
          ))}
        </section>
        <section className="carte">
          <div className="rangee" style={{ justifyContent: "space-between" }}><h2>Les 7 prochains jours</h2><Link href="/admin/plannings">Plannings</Link></div>
          {tours.length === 0 && <p className="muted">Rien de planifié. Générez le planning du mois.</p>}
          {tours.map((t) => (
            <div className="ligne" key={t.id}>
              <span className="muted">{LIBELLE_TOUR[t.type]} · {dateLongue(t.date)}</span><span style={{ fontWeight: 500 }}>{t.ceb.nom}</span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

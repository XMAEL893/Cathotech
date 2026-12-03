import Link from "next/link";
import { BoutonNotifications } from "@/components/BoutonNotifications";
import { MesResponsabilites } from "@/components/MesResponsabilites";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { classeStatut, dateCourte, dateLongue, heure, jourUtc, LIBELLE_STATUT, LIBELLE_TOUR } from "@/lib/format";
import { COULEURS, jourLiturgique, LIBELLE_TEMPS, lienLectures } from "@/lib/liturgie";

export const dynamic = "force-dynamic";

export default async function Accueil() {
  const aujourdhui = jourUtc();
  const dans7 = new Date(aujourdhui.getTime() + 7 * 86400000);
  const [p, u, tours, annonces, activites, evenements] = await Promise.all([
    getParametres(),
    utilisateurCourant(),
    db.tourPlanning.findMany({
      where: { date: { gte: aujourdhui, lt: dans7 } },
      include: { ceb: true },
      orderBy: { date: "asc" },
    }),
    db.annonce.findMany({
      where: { OR: [{ expireLe: null }, { expireLe: { gte: new Date() } }] },
      orderBy: { publieLe: "desc" },
      take: 5,
    }),
    db.activiteMouvement.findMany({
      where: { date: { gte: aujourdhui, lt: dans7 } },
      include: { mouvement: true },
      orderBy: { date: "asc" },
      take: 5,
    }),
    db.evenement.findMany({ where: { debut: { gte: aujourdhui, lt: dans7 } }, orderBy: { debut: "asc" }, take: 5 }),
  ]);
  const liturgie = jourLiturgique(aujourdhui);
  const mesDemandes = u
    ? await db.demandeMesse.findMany({
        where: { utilisateurId: u.id, statut: { not: "ANNULEE" } },
        include: { type: true },
        orderBy: { creeLe: "desc" },
        take: 3,
      })
    : [];
  const nettoyage = tours.find((t) => t.type === "NETTOYAGE");
  const repas = tours.find((t) => t.type === "REPAS_PRETRES" && t.date.getTime() === aujourdhui.getTime()) ?? tours.find((t) => t.type === "REPAS_PRETRES");

  return (
    <main className="page">
      <div className="pile">
        <h1>{u ? `Bonjour, ${u.prenoms.split(" ")[0]}` : "Bienvenue"}</h1>
        <p className="muted">Que la paix du Christ soit avec vous.</p>
      </div>

      <section className="carte" style={{ borderTop: `6px solid ${COULEURS[liturgie.couleur].hex}` }}>
        <span className="muted petit">Aujourd&apos;hui · {LIBELLE_TEMPS[liturgie.temps]} · couleur {COULEURS[liturgie.couleur].libelle.toLowerCase()}</span>
        <strong style={{ fontSize: 17 }}>{liturgie.nom}</strong>
        <div className="rangee petit">
          <a href={lienLectures(aujourdhui)} target="_blank" rel="noopener noreferrer">Lectures du jour</a>
          <Link href="/agenda">Calendrier et programme</Link>
        </div>
      </section>

      {aUnRole(u, ROLES_EQUIPE) && (
        <Link href="/admin" className="btn btn-second">Ouvrir l&apos;espace secrétariat</Link>
      )}

      <div className="grille">
        <MesResponsabilites u={u} />
        <section className="carte">
          <h2>Demander une messe</h2>
          <p className="muted">Pour un défunt, une action de grâce ou une intention particulière. Paiement de l&apos;offrande par Mobile Money.</p>
          <Link href="/messe" className="btn">Faire une demande</Link>
        </section>

        {u && (
          <section className="carte">
            <h2>Mes demandes</h2>
            {mesDemandes.length === 0 && <p className="muted">Aucune demande pour l&apos;instant.</p>}
            {mesDemandes.map((d) => (
              <div className="ligne" key={d.id}>
                <div className="pile">
                  <span style={{ fontWeight: 500 }}>{d.intention}</span>
                  <span className="muted petit">{d.type.nom} · {dateCourte(d.dateSouhaitee)}</span>
                </div>
                <span className={classeStatut(d.statut)}>{LIBELLE_STATUT[d.statut]}</span>
              </div>
            ))}
            {mesDemandes.length > 0 && <Link href="/mes-demandes" className="petit">Tout voir</Link>}
          </section>
        )}

        <section className="carte">
          <h2>Cette semaine</h2>
          <div className="pile">
            <span className="muted petit">{LIBELLE_TOUR.NETTOYAGE}</span>
            <span style={{ fontWeight: 500 }}>{nettoyage ? `${nettoyage.ceb.nom} · ${dateLongue(nettoyage.date)}` : "Pas encore planifié"}</span>
          </div>
          <div className="pile">
            <span className="muted petit">{LIBELLE_TOUR.REPAS_PRETRES}</span>
            <span style={{ fontWeight: 500 }}>{repas ? `${repas.ceb.nom} · ${dateLongue(repas.date)}` : "Pas encore planifié"}</span>
          </div>
          {evenements.map((e) => (
            <div className="pile" key={e.id}>
              <span className="muted petit">Programme de l&apos;église</span>
              <span style={{ fontWeight: 500 }}>{e.titre} · {dateCourte(e.debut)} à {heure(e.debut)}{e.lieu ? ` · ${e.lieu}` : ""}</span>
            </div>
          ))}
          {activites.map((a) => (
            <div className="pile" key={a.id}>
              <span className="muted petit">{a.mouvement.nom}</span>
              <span style={{ fontWeight: 500 }}>{a.titre} · {dateCourte(a.date)}{a.lieu ? ` · ${a.lieu}` : ""}</span>
            </div>
          ))}
          <Link href="/plannings" className="petit">Voir tous les plannings</Link>
        </section>

        <section className="carte">
          <h2>Prière et rendez-vous</h2>
          <p className="muted">Confiez une intention de prière ou prenez rendez-vous avec un prêtre (confession, conseil, préparation au mariage…).</p>
          <div className="rangee">
            <Link href="/priere" className="btn btn-second">Intention de prière</Link>
            <Link href="/rendez-vous" className="btn btn-second">Rendez-vous</Link>
          </div>
        </section>

        <section className="carte">
          <h2>Salles et matériel</h2>
          <p className="muted">Réservez une salle paroissiale, des chaises, des bâches ou la sonorisation pour vos réunions et vos fêtes.</p>
          <Link href="/reservations" className="btn btn-second" style={{ alignSelf: "flex-start" }}>Réserver</Link>
        </section>

        <section className="carte">
          <h2>Catéchèse</h2>
          <p className="muted">Inscrivez vos enfants au catéchisme et suivez leur présence et leur préparation aux sacrements.</p>
          <Link href="/catechese" className="btn btn-second">Inscriptions au catéchisme</Link>
        </section>

        <section className="carte">
          <h2>Mouvements et chorales</h2>
          <p className="muted">Découvrez les mouvements de la paroisse et demandez à en devenir membre.</p>
          <Link href="/mouvements" className="btn btn-second">Voir les mouvements</Link>
        </section>

        <section className="carte">
          <h2>Un malade à visiter ?</h2>
          <p className="muted">Signalez une personne malade ou âgée qui souhaite la visite d&apos;un prêtre, la communion ou l&apos;onction.</p>
          <Link href="/signaler-malade" className="btn btn-second">Signaler un malade</Link>
        </section>

        <section className="carte">
          <h2>Dîme et denier du culte</h2>
          <p className="muted">Soutenez la vie de la paroisse. Paiement par Mobile Money, reçu immédiat.</p>
          <div className="rangee">
            <Link href="/offrandes" className="btn">Donner ma dîme</Link>
            <Link href="/offrandes?type=denier" className="btn btn-second">Denier du culte</Link>
          </div>
        </section>

        <section className="carte">
          <h2>Horaires des messes</h2>
          <p style={{ whiteSpace: "pre-line" }}>{p.horaires}</p>
        </section>

        <section className="carte">
          <h2>Annonces</h2>
          {annonces.length === 0 && <p className="muted">Aucune annonce en ce moment.</p>}
          {annonces.map((a) => (
            <div className="pile" key={a.id} style={{ paddingTop: 6 }}>
              <span style={{ fontWeight: 600 }}>{a.titre}</span>
              <span style={{ whiteSpace: "pre-line" }}>{a.contenu}</span>
            </div>
          ))}
          <BoutonNotifications />
        </section>
      </div>
    </main>
  );
}

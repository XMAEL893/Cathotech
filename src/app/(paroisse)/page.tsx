import Link from "next/link";
import { BoutonNotifications } from "@/components/BoutonNotifications";
import { MesResponsabilites } from "@/components/MesResponsabilites";
import { db, getParametres } from "@/lib/db";
import { campagnesAvecTotaux } from "@/lib/campagnes";
import { BarreCampagne } from "@/components/BarreCampagne";
import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { classeStatut, dateCourte, dateLongue, heure, jourUtc, LIBELLE_STATUT, LIBELLE_TOUR } from "@/lib/format";
import { COULEURS, jourLiturgique, LIBELLE_TEMPS, lienLectures } from "@/lib/liturgie";
import { Calendrier, Cloche, Coeur, Croix, Horloge, Liste, Livre, Mains, Musique, Porte, Soin } from "@/components/Icones";

export const dynamic = "force-dynamic";

export default async function Accueil({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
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
  const campagnes = await campagnesAvecTotaux({ active: true });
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

  const couleur = COULEURS[liturgie.couleur];
  const services = [
    { href: "/messe", libelle: "Demander une messe", icone: <Croix taille={24} />, or: true },
    { href: "/offrandes", libelle: "Dîme et denier", icone: <Coeur taille={24} />, or: true },
    { href: "/priere", libelle: "Intention de prière", icone: <Mains taille={24} /> },
    { href: "/extraits", libelle: "Extrait d'acte", icone: <Liste taille={24} /> },
    { href: "/mariage", libelle: "Préparer son mariage", icone: <Coeur taille={24} /> },
    { href: "/rendez-vous", libelle: "Voir un prêtre", icone: <Horloge taille={24} /> },
    { href: "/agenda", libelle: "Agenda liturgique", icone: <Calendrier taille={24} /> },
    { href: "/catechese", libelle: "Catéchèse", icone: <Livre taille={24} /> },
    { href: "/service", libelle: "Service de messe", icone: <Cloche taille={24} /> },
    { href: "/mouvements", libelle: "Mouvements et chorales", icone: <Musique taille={24} /> },
    { href: "/reservations", libelle: "Salles et matériel", icone: <Porte taille={24} /> },
    { href: "/signaler-malade", libelle: "Signaler un malade", icone: <Soin taille={24} /> },
    { href: "/plannings", libelle: "Plannings des CEB", icone: <Liste taille={24} /> },
  ];
  const semaine = [
    ...(nettoyage ? [{ id: nettoyage.id, date: nettoyage.date, titre: LIBELLE_TOUR.NETTOYAGE, detail: nettoyage.ceb.nom }] : []),
    ...(repas ? [{ id: repas.id, date: repas.date, titre: LIBELLE_TOUR.REPAS_PRETRES, detail: repas.ceb.nom }] : []),
    ...evenements.map((e) => ({ id: e.id, date: e.debut, titre: e.titre, detail: [heure(e.debut), e.lieu].filter(Boolean).join(" · ") })),
    ...activites.map((a) => ({ id: a.id, date: a.date, titre: a.titre, detail: [a.mouvement.nom, a.lieu].filter(Boolean).join(" · ") })),
  ].sort((x, y) => x.date.getTime() - y.date.getTime());
  const jourCourt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });

  return (
    <main className="page">
      {ok && <p className="alerte alerte-ok" role="status" style={{ marginBottom: 16 }}>{ok}</p>}
      <section className="hero">
        <div className="pile" style={{ gap: 4 }}>
          <h1>{u ? `Bonjour, ${u.prenoms.split(" ")[0]}` : "Bienvenue"}</h1>
          <p className="sous-titre">Que la paix du Christ soit avec vous.</p>
        </div>
        <div className="jour-liturgique">
          <span className="disque" style={{ background: couleur.hex }} title={`Couleur liturgique : ${couleur.libelle}`} />
          <div className="pile">
            <span className="petit" style={{ opacity: 0.75 }}>{dateLongue(aujourdhui).replace(/^./, (c) => c.toUpperCase())} · {LIBELLE_TEMPS[liturgie.temps].replace(/^./, (c) => c.toLowerCase())}</span>
            <strong>{liturgie.nom}</strong>
            <div className="liens">
              <a href={lienLectures(aujourdhui)} target="_blank" rel="noopener noreferrer">Lectures du jour →</a>
              <Link href="/agenda">Calendrier →</Link>
            </div>
          </div>
        </div>
        {aUnRole(u, ROLES_EQUIPE) && (
          <Link href="/admin" className="btn btn-or" style={{ alignSelf: "flex-start", position: "relative" }}>Ouvrir l&apos;espace secrétariat</Link>
        )}
      </section>

      <nav className="services" aria-label="Services de la paroisse">
        {services.map((s) => (
          <Link key={s.href} href={s.href} className={`service${s.or ? " or" : ""}`}>
            <span className="icone">{s.icone}</span>
            {s.libelle}
          </Link>
        ))}
      </nav>

      <MesResponsabilites u={u} />

      {campagnes.slice(0, 2).map((c) => (
        <section className="carte pile" key={c.id} style={{ marginBottom: 18 }}>
          <div className="titre-section" style={{ marginTop: 0 }}><h2>{c.titre}</h2><Link href="/dons">Toutes les campagnes</Link></div>
          {c.description && <p className="muted" style={{ margin: 0 }}>{c.description.length > 160 ? `${c.description.slice(0, 160)}…` : c.description}</p>}
          <BarreCampagne recu={c.recu} objectif={c.objectif} pourcent={c.pourcent} dons={c.dons} />
          <Link href={`/dons#${c.id}`} className="btn btn-or" style={{ alignSelf: "flex-start" }}>Je participe</Link>
        </section>
      ))}

      <div className="grille">
        {u && (
          <section className="carte">
            <div className="titre-section" style={{ marginTop: 0 }}><h2>Mes demandes de messe</h2>{mesDemandes.length > 0 && <Link href="/mes-demandes">Tout voir</Link>}</div>
            {mesDemandes.length === 0 && (
              <>
                <p className="muted">Aucune demande pour l&apos;instant.</p>
                <Link href="/messe" className="btn" style={{ alignSelf: "flex-start" }}>Demander une messe</Link>
              </>
            )}
            {mesDemandes.map((d) => (
              <div className="ligne" key={d.id}>
                <div className="pile">
                  <span style={{ fontWeight: 500 }}>{d.intention}</span>
                  <span className="muted petit">{d.type.nom} · {dateCourte(d.dateSouhaitee)}</span>
                </div>
                <span className={classeStatut(d.statut)}>{LIBELLE_STATUT[d.statut]}</span>
              </div>
            ))}
          </section>
        )}

        <section className="carte">
          <div className="titre-section" style={{ marginTop: 0 }}><h2>Cette semaine</h2><Link href="/plannings">Plannings</Link></div>
          {semaine.length === 0 && <p className="muted">Rien d&apos;inscrit au programme cette semaine.</p>}
          {semaine.map((e) => (
            <div className="evenement" key={e.id}>
              <span className="date"><small>{jourCourt.format(e.date).replace(".", "")}</small><b>{e.date.getUTCDate()}</b></span>
              <div className="pile">
                <span style={{ fontWeight: 600 }}>{e.titre}</span>
                {e.detail && <span className="muted petit">{e.detail}</span>}
              </div>
            </div>
          ))}
        </section>

        <section className="carte">
          <h2>Annonces</h2>
          {annonces.length === 0 && <p className="muted">Aucune annonce en ce moment.</p>}
          {annonces.map((a) => (
            <div className="pile" key={a.id} style={{ paddingTop: 10, borderTop: "1px solid var(--ligne)" }}>
              <span style={{ fontWeight: 600 }}>{a.titre}</span>
              <span style={{ whiteSpace: "pre-line" }} className="muted">{a.contenu}</span>
            </div>
          ))}
          <BoutonNotifications />
        </section>

        <section className="carte">
          <h2>Horaires des messes</h2>
          <p style={{ whiteSpace: "pre-line" }}>{p.horaires}</p>
        </section>
      </div>
    </main>
  );
}

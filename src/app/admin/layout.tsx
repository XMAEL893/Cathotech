import Link from "next/link";
import { getParametres } from "@/lib/db";
import { aUnRole, exigerRole, ROLES_EQUIPE } from "@/lib/auth";
import { seDeconnecter } from "@/app/actions/auth";
import { MenuAdmin, type Rubrique } from "@/components/MenuAdmin";
import { Croix } from "@/components/Icones";

export const metadata = { title: "Espace secrétariat" };
export const dynamic = "force-dynamic";

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const u = await exigerRole(ROLES_EQUIPE);
  const p = await getParametres();
  const gestion = aUnRole(u, ["ADMIN", "SECRETARIAT"]);
  const rubriques: Rubrique[] = [
    { titre: "Accueil", liens: [
      { href: "/admin", libelle: "Tableau de bord", exact: true },
      { href: "/admin/cure", libelle: "Tableau de bord du curé" },
      { href: "/admin/rapport-annuel", libelle: "Rapport annuel" },
    ] },
    { titre: "Messes et prière", liens: [
      { href: "/admin/demandes", libelle: "Demandes de messe" },
      { href: "/admin/service-messe", libelle: "Service de messe" },
      { href: "/admin/priere", libelle: "Intentions de prière" },
      { href: "/admin/programme", libelle: "Programme de l'église" },
    ] },
    { titre: "Sacrements", liens: [
      { href: "/admin/sacrements", libelle: "Registres des sacrements" },
      { href: "/admin/extraits", libelle: "Demandes d'extraits" },
      { href: "/admin/mariages", libelle: "Dossiers de mariage" },
      { href: "/admin/funerailles", libelle: "Funérailles" },
    ] },
    { titre: "Pastorale", liens: [
      { href: "/admin/catechese", libelle: "Catéchèse" },
      { href: "/admin/rendez-vous", libelle: "Rendez-vous" },
      { href: "/admin/malades", libelle: "Malades à visiter" },
    ] },
    { titre: "Communauté", liens: [
      { href: "/admin/paroissiens", libelle: "Familles et paroissiens" },
      { href: "/admin/annuaire", libelle: "Annuaire des responsables" },
      { href: "/admin/mouvements", libelle: "Mouvements et chorales" },
      { href: "/admin/plannings", libelle: "Plannings des CEB" },
      { href: "/admin/annonces", libelle: "Annonces et notifications" },
    ] },
    { titre: "Finances", liens: [
      { href: "/admin/contributions", libelle: "Dîme et denier du culte" },
      { href: "/admin/campagnes", libelle: "Campagnes de dons" },
      { href: "/admin/redevances", libelle: "Contributions des mouvements" },
      { href: "/admin/comptabilite", libelle: "Comptabilité" },
    ] },
    { titre: "Biens et salles", liens: [
      { href: "/admin/reservations", libelle: "Salles et matériel" },
      { href: "/admin/locations", libelle: "Magasins et locaux loués" },
      { href: "/admin/inventaire", libelle: "Inventaire des biens" },
    ] },
    { titre: "Réglages", liens: [
      ...(gestion ? [{ href: "/admin/parametres", libelle: "Paramètres" }, { href: "/admin/sauvegarde", libelle: "Sauvegarde des données" }] : []),
      { href: "/admin/compte", libelle: "Mon compte" },
    ] },
  ];
  return (
    <div className="admin">
      <nav className="admin-menu" aria-label="Menu du secrétariat">
        <Link href="/" className="marque" style={{ padding: "0 8px 16px", minHeight: 0 }}>
          <Croix />
          <span>
            <strong style={{ display: "block", fontSize: 16 }}>CATHOTech</strong>
            <span style={{ fontSize: 12 }}>{p.nomParoisse}</span>
          </span>
        </Link>
        <MenuAdmin
          rubriques={rubriques}
          pied={
            <>
              <Link href="/">Voir l&apos;application</Link>
              <form action={seDeconnecter}><button type="submit">Se déconnecter</button></form>
            </>
          }
        />
      </nav>
      <main className="admin-contenu">{children}</main>
    </div>
  );
}

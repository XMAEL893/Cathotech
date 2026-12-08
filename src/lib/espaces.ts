/**
 * Les pages de l'espace secrétariat, rangées par rubrique.
 * Un compte peut recevoir un accès limité à certaines d'entre elles (« espaces ») :
 * il ne voit alors que ses pages, comme un écran dédié (ex. le bureau de la catéchèse).
 */
export type LienMenu = { href: string; libelle: string; exact?: boolean };
export type Rubrique = { titre: string; liens: LienMenu[] };

export const RUBRIQUES_ADMIN: Rubrique[] = [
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
];

/** Pages que l'on peut confier à un compte à accès limité (le tableau de bord général et les réglages restent réservés). */
export const ESPACES: string[] = RUBRIQUES_ADMIN.flatMap((r) => r.liens.map((l) => l.href)).filter((h) => h !== "/admin");

/** Toujours ouvert à un compte à accès limité : changer son mot de passe. */
const TOUJOURS = ["/admin/compte"];

export function libelleEspace(href: string) {
  return RUBRIQUES_ADMIN.flatMap((r) => r.liens).find((l) => l.href === href)?.libelle ?? href;
}

export function cheminDansEspaces(espaces: string[], chemin: string) {
  return [...espaces.filter((e) => ESPACES.includes(e)), ...TOUJOURS].some((e) => chemin === e || chemin.startsWith(e + "/"));
}

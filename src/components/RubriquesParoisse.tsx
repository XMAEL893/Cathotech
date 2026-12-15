import { Calendrier, Cloche, Coeur, Croix, Groupe, Horloge, Liste, Livre, Mains, Musique, Porte, Soin } from "@/components/Icones";

export type ServiceParoisse = { href: string; libelle: string; icone: React.ReactNode; or?: boolean };

/** Les services proposés aux paroissiens, rangés par rubrique (accueil et menu « Plus »). */
export const RUBRIQUES_PAROISSE: { titre: string; services: ServiceParoisse[] }[] = [
  {
    titre: "Messes et prière",
    services: [
      { href: "/messe", libelle: "Demander une messe", icone: <Croix taille={24} />, or: true },
      { href: "/lectures", libelle: "Lectures du jour", icone: <Livre taille={24} /> },
      { href: "/lectures/heures", libelle: "Prière des Heures", icone: <Horloge taille={24} /> },
      { href: "/priere", libelle: "Intention de prière", icone: <Mains taille={24} /> },
      { href: "/agenda", libelle: "Agenda liturgique", icone: <Calendrier taille={24} /> },
      { href: "/service", libelle: "Service de messe", icone: <Cloche taille={24} /> },
    ],
  },
  {
    titre: "Sacrements et accompagnement",
    services: [
      { href: "/catechese", libelle: "Catéchèse", icone: <Livre taille={24} /> },
      { href: "/mariage", libelle: "Préparer son mariage", icone: <Coeur taille={24} /> },
      { href: "/extraits", libelle: "Extrait d'acte", icone: <Liste taille={24} /> },
      { href: "/rendez-vous", libelle: "Voir un prêtre", icone: <Horloge taille={24} /> },
      { href: "/signaler-malade", libelle: "Signaler un malade", icone: <Soin taille={24} /> },
      { href: "/funerailles", libelle: "Funérailles", icone: <Croix taille={24} /> },
    ],
  },
  {
    titre: "Dons et offrandes",
    services: [
      { href: "/offrandes", libelle: "Dîme et denier", icone: <Coeur taille={24} />, or: true },
      { href: "/dons", libelle: "Campagnes de dons", icone: <Mains taille={24} />, or: true },
    ],
  },
  {
    titre: "Vie de la communauté",
    services: [
      { href: "/mouvements", libelle: "Mouvements et chorales", icone: <Musique taille={24} /> },
      { href: "/plannings", libelle: "Plannings des CEB", icone: <Groupe taille={24} /> },
      { href: "/reservations", libelle: "Salles et matériel", icone: <Porte taille={24} /> },
    ],
  },
];

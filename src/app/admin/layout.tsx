import Link from "next/link";
import { getParametres } from "@/lib/db";
import { aUnRole, exigerRole, ROLES_EQUIPE } from "@/lib/auth";
import { seDeconnecter } from "@/app/actions/auth";
import { NavLien } from "@/components/NavLien";
import { Croix } from "@/components/Icones";

export const metadata = { title: "Espace secrétariat" };
export const dynamic = "force-dynamic";

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const u = await exigerRole(ROLES_EQUIPE);
  const p = await getParametres();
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
        <NavLien href="/admin" exact>Tableau de bord</NavLien>
        <NavLien href="/admin/cure">Tableau de bord du curé</NavLien>
        <NavLien href="/admin/rapport-annuel">Rapport annuel</NavLien>
        <span className="groupe-menu">Messes et sacrements</span>
        <NavLien href="/admin/demandes">Demandes de messe</NavLien>
        <NavLien href="/admin/service-messe">Service de messe</NavLien>
        <NavLien href="/admin/sacrements">Registres des sacrements</NavLien>
        <NavLien href="/admin/extraits">Demandes d&apos;extraits</NavLien>
        <NavLien href="/admin/mariages">Dossiers de mariage</NavLien>
        <NavLien href="/admin/funerailles">Funérailles</NavLien>
        <NavLien href="/admin/priere">Intentions de prière</NavLien>
        <NavLien href="/admin/rendez-vous">Rendez-vous</NavLien>
        <span className="groupe-menu">Communauté</span>
        <NavLien href="/admin/paroissiens">Familles et paroissiens</NavLien>
        <NavLien href="/admin/annuaire">Annuaire des responsables</NavLien>
        <NavLien href="/admin/malades">Malades à visiter</NavLien>
        <NavLien href="/admin/catechese">Catéchèse</NavLien>
        <NavLien href="/admin/mouvements">Mouvements et chorales</NavLien>
        <NavLien href="/admin/plannings">Plannings des CEB</NavLien>
        <NavLien href="/admin/programme">Programme de l&apos;église</NavLien>
        <NavLien href="/admin/reservations">Salles et matériel</NavLien>
        <NavLien href="/admin/inventaire">Inventaire des biens</NavLien>
        <span className="groupe-menu">Finances</span>
        <NavLien href="/admin/contributions">Dîme et denier du culte</NavLien>
        <NavLien href="/admin/campagnes">Campagnes de dons</NavLien>
        <NavLien href="/admin/comptabilite">Comptabilité</NavLien>
        <span className="groupe-menu">Communication</span>
        <NavLien href="/admin/annonces">Annonces et notifications</NavLien>
        <span className="groupe-menu">Réglages</span>
        {aUnRole(u, ["ADMIN", "SECRETARIAT"]) && <NavLien href="/admin/parametres">Paramètres</NavLien>}
        {aUnRole(u, ["ADMIN", "SECRETARIAT"]) && <NavLien href="/admin/sauvegarde">Sauvegarde des données</NavLien>}
        <NavLien href="/admin/compte">Mon compte</NavLien>
        <NavLien href="/">Voir l&apos;application</NavLien>
        <form action={seDeconnecter}><button type="submit">Se déconnecter</button></form>
      </nav>
      <main className="admin-contenu">{children}</main>
    </div>
  );
}

import Link from "next/link";
import { getParametres } from "@/lib/db";
import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { seDeconnecter } from "@/app/actions/auth";
import { NavLien } from "@/components/NavLien";
import { Calendrier, Coeur, Croix, Maison, Personne } from "@/components/Icones";

export default async function LayoutParoisse({ children }: { children: React.ReactNode }) {
  const [p, u] = await Promise.all([getParametres(), utilisateurCourant()]);
  return (
    <>
      <header className="entete">
        <div className="entete-int">
          <Link href="/" className="marque">
            <Croix />
            <span>
              <small>Paroisse</small>
              <strong>{p.nomParoisse}</strong>
            </span>
          </Link>
          <nav className="liens-bureau" aria-label="Navigation principale">
            <Link href="/">Accueil</Link>
            <Link href="/messe">Demander une messe</Link>
            <Link href="/agenda">Agenda</Link>
            <Link href="/offrandes">Dîme et denier</Link>
            <details className="menu-plus">
              <summary>Plus ▾</summary>
              <div className="panneau">
                <Link href="/service">Service de messe</Link>
                <Link href="/dons">Campagnes de dons</Link>
                <Link href="/extraits">Extrait d&apos;acte</Link>
                <Link href="/mariage">Préparer son mariage</Link>
                <Link href="/funerailles">Funérailles</Link>
                <Link href="/priere">Intentions de prière</Link>
                <Link href="/rendez-vous">Rendez-vous avec un prêtre</Link>
                <Link href="/catechese">Catéchèse</Link>
                <Link href="/mouvements">Mouvements et chorales</Link>
                <Link href="/reservations">Salles et matériel</Link>
                <Link href="/signaler-malade">Signaler un malade</Link>
                <Link href="/plannings">Plannings des CEB</Link>
                {u && <Link href="/mes-demandes">Mon espace</Link>}
                {u && (
                  <form action={seDeconnecter}>
                    <button type="submit">Se déconnecter</button>
                  </form>
                )}
              </div>
            </details>
            {aUnRole(u, ROLES_EQUIPE) && <Link href="/admin" className="cta">Espace secrétariat</Link>}
            {!u && <Link href="/connexion" className="cta">Se connecter</Link>}
          </nav>
        </div>
      </header>
      {children}
      <nav className="barre-mobile" aria-label="Navigation mobile">
        <NavLien href="/" exact><Maison /><span>Accueil</span></NavLien>
        <NavLien href="/messe"><Croix taille={22} /><span>Messes</span></NavLien>
        <NavLien href="/agenda"><Calendrier /><span>Agenda</span></NavLien>
        <NavLien href="/offrandes"><Coeur /><span>Dîme</span></NavLien>
        <NavLien href={u ? "/mes-demandes" : "/connexion"}><Personne /><span>{u ? "Moi" : "Connexion"}</span></NavLien>
      </nav>
    </>
  );
}

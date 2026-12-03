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
            <Link href="/priere">Prière</Link>
            <Link href="/rendez-vous">Rendez-vous</Link>
            <Link href="/reservations">Salles</Link>
            <Link href="/catechese">Catéchèse</Link>
            <Link href="/mouvements">Mouvements</Link>
            <Link href="/plannings">Plannings</Link>
            {u && <Link href="/mes-demandes">Mes demandes</Link>}
            {aUnRole(u, ROLES_EQUIPE) && <Link href="/admin">Espace secrétariat</Link>}
            {u ? (
              <form action={seDeconnecter}>
                <button type="submit">Se déconnecter</button>
              </form>
            ) : (
              <Link href="/connexion">Se connecter</Link>
            )}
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

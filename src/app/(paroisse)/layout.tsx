import Link from "next/link";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { seDeconnecter } from "@/app/actions/auth";
import { NavLien } from "@/components/NavLien";
import { estExterne } from "@/lib/garde";
import { RUBRIQUES_PAROISSE } from "@/components/RubriquesParoisse";
import { Calendrier, Coeur, Croix, Maison, Personne } from "@/components/Icones";

export default async function LayoutParoisse({ children }: { children: React.ReactNode }) {
  const [p, u] = await Promise.all([getParametres(), utilisateurCourant()]);
  const locataire = u ? (await db.location.count({ where: { OR: [{ utilisateurId: u.id }, { utilisateurId: null, telephone: u.telephone }] } })) > 0 : false;
  if (estExterne(u)) {
    // Locataire non paroissien : un écran à lui seul, sans l'espace paroissial.
    return (
      <>
        <header className="entete">
          <div className="entete-int">
            <Link href="/loyer" className="marque">
              <Croix />
              <span>
                <small>Paroisse</small>
                <strong>{p.nomParoisse}</strong>
              </span>
            </Link>
            <nav aria-label="Navigation locataire">
              <Link href="/loyer">Mon loyer</Link>
              <Link href="/reservations">Réserver une salle</Link>
              <form action={seDeconnecter}><button type="submit">Se déconnecter</button></form>
            </nav>
          </div>
        </header>
        {children}
      </>
    );
  }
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
                {RUBRIQUES_PAROISSE.map((r) => (
                  <div key={r.titre} className="panneau-rubrique">
                    <span className="panneau-titre">{r.titre}</span>
                    {r.services.map((x) => <Link key={x.href} href={x.href}>{x.libelle}</Link>)}
                  </div>
                ))}
                <div className="panneau-rubrique">
                  <span className="panneau-titre">Mon compte</span>
                {u && <Link href="/mes-demandes">Mon espace</Link>}
                {locataire && <Link href="/loyer">Mon loyer</Link>}
                {u && (
                  <form action={seDeconnecter}>
                    <button type="submit">Se déconnecter</button>
                  </form>
                )}
                {!u && <Link href="/connexion">Se connecter</Link>}
                </div>
              </div>
            </details>
            {aUnRole(u, ROLES_EQUIPE) && <Link href="/admin" className="cta">Espace secrétariat</Link>}
            {u?.accesLimite && <Link href="/admin" className="cta">Mon service</Link>}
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

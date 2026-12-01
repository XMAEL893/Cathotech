import { utilisateurCourant } from "@/lib/auth";
import { changerMotDePasse } from "@/app/actions/admin";
import { LIBELLE_ROLE } from "@/lib/format";
import { Message } from "@/components/Message";

export default async function Compte({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const u = (await utilisateurCourant())!;
  return (
    <>
      <h1>Mon compte</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <section className="carte" style={{ maxWidth: 560 }}>
        <p><strong>{u.prenoms} {u.nom}</strong> · {u.telephone}</p>
        <p className="muted">{u.roles.map((r) => LIBELLE_ROLE[r]).join(", ")}</p>
        <form action={changerMotDePasse} className="formulaire">
          <label className="champ">Nouveau mot de passe (8 caractères minimum)
            <input type="password" name="motDePasse" minLength={8} autoComplete="new-password" required />
          </label>
          <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Changer le mot de passe</button>
        </form>
      </section>
    </>
  );
}

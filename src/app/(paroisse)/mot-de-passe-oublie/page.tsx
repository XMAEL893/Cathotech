import Link from "next/link";
import { getParametres } from "@/lib/db";
import { smsConfigure } from "@/lib/notifications";
import { changerAvecCode, demanderCode } from "@/app/actions/motDePasse";
import { Croix } from "@/components/Icones";

export const metadata = { title: "Mot de passe oublié" };
export const dynamic = "force-dynamic";

export default async function MotDePasseOublie({ searchParams }: { searchParams: Promise<{ tel?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const p = await getParametres();
  const smsActif = smsConfigure() || process.env.NODE_ENV !== "production";
  return (
    <main className="page page-etroite">
      <div className="auth-tete">
        <span className="embleme"><Croix taille={30} /></span>
        <h1>Mot de passe oublié</h1>
        <p className="muted">Recevez un code par SMS pour choisir un nouveau mot de passe.</p>
      </div>
      {!smsActif || sp.erreur === "sms" ? (
        <section className="carte pile">
          <p style={{ margin: 0 }}>Le service SMS n&apos;est pas encore activé à la paroisse {p.nomParoisse}.</p>
          <p style={{ margin: 0 }}>Passez au <strong>secrétariat</strong> ou appelez-le : il peut vous donner un nouveau mot de passe en quelques secondes.</p>
          <Link href="/connexion" className="btn btn-second" style={{ alignSelf: "flex-start" }}>Retour à la connexion</Link>
        </section>
      ) : (
        <>
          {sp.ok && <p className="alerte alerte-ok" role="status">{sp.ok}</p>}
          {sp.erreur && <p className="alerte alerte-erreur" role="alert">{sp.erreur}</p>}
          {!sp.tel ? (
            <section className="carte">
              <form action={demanderCode} className="formulaire">
                <label className="champ">Numéro de téléphone de votre compte<input name="telephone" type="tel" autoComplete="tel" placeholder="07 00 00 00 00" required /></label>
                <button className="btn" type="submit">Recevoir un code par SMS</button>
              </form>
            </section>
          ) : (
            <section className="carte">
              <form action={changerAvecCode} className="formulaire">
                <input type="hidden" name="telephone" value={sp.tel} />
                <label className="champ">Code reçu par SMS (6 chiffres)<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /></label>
                <label className="champ">Nouveau mot de passe<input name="motDePasse" type="password" autoComplete="new-password" minLength={6} required /></label>
                <label className="champ">Répétez le mot de passe<input name="confirmation" type="password" autoComplete="new-password" minLength={6} required /></label>
                <button className="btn" type="submit">Changer mon mot de passe</button>
              </form>
              <form action={demanderCode} style={{ marginTop: 12 }}>
                <input type="hidden" name="telephone" value={sp.tel} />
                <button className="btn btn-second btn-petit" type="submit">Renvoyer un code</button>
              </form>
            </section>
          )}
          <p><Link href="/connexion">Retour à la connexion</Link></p>
        </>
      )}
    </main>
  );
}

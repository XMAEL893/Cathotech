"use client";

import { startTransition, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Page affichée quand un écran n'a pas pu se charger (coupure réseau, base de données lente…). */
export function ErreurPage({ error, reset, accueil }: { error: Error & { digest?: string }; reset: () => void; accueil: string }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="page page-etroite">
      <section className="carte" style={{ textAlign: "center", alignItems: "center" }}>
        <h1 style={{ fontSize: 22 }}>Cette page n&apos;a pas pu s&apos;afficher</h1>
        <p className="muted">
          La connexion a peut-être été coupée un instant. Réessayez : en général, la page s&apos;ouvre au deuxième essai.
        </p>
        <div className="rangee" style={{ justifyContent: "center" }}>
          <button type="button" className="btn" onClick={() => startTransition(() => { router.refresh(); reset(); })}>Réessayer</button>
          <Link className="btn btn-second" href={accueil}>Retour à l&apos;accueil</Link>
        </div>
        {error.digest && <p className="petit muted">Code de l&apos;erreur, à donner au secrétariat : {error.digest}</p>}
      </section>
    </main>
  );
}

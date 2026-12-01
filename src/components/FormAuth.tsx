"use client";
import { useActionState } from "react";
import type { EtatForm } from "@/app/actions/auth";

export function FormAuth({
  action,
  children,
  bouton,
}: {
  action: (e: EtatForm, f: FormData) => Promise<EtatForm>;
  children: React.ReactNode;
  bouton: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, undefined);
  return (
    <form action={envoyer} className="formulaire">
      {etat?.erreur && <p className="alerte alerte-erreur" role="alert">{etat.erreur}</p>}
      {children}
      <button className="btn" type="submit" disabled={enCours}>{enCours ? "Un instant…" : bouton}</button>
    </form>
  );
}

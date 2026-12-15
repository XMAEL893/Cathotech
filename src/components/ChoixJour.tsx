"use client";

import { useRouter } from "next/navigation";

/** Bandeau de date des lectures (base : adresse jusqu'à « date= ») : jour précédent, choix au calendrier, jour suivant. */
export function ChoixJour({ valeur, libelle, precedent, suivant, base }: { valeur: string; libelle: string; precedent: string; suivant: string; base: string }) {
  const router = useRouter();
  return (
    <div className="lect-date">
      <button type="button" className="lect-fleche" aria-label="Jour précédent" onClick={() => router.push(`${base}${precedent}`)}>‹</button>
      <label className="lect-date-choix">
        <span>Le <strong>{libelle}</strong></span>
        <span className="lect-chevron" aria-hidden>▾</span>
        <input
          type="date"
          value={valeur}
          aria-label="Choisir une date"
          onChange={(e) => e.target.value && router.push(`${base}${e.target.value}`)}
        />
      </label>
      <button type="button" className="lect-fleche" aria-label="Jour suivant" onClick={() => router.push(`${base}${suivant}`)}>›</button>
    </div>
  );
}

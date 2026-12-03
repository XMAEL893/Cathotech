"use client";
export function BoutonImprimer({ libelle = "Imprimer l'extrait" }: { libelle?: string }) {
  return <button className="btn" type="button" onClick={() => window.print()}>{libelle}</button>;
}

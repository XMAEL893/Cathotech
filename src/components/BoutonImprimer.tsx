"use client";
export function BoutonImprimer() {
  return <button className="btn" type="button" onClick={() => window.print()}>Imprimer l&apos;extrait</button>;
}

import { fcfa } from "@/lib/format";

export function BarreCampagne({ recu, objectif, pourcent, dons }: { recu: number; objectif: number; pourcent: number | null; dons: number }) {
  return (
    <div className="pile" style={{ gap: 6 }}>
      {pourcent !== null && (
        <div className="jauge" role="progressbar" aria-valuenow={pourcent} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement de la campagne">
          <span style={{ width: `${Math.max(pourcent, 2)}%` }} />
        </div>
      )}
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <span><strong>{fcfa(recu)}</strong>{objectif > 0 && <span className="muted"> sur {fcfa(objectif)}</span>}</span>
        <span className="muted petit">{pourcent !== null ? `${pourcent} % · ` : ""}{dons} don{dons > 1 ? "s" : ""}</span>
      </div>
    </div>
  );
}

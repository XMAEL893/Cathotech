import type { ReactNode } from "react";

/**
 * Mise en page commune des documents imprimables (extraits d'actes, reçus).
 * Sur écran : une belle feuille encadrée. À l'impression : une page A4 entière,
 * cadre bleu et or, en-tête de la paroisse, signature et cachet en bas de page.
 */

export type LigneDocument = [libelle: string, valeur: ReactNode];

function Embleme() {
  return (
    <svg className="doc-embleme" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="26.5" fill="none" stroke="currentColor" strokeWidth=".6" />
      <path d="M32 13v38M22 24h20" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

function Ornement() {
  return (
    <div className="doc-ornement" aria-hidden="true">
      <span />
      <svg viewBox="0 0 20 20"><path d="M10 2l2.2 5.8L18 10l-5.8 2.2L10 18l-2.2-5.8L2 10l5.8-2.2z" fill="currentColor" /></svg>
      <span />
    </div>
  );
}

export function DocumentOfficiel({
  paroisse,
  diocese,
  titre,
  sousTitre,
  numero,
  lignes,
  mention,
  signataire = "Le Curé de la paroisse",
  dateDelivrance = new Date(),
  format = "extrait",
  children,
}: {
  paroisse: string;
  diocese?: string | null;
  titre: string;
  sousTitre?: string;
  numero?: string | null;
  lignes: LigneDocument[];
  mention?: ReactNode;
  signataire?: string;
  dateDelivrance?: Date;
  format?: "extrait" | "recu";
  children?: ReactNode;
}) {
  const date = dateDelivrance.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const dioceseAffiche = diocese && !diocese.startsWith("[") ? diocese : null;
  return (
    <article className={`doc doc-${format}`}>
      <div className="doc-cadre">
        <svg className="doc-filigrane" viewBox="0 0 100 140" aria-hidden="true"><path d="M50 8v124M20 42h60" /></svg>

        <header className="doc-entete">
          <p className="doc-eglise">Église catholique{dioceseAffiche ? ` · ${dioceseAffiche}` : ""}</p>
          <Embleme />
          <p className="doc-paroisse">Paroisse {paroisse}</p>
          <Ornement />
        </header>

        <div className="doc-titre">
          <h1>{titre}</h1>
          {sousTitre && <p className="doc-soustitre">{sousTitre}</p>}
          {numero && <p className="doc-numero">N° <strong>{numero}</strong></p>}
        </div>

        <dl className="doc-lignes">
          {lignes.map(([k, v]) => (
            <div className="doc-ligne" key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>

        {children}

        <div className="doc-pied">
          {mention && <p className="doc-mention">{mention}</p>}
          <p className="doc-fait">Fait le {date}</p>
          <div className="doc-signature">
            <div className="doc-cachet" aria-hidden="true">Cachet de la paroisse</div>
            <div className="doc-signe">
              <span className="doc-signataire">{signataire}</span>
              <span className="doc-trait" />
              <span className="doc-legende">Signature</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Calendrier de choix de période pour les écrans consultés par semaine, par mois ou par année.
 * Le lien de destination est décrit par un motif :
 *   {a} année · {m} mois (1-12) · {mm} mois sur 2 chiffres · {d} date AAAA-MM-JJ (lundi de la semaine)
 *   {p} année pastorale « 2025-2026 » (mode "pastorale")
 */
type Mode = "semaine" | "mois" | "annee" | "pastorale";
type Vue = "jours" | "mois" | "annees";

const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const JOURS = ["L", "M", "M", "J", "V", "S", "D"];
const JOUR_MS = 864e5;

const deux = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getUTCFullYear()}-${deux(d.getUTCMonth() + 1)}-${deux(d.getUTCDate())}`;
const lundiDe = (d: Date) => new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * JOUR_MS);
const aujourdhuiUtc = () => {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()));
};
/** Numéro de semaine ISO 8601. */
function numeroSemaine(d: Date) {
  const jeudi = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * JOUR_MS);
  const premier = new Date(Date.UTC(jeudi.getUTCFullYear(), 0, 4));
  return 1 + Math.round((jeudi.getTime() - lundiDe(premier).getTime()) / (7 * JOUR_MS));
}

function remplir(motif: string, v: { a: number; m?: number; d?: Date }) {
  return motif
    .replaceAll("{p}", `${v.a}-${v.a + 1}`)
    .replaceAll("{a}", String(v.a))
    .replaceAll("{mm}", deux(v.m ?? 1))
    .replaceAll("{m}", String(v.m ?? 1))
    .replaceAll("{d}", v.d ? iso(v.d) : "");
}

/** Lit la valeur courante : "2026-12-07" (semaine), "2026-12" (mois), "2026" (année), "2025-2026" (pastorale). */
function lire(mode: Mode, valeur: string) {
  const [a, m, j] = valeur.split("-").map(Number);
  if (mode === "semaine") return { a, m, d: lundiDe(new Date(Date.UTC(a, m - 1, j))) };
  if (mode === "mois") return { a, m };
  return { a };
}

export function ChoixPeriode({
  mode,
  valeur,
  motif,
  libelle,
  effacer,
  anneeMin = 1900,
  anneeMax = 2200,
}: {
  mode: Mode;
  valeur: string;
  motif: string;
  /** Texte du bouton (par défaut, la période choisie). */
  libelle?: string;
  /** Lien « Toutes les périodes », quand un filtre peut être retiré. */
  effacer?: string;
  anneeMin?: number;
  anneeMax?: number;
}) {
  const router = useRouter();
  const choisi = lire(mode, valeur);
  const vueDepart: Vue = mode === "semaine" ? "jours" : mode === "mois" ? "mois" : "annees";
  const [ouvert, setOuvert] = useState(false);
  const [vue, setVue] = useState<Vue>(vueDepart);
  const [affA, setAffA] = useState(choisi.a || aujourdhuiUtc().getUTCFullYear());
  const [affM, setAffM] = useState(choisi.m ?? 1);
  const [survol, setSurvol] = useState<number | null>(null);
  const [aDroite, setADroite] = useState(false);
  const boite = useRef<HTMLDivElement>(null);

  // Le calendrier s'ouvre vers la gauche s'il dépasserait du bord droit de l'écran.
  useLayoutEffect(() => {
    if (!ouvert || !boite.current) return;
    const r = boite.current.getBoundingClientRect();
    setADroite(r.left + Math.min(320, window.innerWidth - 24) > window.innerWidth - 12);
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false); };
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("mousedown", clic); document.removeEventListener("keydown", touche); };
  }, [ouvert]);

  function basculer() {
    if (!ouvert) {
      const base = choisi.a ? choisi : { a: aujourdhuiUtc().getUTCFullYear(), m: aujourdhuiUtc().getUTCMonth() + 1 };
      setAffA(base.a);
      setAffM(base.m ?? 1);
      setVue(vueDepart);
    }
    setOuvert(!ouvert);
  }
  function aller(v: { a: number; m?: number; d?: Date }) {
    setOuvert(false);
    router.push(remplir(motif, v));
  }

  const auj = aujourdhuiUtc();
  const debutDecennie = Math.floor(affA / 12) * 12;

  let titre: string;
  let precedent: () => void;
  let suivant: () => void;
  let surTitre: (() => void) | undefined;
  if (vue === "jours") {
    titre = `${MOIS[affM - 1]} ${affA}`;
    precedent = () => (affM === 1 ? (setAffM(12), setAffA(affA - 1)) : setAffM(affM - 1));
    suivant = () => (affM === 12 ? (setAffM(1), setAffA(affA + 1)) : setAffM(affM + 1));
    surTitre = () => setVue("mois");
  } else if (vue === "mois") {
    titre = String(affA);
    precedent = () => setAffA(affA - 1);
    suivant = () => setAffA(affA + 1);
    surTitre = () => setVue("annees");
  } else {
    titre = mode === "pastorale" ? `${debutDecennie}-${debutDecennie + 1} … ${debutDecennie + 11}-${debutDecennie + 12}` : `${debutDecennie} – ${debutDecennie + 11}`;
    precedent = () => setAffA(affA - 12);
    suivant = () => setAffA(affA + 12);
  }

  const texteBouton =
    libelle ??
    (mode === "semaine" && choisi.d
      ? `Semaine du ${choisi.d.getUTCDate()} ${MOIS_COURTS[choisi.d.getUTCMonth()]} ${choisi.d.getUTCFullYear()}`
      : mode === "mois"
        ? `${MOIS[(choisi.m ?? 1) - 1]} ${choisi.a}`
        : mode === "pastorale"
          ? `${choisi.a}-${choisi.a + 1}`
          : choisi.a ? String(choisi.a) : "Toutes les années");

  // Grille des jours : 6 semaines, du lundi au dimanche.
  const premier = new Date(Date.UTC(affA, affM - 1, 1));
  const debutGrille = lundiDe(premier);
  const semaines = Array.from({ length: 6 }, (_, s) => Array.from({ length: 7 }, (_, j) => new Date(debutGrille.getTime() + (s * 7 + j) * JOUR_MS)));

  return (
    <div className="periode" ref={boite}>
      <button type="button" className="btn btn-second btn-petit periode-bouton" aria-haspopup="dialog" aria-expanded={ouvert} onClick={basculer}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" />
        </svg>
        <span>{texteBouton}</span>
        <span aria-hidden="true" className="periode-chevron">▾</span>
      </button>

      {ouvert && (
        <div className={`periode-calendrier${aDroite ? " a-droite" : ""}`} role="dialog" aria-label="Choisir la période">
          <div className="periode-entete">
            <button type="button" className="periode-fleche" onClick={precedent} aria-label="Précédent">‹</button>
            {surTitre ? (
              <button type="button" className="periode-titre" onClick={surTitre} title="Changer de vue">{titre}</button>
            ) : (
              <span className="periode-titre">{titre}</span>
            )}
            <button type="button" className="periode-fleche" onClick={suivant} aria-label="Suivant">›</button>
          </div>

          {vue === "jours" && (
            <table className="periode-jours">
              <thead>
                <tr><th className="periode-sem">Sem.</th>{JOURS.map((j, i) => <th key={i}>{j}</th>)}</tr>
              </thead>
              <tbody>
                {semaines.map((sem) => {
                  const cle = sem[0].getTime();
                  const estChoisie = mode === "semaine" && choisi.d?.getTime() === cle;
                  return (
                    <tr
                      key={cle}
                      className={`${estChoisie ? "choisie" : ""} ${survol === cle ? "survol" : ""}`}
                      onMouseEnter={() => setSurvol(cle)}
                      onMouseLeave={() => setSurvol(null)}
                    >
                      <td className="periode-sem">{numeroSemaine(sem[0])}</td>
                      {sem.map((d) => {
                        const horsMois = d.getUTCMonth() !== affM - 1;
                        const estAuj = d.getTime() === auj.getTime();
                        return (
                          <td key={d.getTime()}>
                            <button
                              type="button"
                              className={`periode-jour${horsMois ? " hors" : ""}${estAuj ? " auj" : ""}${d.getUTCDay() === 0 ? " dim" : ""}`}
                              onClick={() => aller({ a: sem[0].getUTCFullYear(), m: sem[0].getUTCMonth() + 1, d: sem[0] })}
                              aria-label={`Semaine du ${iso(sem[0])}`}
                            >
                              {d.getUTCDate()}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {vue === "mois" && (
            <div className="periode-grille">
              {MOIS.map((nom, i) => {
                const m = i + 1;
                const estChoisi = choisi.a === affA && choisi.m === m && mode === "mois";
                const estCourant = auj.getUTCFullYear() === affA && auj.getUTCMonth() === i;
                return (
                  <button
                    key={nom}
                    type="button"
                    className={`periode-case${estChoisi ? " choisie" : ""}${estCourant ? " auj" : ""}`}
                    onClick={() => (mode === "mois" ? aller({ a: affA, m }) : (setAffM(m), setVue("jours")))}
                  >
                    {nom}
                  </button>
                );
              })}
            </div>
          )}

          {vue === "annees" && (
            <div className="periode-grille">
              {Array.from({ length: 12 }, (_, i) => debutDecennie + i).map((a) => {
                const horsBornes = a < anneeMin || a > anneeMax;
                const courant = mode === "pastorale" ? Number((auj.getUTCMonth() >= 8 ? auj.getUTCFullYear() : auj.getUTCFullYear() - 1)) : auj.getUTCFullYear();
                return (
                  <button
                    key={a}
                    type="button"
                    disabled={horsBornes}
                    className={`periode-case${choisi.a === a ? " choisie" : ""}${courant === a ? " auj" : ""}`}
                    onClick={() => (mode === "annee" || mode === "pastorale" ? aller({ a }) : (setAffA(a), setVue("mois")))}
                  >
                    {mode === "pastorale" ? `${a}-${a + 1}` : a}
                  </button>
                );
              })}
            </div>
          )}

          <div className="periode-pied">
            <button
              type="button"
              className="btn btn-second btn-petit"
              onClick={() => {
                const a = auj.getUTCFullYear();
                if (mode === "semaine") aller({ a, m: auj.getUTCMonth() + 1, d: lundiDe(auj) });
                else if (mode === "mois") aller({ a, m: auj.getUTCMonth() + 1 });
                else if (mode === "pastorale") aller({ a: auj.getUTCMonth() >= 8 ? a : a - 1 });
                else aller({ a });
              }}
            >
              {mode === "semaine" ? "Cette semaine" : mode === "mois" ? "Ce mois-ci" : "Cette année"}
            </button>
            {effacer && (
              <button type="button" className="btn btn-second btn-petit" onClick={() => { setOuvert(false); router.push(effacer); }}>
                Toutes les années
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

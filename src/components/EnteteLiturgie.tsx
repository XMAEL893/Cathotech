import Link from "next/link";
import { COULEURS, jourLiturgique, LIBELLE_TEMPS, type Couleur } from "@/lib/liturgie";
import { jourUtc } from "@/lib/format";
import { ChoixJour } from "@/components/ChoixJour";

export const isoJour = (d: Date) => d.toISOString().slice(0, 10);
const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateLongue = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Lit « ?date=AAAA-MM-JJ » ; aujourd'hui par défaut. */
export function jourDemande(date?: string) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? new Date(`${date}T00:00:00Z`) : jourUtc();
  return isNaN(d.getTime()) ? jourUtc() : d;
}

export type Vue = "messe" | "heures" | "bible";

/** Onglets La Messe / Les Heures / La Bible, communs aux pages de prière. */
export function OngletsLiturgie({ vue, date }: { vue: Vue; date?: string }) {
  const q = date ? `?date=${date}` : "";
  const onglets: { v: Vue; href: string; libelle: string }[] = [
    { v: "messe", href: `/lectures${q}`, libelle: "La Messe" },
    { v: "heures", href: `/lectures/heures${q}`, libelle: "Les Heures" },
    { v: "bible", href: "/lectures/bible", libelle: "La Bible" },
  ];
  return (
    <nav className="lect-onglets" aria-label="Prier avec la liturgie">
      {onglets.map((o) => (
        <Link key={o.v} href={o.href} className={o.v === vue ? "actif" : undefined} aria-current={o.v === vue ? "page" : undefined}>{o.libelle}</Link>
      ))}
    </nav>
  );
}

/** Bandeau du jour : choix de la date, nom du jour liturgique et couleur. */
export function EnteteJour({ jour, base, retour, nomJour, couleur }: { jour: Date; base: string; retour: string; nomJour?: string; couleur?: Couleur }) {
  const liturgie = jourLiturgique(jour);
  const c = couleur ?? liturgie.couleur;
  const cle = isoJour(jour);
  return (
    <div className="lect-entete" style={{ ["--couleur-jour" as string]: COULEURS[c].hex }}>
      <ChoixJour
        valeur={cle}
        libelle={dateCourte.format(jour)}
        precedent={isoJour(new Date(jour.getTime() - 864e5))}
        suivant={isoJour(new Date(jour.getTime() + 864e5))}
        base={base}
      />
      <div className="lect-jour">
        <span className={`lect-croix${c === "BLANC" ? " clair" : ""}`} title={`Couleur liturgique : ${COULEURS[c].libelle}`} aria-hidden>✚</span>
        <div className="pile">
          <strong>{nomJour ?? liturgie.nom}</strong>
          <span className="petit muted">
            {dateLongue.format(jour).replace(/^./, (x) => x.toUpperCase())} · {LIBELLE_TEMPS[liturgie.temps]} · couleur {COULEURS[c].libelle.toLowerCase()}
          </span>
        </div>
      </div>
      {isoJour(jourUtc()) !== cle && <Link className="lect-retour petit" href={retour}>Revenir à aujourd&apos;hui</Link>}
    </div>
  );
}

export function SourceAelf({ href }: { href: string }) {
  return (
    <p className="lect-source petit muted">
      Traduction liturgique officielle. Textes © AELF, Paris, tous droits réservés ·{" "}
      <a href={href} target="_blank" rel="noopener noreferrer">voir sur aelf.org</a>
    </p>
  );
}

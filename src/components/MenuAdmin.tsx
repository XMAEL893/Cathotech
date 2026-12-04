"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type LienMenu = { href: string; libelle: string; exact?: boolean };
export type Rubrique = { titre: string; liens: LienMenu[] };

const actif = (chemin: string, l: LienMenu) => (l.exact ? chemin === l.href : chemin === l.href || chemin.startsWith(l.href + "/"));

/** Menu du secrétariat rangé par rubriques repliables ; sur téléphone, il s'ouvre avec le bouton « Menu ». */
export function MenuAdmin({ rubriques, pied }: { rubriques: Rubrique[]; pied: React.ReactNode }) {
  const chemin = usePathname();
  const courante = rubriques.find((r) => r.liens.some((l) => actif(chemin, l)))?.titre;
  const [ouvertes, setOuvertes] = useState<string[]>(courante ? [courante] : [rubriques[0].titre]);
  const [mobileOuvert, setMobileOuvert] = useState(false);

  useEffect(() => {
    setMobileOuvert(false);
    if (courante) setOuvertes((o) => (o.includes(courante) ? o : [...o, courante]));
  }, [chemin, courante]);

  const pageCourante = rubriques.flatMap((r) => r.liens).find((l) => actif(chemin, l))?.libelle;
  return (
    <>
      <button type="button" className="menu-bascule" aria-expanded={mobileOuvert} onClick={() => setMobileOuvert(!mobileOuvert)}>
        <span>☰ Menu</span>
        {pageCourante && <span className="menu-courant">{pageCourante}</span>}
      </button>
      <div className={`menu-rubriques${mobileOuvert ? " ouvert" : ""}`}>
        {rubriques.map((r) => {
          const ouverte = ouvertes.includes(r.titre);
          return (
            <div key={r.titre} className="rubrique">
              <button
                type="button"
                className={`rubrique-titre${r.titre === courante ? " courante" : ""}`}
                aria-expanded={ouverte}
                onClick={() => setOuvertes(ouverte ? ouvertes.filter((t) => t !== r.titre) : [...ouvertes, r.titre])}
              >
                {r.titre}
                <span className="chevron" aria-hidden="true">{ouverte ? "▾" : "▸"}</span>
              </button>
              {ouverte && (
                <div className="rubrique-liens">
                  {r.liens.map((l) => (
                    <Link key={l.href} href={l.href} aria-current={actif(chemin, l) ? "page" : undefined} onClick={() => setMobileOuvert(false)}>{l.libelle}</Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div className="rubrique-pied">{pied}</div>
      </div>
    </>
  );
}

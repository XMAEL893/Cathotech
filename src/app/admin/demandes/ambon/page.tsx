import Link from "next/link";
import type { NatureIntention } from "@prisma/client";
import { db, getParametres } from "@/lib/db";
import { aUnRole, ROLES_EQUIPE, utilisateurCourant } from "@/lib/auth";
import { marquerIntentionsLues } from "@/app/actions/priere";
import { dateIso, jourUtc } from "@/lib/format";
import { devinerNature, minutesHeure, NATURES, normaliserHeure } from "@/lib/intentions";
import { BoutonImprimer } from "@/components/BoutonImprimer";
import { Message } from "@/components/Message";
import "./ambon.css";

export const metadata = { title: "Intentions pour l'ambon" };

const FUSEAU = "Africa/Abidjan";
const JOUR = 864e5;
const SANS_HEURE = "";

const jourLong = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
const heureDe = (d: Date) =>
  normaliserHeure(new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d))!;
const rang = (n: number) => (n === 1 ? "1re" : `${n}e`);

type Ligne = { id: string; texte: string; par: string; note?: string; derniere: boolean };

export default async function IntentionsAmbon({ searchParams }: {
  searchParams: Promise<{ date?: string; heure?: string; joindre?: string; contenu?: string; ok?: string; erreur?: string }>;
}) {
  const sp = await searchParams;
  const jour = sp.date && !isNaN(Date.parse(sp.date)) ? new Date(`${sp.date}T00:00:00Z`) : jourUtc();
  const lendemain = new Date(jour.getTime() + JOUR);
  // Ce qu'on imprime : les demandes de messe, les intentions de prière, ou les deux (chacune sur sa feuille)
  const quoi = sp.contenu === "messes" || sp.contenu === "prieres" ? sp.contenu : "tout";
  const avecMesses = quoi !== "prieres";
  const avecPriere = quoi !== "messes";

  const [p, u, demandes, messesService, prieres] = await Promise.all([
    getParametres(),
    utilisateurCourant(),
    // Une neuvaine ou un trentain commencés avant ce jour sont encore à lire aujourd'hui
    db.demandeMesse.findMany({
      where: { statut: { in: ["PAYEE", "VALIDEE", "CELEBREE"] }, dateSouhaitee: { gt: new Date(jour.getTime() - 60 * JOUR), lt: lendemain } },
      include: { type: true },
      orderBy: { creeLe: "asc" },
    }),
    db.messeService.findMany({ where: { debut: { gte: jour, lt: lendemain } }, orderBy: { debut: "asc" } }),
    db.intentionPriere.findMany({ where: { prieeLe: null }, orderBy: { creeLe: "asc" } }),
  ]);
  const equipe = aUnRole(u, ROLES_EQUIPE);

  // Demandes du jour, avec le rang de la messe pour les neuvaines et trentains
  const duJour = demandes.flatMap((d) => {
    const n = Math.round((jour.getTime() - jourUtc(d.dateSouhaitee).getTime()) / JOUR);
    if (n < 0 || n >= Math.max(1, d.type.nbMesses)) return [];
    return [{ d, n, heure: normaliserHeure(d.heure) ?? SANS_HEURE }];
  });

  // Les messes du jour : celles du planning de service et celles demandées
  const titres = new Map<string, string | null>();
  for (const m of messesService) if (!titres.has(heureDe(m.debut)) || m.libelle) titres.set(heureDe(m.debut), m.libelle);
  for (const x of duJour) if (x.heure !== SANS_HEURE && !titres.has(x.heure)) titres.set(x.heure, null);
  const heures = [...titres.keys()].sort((a, b) => minutesHeure(a) - minutesHeure(b));

  const sansHeure = duJour.filter((x) => x.heure === SANS_HEURE);
  const priereNommees = prieres.filter((i) => i.publique && i.validee);
  const prierePrivees = prieres.length - priereNommees.length;
  const feuillePriere = avecPriere && prieres.length > 0;

  // Les demandes sans heure vont à une seule messe (la première par défaut)
  const joindre = heures.includes(sp.joindre ?? "") ? sp.joindre! : heures[0] ?? SANS_HEURE;
  const choix = heures.includes(sp.heure ?? "") ? sp.heure! : null; // null : toutes les messes du jour
  const feuilles = avecMesses ? (heures.length ? heures : sansHeure.length ? [SANS_HEURE] : []).filter((h) => choix === null || h === choix) : [];

  const contenu = (h: string) => {
    const liste = duJour.filter((x) => x.heure === h || (h === joindre && x.heure === SANS_HEURE));
    const groupes = new Map<NatureIntention, Ligne[]>();
    for (const { d, n } of liste) {
      const nature = d.nature ?? devinerNature(d.intention);
      const note = d.type.nbMesses > 1 ? `${d.type.nom}, ${rang(n + 1)} messe sur ${d.type.nbMesses}` : undefined;
      groupes.set(nature, [...(groupes.get(nature) ?? []), { id: d.id, texte: d.intention, par: d.demandeur, note, derniere: n + 1 >= d.type.nbMesses }]);
    }
    return {
      groupes: NATURES.filter((x) => groupes.has(x.nature)).map((x) => ({ ...x, lignes: groupes.get(x.nature)! })),
      total: liste.length,
    };
  };

  // Après la messe : les demandes arrivées à leur dernière messe et les intentions de prière lues
  const imprimees = feuilles.map(contenu);
  const demandesFinies = imprimees.flatMap((c) => c.groupes.flatMap((g) => g.lignes.filter((l) => l.derniere).map((l) => l.id)));
  const prieresLues = feuillePriere ? prieres.map((i) => i.id) : [];
  const nbFeuilles = imprimees.filter((c) => c.total > 0).length + (feuillePriere ? 1 : 0);
  const nbTotal = imprimees.reduce((s, c) => s + c.total, 0) + (feuillePriere ? prieres.length : 0);
  const iso = dateIso(jour);
  const nomParoisse = p.nomParoisse.startsWith("[") ? null : p.nomParoisse;

  return (
    <>
      <div className="sans-impression">
        <p className="petit"><Link href="/admin/demandes?vue=du-jour">← Demandes de messe</Link></p>
        <div className="rangee" style={{ justifyContent: "space-between" }}>
          <h1 style={{ margin: 0 }}>Intentions pour l&apos;ambon</h1>
          {nbTotal > 0 && <BoutonImprimer libelle={nbFeuilles > 1 ? `Imprimer les ${nbFeuilles} feuilles` : "Imprimer la feuille"} />}
        </div>
        <Message ok={sp.ok} erreur={sp.erreur} />
        <p className="muted">
          Une feuille par messe pour les demandes de messe, rangées par nature (défunts, action de grâce, malades, intentions particulières),
          et une feuille à part pour les intentions de prière confiées dans l&apos;application. Les neuvaines et trentains reviennent chaque jour jusqu&apos;à leur dernière messe.
        </p>

        <form className="carte formulaire" method="get" style={{ maxWidth: 860 }}>
                    <div className="form-ligne">
            <label className="champ">Jour<input type="date" name="date" defaultValue={iso} required /></label>
            <label className="champ">Imprimer
              <select name="contenu" defaultValue={quoi}>
                <option value="tout">Demandes de messe et intentions de prière</option>
                <option value="messes">Demandes de messe seulement</option>
                <option value="prieres">Intentions de prière seulement</option>
              </select>
            </label>
            <label className="champ">Messe
              <select name="heure" defaultValue={choix ?? ""}>
                <option value="">Toutes les messes du jour</option>
                {heures.map((h) => <option key={h} value={h}>Messe de {h}{titres.get(h) ? ` · ${titres.get(h)}` : ""}</option>)}
              </select>
            </label>
            {heures.length > 1 && sansHeure.length > 0 && (
              <label className="champ">Demandes sans heure : lire à
                <select name="joindre" defaultValue={joindre}>
                  {heures.map((h) => <option key={h} value={h}>la messe de {h}</option>)}
                </select>
              </label>
            )}
          </div>
          <p className="muted petit">{prieres.length} intention(s) de prière en attente dans l&apos;application.</p>
          <button className="btn btn-second" type="submit" style={{ alignSelf: "flex-start" }}>Afficher</button>
        </form>
      </div>

      {nbTotal === 0 && (
        <p className="carte muted sans-impression">
          Aucune intention à lire le {jourLong(jour)}{choix ? ` à la messe de ${choix}` : ""}. Seules les demandes payées ou validées apparaissent ici.
        </p>
      )}

      {nbTotal > 0 && (
        <div className="ambon-pile">
          {feuilles.map((h, i) => {
            const c = imprimees[i];
            if (c.total === 0) return null;
            return (
              <article className="ambon" key={h || "jour"}>
                <header className="ambon-entete">
                  {nomParoisse && <p className="ambon-paroisse">Paroisse {nomParoisse}</p>}
                  <h2 className="ambon-titre">Intentions de la messe</h2>
                  <p className="ambon-messe">
                    {jourLong(jour).replace(/^./, (x) => x.toUpperCase())}{h ? ` · ${h}` : ""}
                    {titres.get(h) ? <><br /><em>{titres.get(h)}</em></> : null}
                  </p>
                </header>

                {c.groupes.map((g) => (
                  <section className="ambon-groupe" key={g.nature}>
                    <h3>{g.titre}</h3>
                    <ol>
                      {g.lignes.map((l) => (
                        <li key={l.id}>
                          <span className="ambon-texte">{l.texte}</span>
                          <span className="ambon-par">Demandée par {l.par}{l.note ? ` · ${l.note}` : ""}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                ))}

                <p className="ambon-fin">Seigneur, écoute-nous. Seigneur, exauce-nous.</p>
              </article>
            );
          })}
          {feuillePriere && (
            <article className="ambon">
              <header className="ambon-entete">
                {nomParoisse && <p className="ambon-paroisse">Paroisse {nomParoisse}</p>}
                <h2 className="ambon-titre">Intentions de prière</h2>
                <p className="ambon-messe">{jourLong(jour).replace(/^./, (x) => x.toUpperCase())}</p>
              </header>
              <section className="ambon-groupe">
                <h3>Confiées à la prière de la communauté</h3>
                <ol>
                  {priereNommees.map((x) => (
                    <li key={x.id}>
                      <span className="ambon-texte">{x.texte}</span>
                      <span className="ambon-par">Confiée par {x.prenom}</span>
                    </li>
                  ))}
                  {prierePrivees > 0 && (
                    <li>
                      <span className="ambon-texte">
                        {prierePrivees === 1 ? "Pour une intention confiée en secret aux prêtres." : `Pour les ${prierePrivees} intentions confiées en secret aux prêtres.`}
                      </span>
                    </li>
                  )}
                </ol>
              </section>
              <p className="ambon-fin">Seigneur, écoute-nous. Seigneur, exauce-nous.</p>
            </article>
          )}
        </div>
      )}

      {equipe && (demandesFinies.length > 0 || prieresLues.length > 0) && (
        <section className="carte sans-impression" style={{ maxWidth: 860 }}>
          <h2>Après la messe</h2>
          <p className="muted petit">
            Marque comme célébrées les demandes arrivées à leur dernière messe ({demandesFinies.length})
            {prieresLues.length > 0 ? ` et comme portées les intentions de prière lues (${prieresLues.length})` : ""}.
            Les neuvaines et trentains pas encore terminés restent pour les jours suivants.
          </p>
          <form action={marquerIntentionsLues}>
            {demandesFinies.map((id) => <input key={id} type="hidden" name="demande" value={id} />)}
            {prieresLues.map((id) => <input key={id} type="hidden" name="priere" value={id} />)}
            <input type="hidden" name="retour" value={`/admin/demandes/ambon?date=${iso}${choix ? `&heure=${encodeURIComponent(choix)}` : ""}&contenu=${quoi}`} />
            <button className="btn btn-second" type="submit">Les intentions ont été lues</button>
          </form>
        </section>
      )}
    </>
  );
}

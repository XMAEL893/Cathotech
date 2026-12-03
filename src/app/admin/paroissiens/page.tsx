import Link from "next/link";
import { db } from "@/lib/db";
import { ajouterFamille, ajouterMembre, modifierSacrementsMembre, supprimerMembre } from "@/app/actions/admin";
import { Message } from "@/components/Message";

export default async function Paroissiens({ searchParams }: { searchParams: Promise<{ ceb?: string; q?: string; famille?: string; ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const [cebs, familles, famille, nbComptes] = await Promise.all([
    db.ceb.findMany({ orderBy: { nom: "asc" } }),
    db.famille.findMany({
      where: {
        ...(sp.ceb ? { cebId: sp.ceb } : {}),
        ...(q ? { OR: [{ nom: { contains: q, mode: "insensitive" } }, { membres: { some: { OR: [{ nom: { contains: q, mode: "insensitive" } }, { prenoms: { contains: q, mode: "insensitive" } }] } } }] } : {}),
      },
      include: { ceb: true, _count: { select: { membres: true } } },
      orderBy: { nom: "asc" },
      take: 200,
    }),
    sp.famille ? db.famille.findUnique({ where: { id: sp.famille }, include: { ceb: true, membres: { orderBy: { creeLe: "asc" } } } }) : null,
    db.utilisateur.count(),
  ]);
  // Actes du registre correspondant aux membres (même nom et prénoms)
  const actes = famille?.membres.length
    ? await db.acteSacrement.findMany({
        where: {
          OR: famille.membres.flatMap((m) => [
            { paroissienId: m.id },
            { nom: { equals: m.nom, mode: "insensitive" as const }, prenoms: { equals: m.prenoms, mode: "insensitive" as const } },
          ]),
        },
        select: { id: true, type: true, numero: true, nom: true, prenoms: true, paroissienId: true },
      })
    : [];
  const actesDe = (m: { id: string; nom: string; prenoms: string }) =>
    actes.filter((a) => a.paroissienId === m.id || (a.nom.toLowerCase() === m.nom.toLowerCase() && a.prenoms.toLowerCase() === m.prenoms.toLowerCase()));
  const SACR = [
    { champ: "baptise", court: "Baptême", type: "BAPTEME" },
    { champ: "communie", court: "Communion", type: "PREMIERE_COMMUNION" },
    { champ: "confirme", court: "Confirmation", type: "CONFIRMATION" },
    { champ: "marieEglise", court: "Mariage", type: "MARIAGE" },
  ] as const;

  return (
    <>
      <h1>Familles et paroissiens</h1>
      <Message ok={sp.ok} erreur={sp.erreur} />
      <p className="muted">{nbComptes} personnes ont un compte sur l&apos;application. Ici, le secrétariat tient le fichier des familles par CEB.</p>

      <form className="form-ligne" style={{ maxWidth: 820 }}>
        <label className="champ">Rechercher<input name="q" defaultValue={q} placeholder="Nom de famille ou prénom" /></label>
        <label className="champ">CEB
          <select name="ceb" defaultValue={sp.ceb ?? ""}>
            <option value="">Toutes</option>
            {cebs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </label>
        <button className="btn btn-second" type="submit">Filtrer</button>
      </form>

      <div className="grille">
        <section className="carte">
          <h2>Familles ({familles.length})</h2>
          {familles.length === 0 && <p className="muted">Aucune famille trouvée.</p>}
          {familles.map((f) => (
            <div className="ligne" key={f.id}>
              <div className="pile">
                <Link href={`/admin/paroissiens?famille=${f.id}`} style={{ fontWeight: 600 }}>Famille {f.nom}</Link>
                <span className="muted petit">{f.ceb?.nom ?? "Sans CEB"}{f.quartier ? ` · ${f.quartier}` : ""}</span>
              </div>
              <span className="muted petit">{f._count.membres} membre{f._count.membres > 1 ? "s" : ""}</span>
            </div>
          ))}
        </section>

        {famille ? (
          <section className="carte">
            <h2>Famille {famille.nom}</h2>
            <p className="muted petit">{famille.ceb?.nom ?? "Sans CEB"}{famille.quartier ? ` · ${famille.quartier}` : ""}{famille.telephone ? ` · ${famille.telephone}` : ""}</p>
            {famille.membres.map((m) => {
              const sesActes = actesDe(m);
              return (
                <div key={m.id} style={{ borderTop: "1px solid var(--ligne)", padding: "10px 0", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="rangee" style={{ justifyContent: "space-between" }}>
                    <div className="pile">
                      <span style={{ fontWeight: 500 }}>{m.prenoms} {m.nom}</span>
                      <span className="muted petit">{[m.sexe, m.dateNaissance ? `né(e) le ${m.dateNaissance.toISOString().slice(0, 10).split("-").reverse().join("/")}` : null, m.telephone].filter(Boolean).join(" · ") || "—"}</span>
                    </div>
                    <form action={supprimerMembre}>
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="familleId" value={famille.id} />
                      <button className="btn btn-petit btn-danger" type="submit">Retirer</button>
                    </form>
                  </div>
                  <div className="rangee" style={{ gap: 6 }}>
                    {SACR.map((x) => {
                      const acte = sesActes.find((a) => a.type === x.type);
                      const recu = !!acte || m[x.champ];
                      return acte ? (
                        <Link key={x.champ} href={`/admin/sacrements/${acte.id}`} className="pill pill-ok" style={{ textDecoration: "none" }}>{x.court} · {acte.numero}</Link>
                      ) : (
                        <span key={x.champ} className={recu ? "pill pill-ok" : "pill pill-neutre"}>{recu ? "✓ " : ""}{x.court}</span>
                      );
                    })}
                  </div>
                  <details>
                    <summary className="petit" style={{ cursor: "pointer", color: "var(--bleu)" }}>Cocher les sacrements reçus hors registre</summary>
                    <form action={modifierSacrementsMembre} className="rangee" style={{ gap: 6, marginTop: 8 }}>
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="familleId" value={famille.id} />
                      {SACR.map((x) => (
                        <label key={x.champ} className="choix" style={{ minHeight: 40, padding: "0 10px" }}>
                          <input type="checkbox" name={x.champ} defaultChecked={m[x.champ]} />{x.court}
                        </label>
                      ))}
                      <button className="btn btn-petit btn-second" type="submit">Enregistrer</button>
                    </form>
                  </details>
                </div>
              );
            })}
            <form action={ajouterMembre} className="formulaire" style={{ borderTop: "1px solid var(--ligne)", paddingTop: 12 }}>
              <input type="hidden" name="familleId" value={famille.id} />
              <strong>Ajouter un membre</strong>
              <div className="form-ligne">
                <label className="champ">Nom<input name="nom" defaultValue={famille.nom} required /></label>
                <label className="champ">Prénoms<input name="prenoms" required /></label>
              </div>
              <div className="form-ligne">
                <label className="champ">Sexe<select name="sexe" defaultValue=""><option value="">—</option><option>Homme</option><option>Femme</option></select></label>
                <label className="champ">Date de naissance<input type="date" name="dateNaissance" /></label>
                <label className="champ">Téléphone<input type="tel" name="telephone" /></label>
              </div>
              <fieldset>
                <legend>Sacrements déjà reçus</legend>
                <div className="rangee" style={{ gap: 6 }}>
                  {SACR.map((x) => (
                    <label key={x.champ} className="choix" style={{ minHeight: 40, padding: "0 10px" }}><input type="checkbox" name={x.champ} />{x.court}</label>
                  ))}
                </div>
              </fieldset>
              <button className="btn btn-petit" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter</button>
            </form>
          </section>
        ) : (
          <section className="carte">
            <h2>Nouvelle famille</h2>
            <form action={ajouterFamille} className="formulaire">
              <label className="champ">Nom de famille<input name="nom" required /></label>
              <label className="champ">CEB
                <select name="cebId" defaultValue={sp.ceb ?? ""}>
                  <option value="">Sans CEB</option>
                  {cebs.filter((c) => c.actif).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </label>
              <div className="form-ligne">
                <label className="champ">Quartier<input name="quartier" /></label>
                <label className="champ">Téléphone<input type="tel" name="telephone" /></label>
              </div>
              <button className="btn" type="submit" style={{ alignSelf: "flex-start" }}>Ajouter la famille</button>
            </form>
          </section>
        )}
      </div>
      {famille && <Link href="/admin/paroissiens" className="btn btn-ajout" style={{ alignSelf: "flex-start" }}>+ Nouvelle famille</Link>}
    </>
  );
}

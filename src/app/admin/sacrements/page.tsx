import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { aUnRole, ROLES_GESTION, utilisateurCourant } from "@/lib/auth";
import { dateNumerique, SACREMENTS, sacrementParSlug } from "@/lib/format";
import { ChoixPeriode } from "@/components/ChoixPeriode";

export const metadata = { title: "Registres des sacrements" };

export default async function Registres({ searchParams }: { searchParams: Promise<{ registre?: string; q?: string; annee?: string }> }) {
  const sp = await searchParams;
  const s = sacrementParSlug(sp.registre);
  const q = (sp.q ?? "").trim();
  const annee = /^\d{4}$/.test(sp.annee ?? "") ? Number(sp.annee) : null;
  const u = await utilisateurCourant();

  const where: Prisma.ActeSacrementWhereInput = {
    type: s.type,
    ...(annee ? { dateCelebration: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) } } : {}),
    ...(q
      ? {
          OR: ["nom", "prenoms", "conjointNom", "conjointPrenoms", "numero", "pere", "mere"].map((k) => ({ [k]: { contains: q, mode: "insensitive" } })),
        }
      : {}),
  };
  const [actes, comptes] = await Promise.all([
    db.acteSacrement.findMany({ where, orderBy: [{ dateCelebration: "desc" }, { numero: "desc" }], take: 300 }),
    db.acteSacrement.groupBy({ by: ["type"], _count: true }),
  ]);
  const nb = (t: string) => comptes.find((c) => c.type === t)?._count ?? 0;
  const mariage = s.type === "MARIAGE";

  return (
    <>
      <h1>Registres des sacrements</h1>
      <nav className="onglets" aria-label="Registre">
        {SACREMENTS.map((x) => (
          <Link key={x.slug} href={`/admin/sacrements?registre=${x.slug}`} aria-current={x.slug === s.slug ? "page" : undefined}>
            {x.registre} ({nb(x.type)})
          </Link>
        ))}
      </nav>
      <div className="rangee" style={{ justifyContent: "space-between" }}>
        <form className="form-ligne" style={{ flex: "1 1 520px", maxWidth: 720 }}>
          <input type="hidden" name="registre" value={s.slug} />
          <label className="champ">Rechercher<input name="q" defaultValue={q} placeholder="Nom, prénom, numéro, parents" /></label>
          {annee && <input type="hidden" name="annee" value={annee} />}
          <button className="btn btn-second" type="submit">Chercher</button>
        </form>
        <ChoixPeriode
          mode="annee"
          valeur={annee ? String(annee) : ""}
          libelle={annee ? `Année ${annee}` : "Toutes les années"}
          motif={`/admin/sacrements?registre=${s.slug}${q ? `&q=${encodeURIComponent(q)}` : ""}&annee={a}`}
          effacer={annee ? `/admin/sacrements?registre=${s.slug}${q ? `&q=${encodeURIComponent(q)}` : ""}` : undefined}
        />
        {aUnRole(u, ROLES_GESTION) && <Link className="btn" href={`/admin/sacrements/nouveau?registre=${s.slug}`}>+ Nouvel acte de {s.libelle.toLowerCase()}</Link>}
      </div>
      <div className="tableau-boite">
        <table style={{ minWidth: 720 }}>
          <thead>
            <tr><th>N°</th><th>Date</th><th>{mariage ? "Époux" : "Nom et prénoms"}</th>{mariage && <th>Épouse</th>}<th>{mariage ? "Témoins" : "Parents"}</th><th>Célébrant</th></tr>
          </thead>
          <tbody>
            {actes.length === 0 && <tr><td colSpan={6} className="muted">Aucun acte {q || annee ? "trouvé" : "dans ce registre pour l'instant"}.</td></tr>}
            {actes.map((a) => (
              <tr key={a.id}>
                <td style={{ whiteSpace: "nowrap" }}><Link href={`/admin/sacrements/${a.id}`}>{a.numero}</Link></td>
                <td style={{ whiteSpace: "nowrap" }}>{dateNumerique(a.dateCelebration)}</td>
                <td style={{ fontWeight: 500 }}><Link href={`/admin/sacrements/${a.id}`} style={{ color: "inherit" }}>{a.nom} {a.prenoms}</Link></td>
                {mariage && <td>{a.conjointNom} {a.conjointPrenoms}</td>}
                <td className="muted">{mariage ? a.temoins : [a.pere, a.mere].filter(Boolean).join(" et ")}</td>
                <td>{a.celebrant}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

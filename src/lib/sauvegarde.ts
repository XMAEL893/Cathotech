import { gunzipSync, gzipSync } from "node:zlib";
import { db } from "@/lib/db";

/**
 * Sauvegarde complète de la base : toutes les tables, lues directement dans PostgreSQL,
 * pour que les tables ajoutées plus tard soient sauvegardées sans rien changer ici.
 */

type Fk = { table: string; parent: string; colonne: string };

async function structure() {
  const tables = (
    await db.$queryRaw<{ t: string }[]>`SELECT tablename AS t FROM pg_tables WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations' ORDER BY tablename`
  ).map((r) => r.t);
  const fks = await db.$queryRaw<Fk[]>`
    SELECT c.conrelid::regclass::text AS "table", c.confrelid::regclass::text AS parent, a.attname AS colonne
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace`;
  const nu = (s: string) => s.replace(/^"|"$/g, "");
  const liens = fks.map((f) => ({ table: nu(f.table), parent: nu(f.parent), colonne: f.colonne }));
  // Ordre d'insertion : les tables « parentes » avant celles qui y font référence.
  const ordre: string[] = [];
  const vues = new Set<string>();
  const visiter = (t: string, pile: Set<string>) => {
    if (vues.has(t) || pile.has(t)) return;
    pile.add(t);
    for (const l of liens) if (l.table === t && l.parent !== t) visiter(l.parent, pile);
    pile.delete(t);
    vues.add(t);
    ordre.push(t);
  };
  for (const t of tables) visiter(t, new Set());
  const autoRef = new Map<string, string[]>();
  for (const l of liens) if (l.table === l.parent) autoRef.set(l.table, [...(autoRef.get(l.table) ?? []), l.colonne]);
  return { ordre: ordre.filter((t) => tables.includes(t)), autoRef };
}

async function derniereMigration() {
  const r = await db.$queryRaw<{ n: string }[]>`SELECT migration_name AS n FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name DESC LIMIT 1`;
  return r[0]?.n ?? "";
}

export type Sauvegarde = { application: "CATHOTech"; version: 1; creeLe: string; migration: string; paroisse: string; tables: Record<string, unknown[]> };

export async function creerSauvegarde() {
  const { ordre } = await structure();
  const tables: Record<string, unknown[]> = {};
  for (const t of ordre) {
    const r = await db.$queryRawUnsafe<{ j: unknown[] }[]>(`SELECT coalesce(json_agg(x), '[]'::json) AS j FROM "${t}" x`);
    tables[t] = r[0].j;
  }
  const p = await db.parametres.findUnique({ where: { id: 1 } });
  const s: Sauvegarde = { application: "CATHOTech", version: 1, creeLe: new Date().toISOString(), migration: await derniereMigration(), paroisse: p?.nomParoisse ?? "", tables };
  return gzipSync(Buffer.from(JSON.stringify(s)));
}

export function lireSauvegarde(fichier: Buffer): Sauvegarde {
  let texte: string;
  try {
    texte = (fichier[0] === 0x1f && fichier[1] === 0x8b ? gunzipSync(fichier) : fichier).toString("utf8");
  } catch {
    throw new Error("Ce fichier est abîmé ou n'est pas une sauvegarde CATHOTech.");
  }
  let s: Sauvegarde;
  try {
    s = JSON.parse(texte);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde CATHOTech.");
  }
  if (s?.application !== "CATHOTech" || !s.tables) throw new Error("Ce fichier n'est pas une sauvegarde CATHOTech.");
  return s;
}

/** Remplace TOUTES les données actuelles par celles de la sauvegarde. Tout ou rien : en cas d'erreur, rien n'est changé. */
export async function restaurerSauvegarde(s: Sauvegarde) {
  if (s.migration !== (await derniereMigration())) {
    throw new Error("Cette sauvegarde vient d'une autre version du logiciel. Elle ne peut pas être restaurée telle quelle : contactez la personne qui installe CATHOTech.");
  }
  const { ordre, autoRef } = await structure();
  const inconnues = Object.keys(s.tables).filter((t) => !ordre.includes(t));
  if (inconnues.length) throw new Error("Cette sauvegarde ne correspond pas à ce logiciel.");
  let lignes = 0;
  await db.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`TRUNCATE ${ordre.map((t) => `"${t}"`).join(", ")} CASCADE`);
      for (const t of ordre) {
        const rows = (s.tables[t] ?? []) as Record<string, unknown>[];
        const cols = autoRef.get(t) ?? [];
        for (let i = 0; i < rows.length; i += 500) {
          const lot = rows.slice(i, i + 500);
          // Les liens d'une ligne vers une autre ligne de la même table sont remis ensuite.
          const sans = cols.length ? lot.map((r) => ({ ...r, ...Object.fromEntries(cols.map((c) => [c, null])) })) : lot;
          await tx.$executeRawUnsafe(`INSERT INTO "${t}" SELECT * FROM json_populate_recordset(null::"${t}", $1::json)`, JSON.stringify(sans));
        }
        for (const c of cols) {
          await tx.$executeRawUnsafe(
            `UPDATE "${t}" x SET "${c}" = j."${c}" FROM json_populate_recordset(null::"${t}", $1::json) j WHERE x.id = j.id AND j."${c}" IS NOT NULL`,
            JSON.stringify(rows),
          );
        }
        lignes += rows.length;
      }
    },
    { timeout: 55_000, maxWait: 10_000 },
  );
  return lignes;
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerRole, ROLES_GESTION } from "@/lib/auth";
import { MODES_CAISSE } from "@/lib/compta";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const montant = (f: FormData, k: string) => Math.round(Number(txt(f, k).replace(/[\s.]/g, "")) || 0);
const jour = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);
function fin(chemin: string, msg: string, erreur = false): never {
  revalidatePath("/admin/comptabilite");
  redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}${erreur ? "erreur" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function ajouterOperation(form: FormData) {
  const u = await exigerRole(ROLES_GESTION);
  const retour = txt(form, "retour") || "/admin/comptabilite";
  const date = jour(txt(form, "date"));
  const rubrique = await db.rubriqueCompta.findUnique({ where: { id: txt(form, "rubriqueId") } });
  const m = montant(form, "montant");
  const mode = MODES_CAISSE.includes(txt(form, "mode")) ? txt(form, "mode") : "Espèces";
  if (!date) fin(retour, "Indiquez la date.", true);
  if (!rubrique || !rubrique.actif) fin(retour, "Choisissez une rubrique.", true);
  if (rubrique.code && rubrique.code !== "REVERSEMENT_DIOCESE") {
    fin(retour, `« ${rubrique.nom} » est comptée automatiquement depuis l'application : enregistrez-la plutôt dans son menu.`, true);
  }
  if (m <= 0) fin(retour, "Indiquez un montant.", true);
  await db.operationCaisse.create({
    data: {
      date,
      rubriqueId: rubrique.id,
      libelle: txt(form, "libelle") || rubrique.nom,
      montant: m,
      mode,
      piece: txt(form, "piece") || null,
      saisiParId: u.id,
    },
  });
  fin(retour, `${rubrique.sens === "RECETTE" ? "Recette" : "Dépense"} de ${m.toLocaleString("fr-FR")} F CFA enregistrée.`);
}

export async function supprimerOperation(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const retour = txt(form, "retour") || "/admin/comptabilite";
  await db.operationCaisse.delete({ where: { id: txt(form, "id") } }).catch(() => null);
  fin(retour, "Opération supprimée.");
}

export async function enregistrerRubrique(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const P = "/admin/comptabilite/rubriques";
  const id = txt(form, "id");
  const nom = txt(form, "nom");
  const partDiocese = Math.min(100, Math.max(0, montant(form, "partDiocese")));
  if (!nom) fin(P, "Indiquez le nom de la rubrique.", true);
  try {
    if (id) {
      await db.rubriqueCompta.update({ where: { id }, data: { nom, partDiocese, actif: form.get("actif") === "on" } });
    } else {
      const sens = txt(form, "sens") === "DEPENSE" ? "DEPENSE" : "RECETTE";
      await db.rubriqueCompta.create({ data: { nom, sens, partDiocese: sens === "RECETTE" ? partDiocese : 0 } });
    }
  } catch {
    fin(P, "Une rubrique porte déjà ce nom.", true);
  }
  fin(P, id ? "Rubrique mise à jour." : "Rubrique ajoutée.");
}

export async function reglerCaisse(form: FormData) {
  await exigerRole(ROLES_GESTION);
  const P = "/admin/comptabilite/rubriques";
  await db.parametres.upsert({
    where: { id: 1 },
    update: { soldeInitial: montant(form, "soldeInitial"), debutCompta: jour(txt(form, "debutCompta")) },
    create: { id: 1, soldeInitial: montant(form, "soldeInitial"), debutCompta: jour(txt(form, "debutCompta")) },
  });
  fin(P, "Solde de départ enregistré.");
}

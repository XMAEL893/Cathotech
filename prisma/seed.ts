import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

/**
 * Données de départ : un compte administrateur et quelques réglages d'exemple.
 * Tout se modifie ensuite depuis l'écran Paramètres.
 * Le mot de passe administrateur est à changer dès la première connexion.
 */
async function main() {
  await db.parametres.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  const types = [
    { nom: "Messe simple", montant: 5000, nbMesses: 1, ordre: 1 },
    { nom: "Neuvaine", montant: 45000, nbMesses: 9, ordre: 2 },
    { nom: "Trentain", montant: 150000, nbMesses: 30, ordre: 3 },
  ];
  for (const t of types) await db.typeOffrande.upsert({ where: { nom: t.nom }, update: {}, create: t });

  // Rubriques de comptabilité : celles alimentées par l'application, puis des exemples modifiables.
  const auto = [
    { code: "MESSES", nom: "Offrandes de messe", ordre: 10 },
    { code: "DIME", nom: "Dîme", ordre: 20 },
    { code: "DENIER_DU_CULTE", nom: "Denier du culte", ordre: 30 },
    { code: "DON", nom: "Dons", ordre: 40 },
    { code: "EXTRAITS", nom: "Extraits d'actes", ordre: 45 },
    { code: "REDEVANCES", nom: "Contributions des mouvements", ordre: 47 },
    { code: "LOYERS", nom: "Loyers des magasins et locaux", ordre: 48 },
  ];
  const premiereFois = (await db.rubriqueCompta.count()) === 0;
  for (const r of auto) {
    await db.rubriqueCompta.upsert({ where: { code: r.code }, update: {}, create: { ...r, sens: "RECETTE" } });
  }
  if (premiereFois) {
    const recettes = ["Quête dominicale", "Quête de semaine", "Quête impérée (diocèse)", "Casuel (baptêmes, mariages, obsèques)", "Location de salles", "Autres recettes"];
    const depenses = ["Électricité et eau", "Entretien et réparations", "Liturgie (hosties, vin, cierges)", "Salaires et indemnités", "Pastorale et formation", "Charité et aide aux pauvres", "Fournitures de bureau", "Reversement au diocèse", "Autres dépenses"];
    for (const [i, nom] of recettes.entries()) {
      await db.rubriqueCompta.create({ data: { nom, sens: "RECETTE", ordre: 50 + i, partDiocese: nom.startsWith("Quête impérée") ? 100 : 0 } });
    }
    for (const [i, nom] of depenses.entries()) {
      await db.rubriqueCompta.create({ data: { nom, sens: "DEPENSE", ordre: 10 + i, code: nom === "Reversement au diocèse" ? "REVERSEMENT_DIOCESE" : null } });
    }
  }

  // Même format que l'écran de connexion : chiffres et « + » seulement (espaces, points et tirets retirés).
  const telAdmin = (process.env.ADMIN_TELEPHONE ?? "0700000000").replace(/[^\d+]/g, "") || "0700000000";
  const enLigne = !!process.env.VERCEL || process.env.NODE_ENV === "production";
  const mdpAdmin = process.env.ADMIN_MOT_DE_PASSE || (enLigne ? "" : "cathotech2026");
  if (!mdpAdmin) {
    throw new Error("Définissez ADMIN_MOT_DE_PASSE (8 caractères minimum) avant la mise en ligne.");
  }
  await db.utilisateur.upsert({
    where: { telephone: telAdmin },
    update: {},
    create: {
      telephone: telAdmin,
      motDePasse: await bcrypt.hash(mdpAdmin, 10),
      nom: "Administrateur",
      prenoms: "Paroisse",
      roles: ["ADMIN", "SECRETARIAT"],
    },
  });

  if (process.env.SEED_EXEMPLES === "1") {
    const cebs = ["CEB Saint-Joseph", "CEB Sainte-Thérèse", "CEB Saint-Pierre", "CEB Notre-Dame"];
    for (const nom of cebs) await db.ceb.upsert({ where: { nom }, update: {}, create: { nom } });
    for (const nom of ["Légion de Marie", "Chorale Sainte-Cécile", "Renouveau charismatique"]) {
      await db.mouvement.upsert({ where: { nom }, update: {}, create: { nom } });
    }
  }
  console.log(`Compte administrateur : ${telAdmin} (mot de passe à changer après la première connexion)`);
}

main().finally(() => db.$disconnect());

-- CreateEnum
CREATE TYPE "StatutDossierMariage" AS ENUM ('DEMANDE', 'EN_PREPARATION', 'BANS_PUBLIES', 'PRET', 'CELEBRE', 'ANNULE');

-- CreateEnum
CREATE TYPE "StatutFunerailles" AS ENUM ('DEMANDE', 'CONFIRMEES', 'CELEBREES', 'ANNULEES');

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "etapesMariage" TEXT[] DEFAULT ARRAY['Premier entretien avec le prêtre', 'Préparation au mariage (sessions)', 'Entretien canonique des fiancés', 'Publication des bans (3 dimanches)', 'Répétition de la célébration']::TEXT[],
ADD COLUMN     "piecesMariage" TEXT[] DEFAULT ARRAY['Extrait d''acte de naissance de chacun (moins de 3 mois)', 'Extrait de baptême de chacun (moins de 6 mois)', 'Certificat de confirmation', 'Photocopie des pièces d''identité', 'Deux photos d''identité de chacun', 'Certificat de préparation au mariage', 'Pièces d''identité des témoins']::TEXT[];

-- CreateTable
CREATE TABLE "DossierMariage" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "statut" "StatutDossierMariage" NOT NULL DEFAULT 'DEMANDE',
    "nomEpoux" TEXT NOT NULL,
    "prenomsEpoux" TEXT NOT NULL,
    "telEpoux" TEXT,
    "nomEpouse" TEXT NOT NULL,
    "prenomsEpouse" TEXT NOT NULL,
    "telEpouse" TEXT,
    "dateSouhaitee" DATE,
    "heure" TEXT,
    "lieu" TEXT,
    "celebrant" TEXT,
    "piecesRecues" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "etapesFaites" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bansPubliesLe" TIMESTAMP(3),
    "notes" TEXT,
    "message" TEXT,
    "utilisateurId" TEXT,
    "acteId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DossierMariage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DossierFunerailles" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "statut" "StatutFunerailles" NOT NULL DEFAULT 'DEMANDE',
    "nomDefunt" TEXT NOT NULL,
    "prenomsDefunt" TEXT NOT NULL,
    "sexe" TEXT,
    "age" INTEGER,
    "dateDeces" DATE,
    "cebId" TEXT,
    "dateLevee" TIMESTAMP(3),
    "dateCelebration" TIMESTAMP(3),
    "lieu" TEXT,
    "inhumation" TEXT,
    "celebrant" TEXT,
    "contactNom" TEXT NOT NULL,
    "contactTel" TEXT NOT NULL,
    "message" TEXT,
    "notes" TEXT,
    "utilisateurId" TEXT,
    "acteId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DossierFunerailles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DossierMariage_reference_key" ON "DossierMariage"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "DossierFunerailles_reference_key" ON "DossierFunerailles"("reference");

-- AddForeignKey
ALTER TABLE "DossierMariage" ADD CONSTRAINT "DossierMariage_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DossierMariage" ADD CONSTRAINT "DossierMariage_acteId_fkey" FOREIGN KEY ("acteId") REFERENCES "ActeSacrement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DossierFunerailles" ADD CONSTRAINT "DossierFunerailles_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DossierFunerailles" ADD CONSTRAINT "DossierFunerailles_acteId_fkey" FOREIGN KEY ("acteId") REFERENCES "ActeSacrement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "StatutCatechumene" AS ENUM ('INSCRIT', 'ADMIS', 'SACREMENT_RECU', 'ABANDON');

-- CreateTable
CREATE TABLE "GroupeCatechese" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "niveau" TEXT NOT NULL,
    "sacrementVise" "TypeSacrement",
    "catechistes" TEXT,
    "horaire" TEXT,
    "lieu" TEXT,
    "anneePastorale" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GroupeCatechese_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InscriptionCatechese" (
    "id" TEXT NOT NULL,
    "groupeId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "dateNaissance" DATE,
    "parent" TEXT,
    "telephone" TEXT,
    "baptise" BOOLEAN NOT NULL DEFAULT false,
    "baptemeLieu" TEXT,
    "statut" "StatutCatechumene" NOT NULL DEFAULT 'INSCRIT',
    "utilisateurId" TEXT,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InscriptionCatechese_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeanceCatechese" (
    "id" TEXT NOT NULL,
    "groupeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "theme" TEXT,

    CONSTRAINT "SeanceCatechese_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PresenceCatechese" (
    "id" TEXT NOT NULL,
    "seanceId" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "present" BOOLEAN NOT NULL,

    CONSTRAINT "PresenceCatechese_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PresenceCatechese_seanceId_inscriptionId_key" ON "PresenceCatechese"("seanceId", "inscriptionId");

-- AddForeignKey
ALTER TABLE "InscriptionCatechese" ADD CONSTRAINT "InscriptionCatechese_groupeId_fkey" FOREIGN KEY ("groupeId") REFERENCES "GroupeCatechese"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeanceCatechese" ADD CONSTRAINT "SeanceCatechese_groupeId_fkey" FOREIGN KEY ("groupeId") REFERENCES "GroupeCatechese"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresenceCatechese" ADD CONSTRAINT "PresenceCatechese_seanceId_fkey" FOREIGN KEY ("seanceId") REFERENCES "SeanceCatechese"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresenceCatechese" ADD CONSTRAINT "PresenceCatechese_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "InscriptionCatechese"("id") ON DELETE CASCADE ON UPDATE CASCADE;

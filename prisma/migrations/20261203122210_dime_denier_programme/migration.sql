-- CreateEnum
CREATE TYPE "TypeContribution" AS ENUM ('DIME', 'DENIER_DU_CULTE', 'DON');

-- CreateEnum
CREATE TYPE "StatutContribution" AS ENUM ('EN_ATTENTE_PAIEMENT', 'PAYEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "CategorieEvenement" AS ENUM ('MESSE', 'CELEBRATION', 'ACTIVITE', 'RETRAITE', 'FETE', 'AUTRE');

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "montantDenier" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Contribution" (
    "id" TEXT NOT NULL,
    "numeroRecu" TEXT NOT NULL,
    "type" "TypeContribution" NOT NULL,
    "montant" INTEGER NOT NULL,
    "annee" INTEGER NOT NULL,
    "periode" TEXT,
    "nomDonateur" TEXT NOT NULL,
    "statut" "StatutContribution" NOT NULL DEFAULT 'EN_ATTENTE_PAIEMENT',
    "modePaiement" "ModePaiement",
    "telephonePaiement" TEXT,
    "transactionId" TEXT,
    "utilisateurId" TEXT,
    "cebId" TEXT,
    "saisieParId" TEXT,
    "payeeLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evenement" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3),
    "lieu" TEXT,
    "categorie" "CategorieEvenement" NOT NULL DEFAULT 'ACTIVITE',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evenement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_numeroRecu_key" ON "Contribution"("numeroRecu");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_transactionId_key" ON "Contribution"("transactionId");

-- CreateIndex
CREATE INDEX "Contribution_annee_type_idx" ON "Contribution"("annee", "type");

-- CreateIndex
CREATE INDEX "Evenement_debut_idx" ON "Evenement"("debut");

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

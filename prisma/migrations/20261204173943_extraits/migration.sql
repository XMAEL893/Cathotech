-- CreateEnum
CREATE TYPE "StatutExtrait" AS ENUM ('EN_ATTENTE_PAIEMENT', 'A_PREPARER', 'PRET', 'RETIRE', 'INTROUVABLE', 'ANNULE');

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "tarifExtrait" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "DemandeExtrait" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "type" "TypeSacrement" NOT NULL,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "dateNaissance" DATE,
    "pere" TEXT,
    "mere" TEXT,
    "dateSacrement" TEXT,
    "lieuSacrement" TEXT,
    "motif" TEXT,
    "copies" INTEGER NOT NULL DEFAULT 1,
    "montant" INTEGER NOT NULL,
    "statut" "StatutExtrait" NOT NULL DEFAULT 'EN_ATTENTE_PAIEMENT',
    "modePaiement" "ModePaiement",
    "telephonePaiement" TEXT,
    "transactionId" TEXT,
    "payeeLe" TIMESTAMP(3),
    "demandeur" TEXT NOT NULL,
    "telephone" TEXT,
    "utilisateurId" TEXT,
    "acteId" TEXT,
    "note" TEXT,
    "traiteLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DemandeExtrait_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DemandeExtrait_reference_key" ON "DemandeExtrait"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "DemandeExtrait_transactionId_key" ON "DemandeExtrait"("transactionId");

-- CreateIndex
CREATE INDEX "DemandeExtrait_statut_idx" ON "DemandeExtrait"("statut");

-- AddForeignKey
ALTER TABLE "DemandeExtrait" ADD CONSTRAINT "DemandeExtrait_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeExtrait" ADD CONSTRAINT "DemandeExtrait_acteId_fkey" FOREIGN KEY ("acteId") REFERENCES "ActeSacrement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Mouvement" ADD COLUMN     "redevance" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "redevanceDepuis" TEXT,
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'Mouvement';

-- CreateTable
CREATE TABLE "VersementMouvement" (
    "id" TEXT NOT NULL,
    "numeroRecu" TEXT NOT NULL,
    "mouvementId" TEXT NOT NULL,
    "mois" TEXT[],
    "montant" INTEGER NOT NULL,
    "statut" "StatutContribution" NOT NULL DEFAULT 'EN_ATTENTE_PAIEMENT',
    "modePaiement" "ModePaiement",
    "telephonePaiement" TEXT,
    "transactionId" TEXT,
    "payeLe" TIMESTAMP(3),
    "utilisateurId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VersementMouvement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VersementMouvement_numeroRecu_key" ON "VersementMouvement"("numeroRecu");

-- CreateIndex
CREATE UNIQUE INDEX "VersementMouvement_transactionId_key" ON "VersementMouvement"("transactionId");

-- CreateIndex
CREATE INDEX "VersementMouvement_mouvementId_statut_idx" ON "VersementMouvement"("mouvementId", "statut");

-- AddForeignKey
ALTER TABLE "VersementMouvement" ADD CONSTRAINT "VersementMouvement_mouvementId_fkey" FOREIGN KEY ("mouvementId") REFERENCES "Mouvement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersementMouvement" ADD CONSTRAINT "VersementMouvement_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

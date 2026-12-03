-- AlterTable
ALTER TABLE "ActiviteMouvement" ADD COLUMN     "compteRendu" TEXT,
ADD COLUMN     "nbPresents" INTEGER;

-- AlterTable
ALTER TABLE "Mouvement" ADD COLUMN     "cotisation" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "MembreMouvement" (
    "id" TEXT NOT NULL,
    "mouvementId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "telephone" TEXT,
    "fonction" TEXT,
    "utilisateurId" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "enAttente" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MembreMouvement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CotisationMouvement" (
    "id" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "periode" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mode" "ModePaiement" NOT NULL DEFAULT 'ESPECES',

    CONSTRAINT "CotisationMouvement_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "MembreMouvement" ADD CONSTRAINT "MembreMouvement_mouvementId_fkey" FOREIGN KEY ("mouvementId") REFERENCES "Mouvement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CotisationMouvement" ADD CONSTRAINT "CotisationMouvement_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "MembreMouvement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

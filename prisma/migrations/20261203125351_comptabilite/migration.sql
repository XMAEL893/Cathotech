-- CreateEnum
CREATE TYPE "SensOperation" AS ENUM ('RECETTE', 'DEPENSE');

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "debutCompta" TIMESTAMP(3),
ADD COLUMN     "nomDiocese" TEXT NOT NULL DEFAULT '[Nom du diocèse]',
ADD COLUMN     "soldeInitial" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "RubriqueCompta" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "sens" "SensOperation" NOT NULL,
    "code" TEXT,
    "partDiocese" INTEGER NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 100,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RubriqueCompta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperationCaisse" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "rubriqueId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'Espèces',
    "piece" TEXT,
    "saisiParId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OperationCaisse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RubriqueCompta_code_key" ON "RubriqueCompta"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RubriqueCompta_nom_sens_key" ON "RubriqueCompta"("nom", "sens");

-- CreateIndex
CREATE INDEX "OperationCaisse_date_idx" ON "OperationCaisse"("date");

-- AddForeignKey
ALTER TABLE "OperationCaisse" ADD CONSTRAINT "OperationCaisse_rubriqueId_fkey" FOREIGN KEY ("rubriqueId") REFERENCES "RubriqueCompta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationCaisse" ADD CONSTRAINT "OperationCaisse_saisiParId_fkey" FOREIGN KEY ("saisiParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

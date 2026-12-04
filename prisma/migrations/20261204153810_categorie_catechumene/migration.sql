-- CreateEnum
CREATE TYPE "CategorieCatechumene" AS ENUM ('ENFANT', 'JEUNE', 'ADULTE');

-- AlterTable
ALTER TABLE "Contribution" ADD COLUMN     "inscriptionId" TEXT;

-- AlterTable
ALTER TABLE "InscriptionCatechese" ADD COLUMN     "categorie" "CategorieCatechumene" NOT NULL DEFAULT 'ENFANT';

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "denierAdulte" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "denierEnfant" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "denierJeune" INTEGER NOT NULL DEFAULT 0;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "InscriptionCatechese"("id") ON DELETE SET NULL ON UPDATE CASCADE;

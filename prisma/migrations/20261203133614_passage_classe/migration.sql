-- CreateEnum
CREATE TYPE "DecisionFinAnnee" AS ENUM ('PASSE', 'REDOUBLE');

-- AlterTable
ALTER TABLE "InscriptionCatechese" ADD COLUMN     "decision" "DecisionFinAnnee",
ADD COLUMN     "suiteCreee" BOOLEAN NOT NULL DEFAULT false;

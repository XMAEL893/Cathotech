-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "espaces" TEXT[] DEFAULT ARRAY[]::TEXT[];

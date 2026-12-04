-- CreateEnum
CREATE TYPE "EtatBien" AS ENUM ('NEUF', 'BON', 'USAGE', 'A_REPARER', 'HORS_SERVICE');

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "categoriesBiens" TEXT[] DEFAULT ARRAY['Objets liturgiques', 'Vêtements liturgiques', 'Livres', 'Mobilier', 'Sonorisation', 'Informatique', 'Électroménager', 'Véhicules', 'Outillage', 'Autre']::TEXT[];

-- CreateTable
CREATE TABLE "Bien" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "emplacement" TEXT,
    "etat" "EtatBien" NOT NULL DEFAULT 'BON',
    "valeur" INTEGER,
    "dateAcquisition" DATE,
    "origine" TEXT,
    "numeroSerie" TEXT,
    "notes" TEXT,
    "sorti" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bien_pkey" PRIMARY KEY ("id")
);

-- CreateEnum
CREATE TYPE "StatutReservation" AS ENUM ('EN_ATTENTE', 'CONFIRMEE', 'REFUSEE', 'ANNULEE');

-- CreateTable
CREATE TABLE "Ressource" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "salle" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "tarif" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Ressource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reservation" (
    "id" TEXT NOT NULL,
    "ressourceId" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "objet" TEXT NOT NULL,
    "demandeur" TEXT NOT NULL,
    "telephone" TEXT,
    "utilisateurId" TEXT,
    "statut" "StatutReservation" NOT NULL DEFAULT 'EN_ATTENTE',
    "note" TEXT,
    "montant" INTEGER NOT NULL DEFAULT 0,
    "encaisse" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Ressource_nom_key" ON "Ressource"("nom");

-- CreateIndex
CREATE INDEX "Reservation_ressourceId_debut_idx" ON "Reservation"("ressourceId", "debut");

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_ressourceId_fkey" FOREIGN KEY ("ressourceId") REFERENCES "Ressource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'SECRETARIAT', 'PRETRE', 'RESPONSABLE_CEB', 'RESPONSABLE_MOUVEMENT', 'PAROISSIEN');

-- CreateEnum
CREATE TYPE "StatutDemande" AS ENUM ('EN_ATTENTE_PAIEMENT', 'PAYEE', 'VALIDEE', 'CELEBREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "ModePaiement" AS ENUM ('ORANGE_MONEY', 'MTN_MOMO', 'MOOV_MONEY', 'WAVE', 'ESPECES');

-- CreateEnum
CREATE TYPE "TypeTour" AS ENUM ('NETTOYAGE', 'REPAS_PRETRES');

-- CreateTable
CREATE TABLE "Parametres" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nomParoisse" TEXT NOT NULL DEFAULT '[Nom de la paroisse]',
    "horaires" TEXT NOT NULL DEFAULT 'Lundi au vendredi : 6h30
Samedi : 18h30
Dimanche : 7h00 · 9h30 · 18h00',
    "joursRepas" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6]::INTEGER[],
    "repasDetail" TEXT NOT NULL DEFAULT 'Midi et soir',
    "joursNettoyage" INTEGER[] DEFAULT ARRAY[6]::INTEGER[],

    CONSTRAINT "Parametres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "motDePasse" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "roles" "Role"[] DEFAULT ARRAY['PAROISSIEN']::"Role"[],
    "cebId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ceb" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "quartier" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ceb_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Famille" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "quartier" TEXT,
    "telephone" TEXT,
    "cebId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Famille_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Paroissien" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "telephone" TEXT,
    "dateNaissance" TIMESTAMP(3),
    "sexe" TEXT,
    "familleId" TEXT,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Paroissien_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mouvement" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mouvement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActiviteMouvement" (
    "id" TEXT NOT NULL,
    "mouvementId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "lieu" TEXT,

    CONSTRAINT "ActiviteMouvement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TypeOffrande" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "nbMesses" INTEGER NOT NULL DEFAULT 1,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TypeOffrande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DemandeMesse" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "intention" TEXT NOT NULL,
    "demandeur" TEXT NOT NULL,
    "dateSouhaitee" TIMESTAMP(3) NOT NULL,
    "heure" TEXT,
    "typeId" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "statut" "StatutDemande" NOT NULL DEFAULT 'EN_ATTENTE_PAIEMENT',
    "modePaiement" "ModePaiement",
    "telephonePaiement" TEXT,
    "transactionId" TEXT,
    "utilisateurId" TEXT,
    "saisieParId" TEXT,
    "payeeLe" TIMESTAMP(3),
    "valideeLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DemandeMesse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TourPlanning" (
    "id" TEXT NOT NULL,
    "type" "TypeTour" NOT NULL,
    "date" DATE NOT NULL,
    "cebId" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "TourPlanning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Annonce" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "publieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expireLe" TIMESTAMP(3),

    CONSTRAINT "Annonce_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ResponsablesCeb" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ResponsablesCeb_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ResponsablesMouvement" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ResponsablesMouvement_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_telephone_key" ON "Utilisateur"("telephone");

-- CreateIndex
CREATE UNIQUE INDEX "Ceb_nom_key" ON "Ceb"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "Mouvement_nom_key" ON "Mouvement"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "TypeOffrande_nom_key" ON "TypeOffrande"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "DemandeMesse_reference_key" ON "DemandeMesse"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "DemandeMesse_transactionId_key" ON "DemandeMesse"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "TourPlanning_type_date_key" ON "TourPlanning"("type", "date");

-- CreateIndex
CREATE INDEX "_ResponsablesCeb_B_index" ON "_ResponsablesCeb"("B");

-- CreateIndex
CREATE INDEX "_ResponsablesMouvement_B_index" ON "_ResponsablesMouvement"("B");

-- AddForeignKey
ALTER TABLE "Utilisateur" ADD CONSTRAINT "Utilisateur_cebId_fkey" FOREIGN KEY ("cebId") REFERENCES "Ceb"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Famille" ADD CONSTRAINT "Famille_cebId_fkey" FOREIGN KEY ("cebId") REFERENCES "Ceb"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paroissien" ADD CONSTRAINT "Paroissien_familleId_fkey" FOREIGN KEY ("familleId") REFERENCES "Famille"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiviteMouvement" ADD CONSTRAINT "ActiviteMouvement_mouvementId_fkey" FOREIGN KEY ("mouvementId") REFERENCES "Mouvement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeMesse" ADD CONSTRAINT "DemandeMesse_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "TypeOffrande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeMesse" ADD CONSTRAINT "DemandeMesse_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeMesse" ADD CONSTRAINT "DemandeMesse_saisieParId_fkey" FOREIGN KEY ("saisieParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourPlanning" ADD CONSTRAINT "TourPlanning_cebId_fkey" FOREIGN KEY ("cebId") REFERENCES "Ceb"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ResponsablesCeb" ADD CONSTRAINT "_ResponsablesCeb_A_fkey" FOREIGN KEY ("A") REFERENCES "Ceb"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ResponsablesCeb" ADD CONSTRAINT "_ResponsablesCeb_B_fkey" FOREIGN KEY ("B") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ResponsablesMouvement" ADD CONSTRAINT "_ResponsablesMouvement_A_fkey" FOREIGN KEY ("A") REFERENCES "Mouvement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ResponsablesMouvement" ADD CONSTRAINT "_ResponsablesMouvement_B_fkey" FOREIGN KEY ("B") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

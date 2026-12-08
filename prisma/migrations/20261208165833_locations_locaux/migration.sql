-- CreateTable
CREATE TABLE "Local" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "emplacement" TEXT,
    "loyer" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Local_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "localId" TEXT NOT NULL,
    "locataire" TEXT NOT NULL,
    "telephone" TEXT,
    "utilisateurId" TEXT,
    "activite" TEXT,
    "loyer" INTEGER NOT NULL,
    "caution" INTEGER NOT NULL DEFAULT 0,
    "debut" TEXT NOT NULL,
    "fin" TEXT,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersementLoyer" (
    "id" TEXT NOT NULL,
    "numeroRecu" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "mois" TEXT[],
    "montant" INTEGER NOT NULL,
    "statut" "StatutContribution" NOT NULL DEFAULT 'EN_ATTENTE_PAIEMENT',
    "modePaiement" "ModePaiement",
    "telephonePaiement" TEXT,
    "transactionId" TEXT,
    "payeLe" TIMESTAMP(3),
    "saisiParId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VersementLoyer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Local_nom_key" ON "Local"("nom");

-- CreateIndex
CREATE INDEX "Location_localId_idx" ON "Location"("localId");

-- CreateIndex
CREATE UNIQUE INDEX "VersementLoyer_numeroRecu_key" ON "VersementLoyer"("numeroRecu");

-- CreateIndex
CREATE UNIQUE INDEX "VersementLoyer_transactionId_key" ON "VersementLoyer"("transactionId");

-- CreateIndex
CREATE INDEX "VersementLoyer_locationId_statut_idx" ON "VersementLoyer"("locationId", "statut");

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_localId_fkey" FOREIGN KEY ("localId") REFERENCES "Local"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersementLoyer" ADD CONSTRAINT "VersementLoyer_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

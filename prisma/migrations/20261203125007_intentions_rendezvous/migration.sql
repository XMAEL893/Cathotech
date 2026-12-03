-- CreateTable
CREATE TABLE "IntentionPriere" (
    "id" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "publique" BOOLEAN NOT NULL DEFAULT false,
    "validee" BOOLEAN NOT NULL DEFAULT false,
    "prieeLe" TIMESTAMP(3),
    "utilisateurId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntentionPriere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreneauRendezVous" (
    "id" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "dureeMin" INTEGER NOT NULL DEFAULT 30,
    "pretre" TEXT NOT NULL,
    "lieu" TEXT,
    "reserveParId" TEXT,
    "motif" TEXT,
    "annule" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreneauRendezVous_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CreneauRendezVous_debut_idx" ON "CreneauRendezVous"("debut");

-- AddForeignKey
ALTER TABLE "CreneauRendezVous" ADD CONSTRAINT "CreneauRendezVous_reserveParId_fkey" FOREIGN KEY ("reserveParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

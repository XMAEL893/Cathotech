-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "vapidPrivate" TEXT,
ADD COLUMN     "vapidPublic" TEXT;

-- CreateTable
CREATE TABLE "EnvoiNotification" (
    "id" TEXT NOT NULL,
    "annonceId" TEXT,
    "canal" TEXT NOT NULL,
    "public" TEXT NOT NULL,
    "destinataires" INTEGER NOT NULL,
    "reussis" INTEGER NOT NULL,
    "simulation" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvoiNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbonnementPush" (
    "id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "utilisateurId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AbonnementPush_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AbonnementPush_endpoint_key" ON "AbonnementPush"("endpoint");

-- AddForeignKey
ALTER TABLE "EnvoiNotification" ADD CONSTRAINT "EnvoiNotification_annonceId_fkey" FOREIGN KEY ("annonceId") REFERENCES "Annonce"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbonnementPush" ADD CONSTRAINT "AbonnementPush_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

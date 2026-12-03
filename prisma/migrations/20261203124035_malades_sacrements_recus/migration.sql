-- AlterTable
ALTER TABLE "Paroissien" ADD COLUMN     "baptise" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "communie" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "confirme" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "marieEglise" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Malade" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "telephone" TEXT,
    "quartier" TEXT,
    "lieu" TEXT,
    "cebId" TEXT,
    "paroissienId" TEXT,
    "situation" TEXT,
    "signalePar" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Malade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisiteMalade" (
    "id" TEXT NOT NULL,
    "maladeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "visiteur" TEXT,
    "faite" BOOLEAN NOT NULL DEFAULT false,
    "communion" BOOLEAN NOT NULL DEFAULT false,
    "onction" BOOLEAN NOT NULL DEFAULT false,
    "confession" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisiteMalade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisiteMalade_date_idx" ON "VisiteMalade"("date");

-- AddForeignKey
ALTER TABLE "Malade" ADD CONSTRAINT "Malade_cebId_fkey" FOREIGN KEY ("cebId") REFERENCES "Ceb"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisiteMalade" ADD CONSTRAINT "VisiteMalade_maladeId_fkey" FOREIGN KEY ("maladeId") REFERENCES "Malade"("id") ON DELETE CASCADE ON UPDATE CASCADE;

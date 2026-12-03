-- CreateEnum
CREATE TYPE "TypeSacrement" AS ENUM ('BAPTEME', 'PREMIERE_COMMUNION', 'CONFIRMATION', 'MARIAGE', 'FUNERAILLES');

-- CreateTable
CREATE TABLE "ActeSacrement" (
    "id" TEXT NOT NULL,
    "type" "TypeSacrement" NOT NULL,
    "numero" TEXT NOT NULL,
    "dateCelebration" DATE NOT NULL,
    "lieu" TEXT,
    "celebrant" TEXT,
    "nom" TEXT NOT NULL,
    "prenoms" TEXT NOT NULL,
    "sexe" TEXT,
    "dateNaissance" DATE,
    "lieuNaissance" TEXT,
    "pere" TEXT,
    "mere" TEXT,
    "parrain" TEXT,
    "marraine" TEXT,
    "conjointNom" TEXT,
    "conjointPrenoms" TEXT,
    "temoins" TEXT,
    "dateDeces" DATE,
    "notes" TEXT,
    "paroissienId" TEXT,
    "saisiParId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActeSacrement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ActeSacrement_numero_key" ON "ActeSacrement"("numero");

-- CreateIndex
CREATE INDEX "ActeSacrement_type_dateCelebration_idx" ON "ActeSacrement"("type", "dateCelebration");

-- CreateIndex
CREATE INDEX "ActeSacrement_nom_idx" ON "ActeSacrement"("nom");

-- AddForeignKey
ALTER TABLE "ActeSacrement" ADD CONSTRAINT "ActeSacrement_paroissienId_fkey" FOREIGN KEY ("paroissienId") REFERENCES "Paroissien"("id") ON DELETE SET NULL ON UPDATE CASCADE;

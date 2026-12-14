-- CreateTable
CREATE TABLE "RencontreMouvement" (
    "id" TEXT NOT NULL,
    "mouvementId" TEXT NOT NULL,
    "jour" INTEGER NOT NULL,
    "semaine" INTEGER,
    "heure" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "lieu" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RencontreMouvement_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "RencontreMouvement" ADD CONSTRAINT "RencontreMouvement_mouvementId_fkey" FOREIGN KEY ("mouvementId") REFERENCES "Mouvement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


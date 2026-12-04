-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "rolesService" TEXT[] DEFAULT ARRAY['1re lecture', 'Psaume', '2e lecture', 'Prière universelle', 'Servants d''autel', 'Chorale', 'Quête', 'Accueil']::TEXT[];

-- CreateTable
CREATE TABLE "MesseService" (
    "id" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "libelle" TEXT,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MesseService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffectationService" (
    "id" TEXT NOT NULL,
    "messeId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "utilisateurId" TEXT,
    "mouvementId" TEXT,
    "rappelEnvoye" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AffectationService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MesseService_debut_idx" ON "MesseService"("debut");

-- CreateIndex
CREATE UNIQUE INDEX "AffectationService_messeId_role_key" ON "AffectationService"("messeId", "role");

-- AddForeignKey
ALTER TABLE "AffectationService" ADD CONSTRAINT "AffectationService_messeId_fkey" FOREIGN KEY ("messeId") REFERENCES "MesseService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffectationService" ADD CONSTRAINT "AffectationService_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffectationService" ADD CONSTRAINT "AffectationService_mouvementId_fkey" FOREIGN KEY ("mouvementId") REFERENCES "Mouvement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'CATECHISTE';

-- CreateTable
CREATE TABLE "_CatechistesGroupe" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CatechistesGroupe_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_CatechistesGroupe_B_index" ON "_CatechistesGroupe"("B");

-- AddForeignKey
ALTER TABLE "_CatechistesGroupe" ADD CONSTRAINT "_CatechistesGroupe_A_fkey" FOREIGN KEY ("A") REFERENCES "GroupeCatechese"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CatechistesGroupe" ADD CONSTRAINT "_CatechistesGroupe_B_fkey" FOREIGN KEY ("B") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "ActeSacrement" ADD COLUMN     "acteBaptemeId" TEXT,
ADD COLUMN     "baptemeDate" DATE,
ADD COLUMN     "baptemeLieu" TEXT,
ADD COLUMN     "baptemeMinistre" TEXT,
ADD COLUMN     "conjointBaptemeDate" DATE,
ADD COLUMN     "conjointBaptemeLieu" TEXT,
ADD COLUMN     "conjointBaptemeMinistre" TEXT,
ADD COLUMN     "conjointMere" TEXT,
ADD COLUMN     "conjointPere" TEXT;

-- AddForeignKey
ALTER TABLE "ActeSacrement" ADD CONSTRAINT "ActeSacrement_acteBaptemeId_fkey" FOREIGN KEY ("acteBaptemeId") REFERENCES "ActeSacrement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

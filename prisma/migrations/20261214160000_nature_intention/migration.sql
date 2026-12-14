-- CreateEnum
CREATE TYPE "NatureIntention" AS ENUM ('DEFUNTS', 'ACTION_DE_GRACE', 'MALADES', 'PARTICULIERE');

-- AlterTable
ALTER TABLE "DemandeMesse" ADD COLUMN "nature" "NatureIntention";

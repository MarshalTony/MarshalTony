-- AlterEnum
ALTER TYPE "StudentStatus" ADD VALUE 'DELETED';

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedById" TEXT,
ADD COLUMN     "statusBeforeDelete" "StudentStatus";


-- DropIndex
DROP INDEX "IdCardIssue_studentId_key";

-- AlterTable
ALTER TABLE "IdCardIssue" ADD COLUMN     "cancelNote" TEXT,
ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "validUntil" DATE;

-- CreateIndex
CREATE INDEX "IdCardIssue_studentId_idx" ON "IdCardIssue"("studentId");


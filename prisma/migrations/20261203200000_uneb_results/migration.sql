-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "priorExamIndexNo" TEXT,
ADD COLUMN     "priorExamYear" INTEGER;

-- AlterTable
ALTER TABLE "UnebCandidate" ADD COLUMN     "result" TEXT,
ADD COLUMN     "resultsAt" TIMESTAMP(3),
ADD COLUMN     "totalPoints" INTEGER;

-- AlterTable
ALTER TABLE "UnebSubjectEntry" ADD COLUMN     "grade" TEXT;


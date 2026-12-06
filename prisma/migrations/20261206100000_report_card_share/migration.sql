-- CreateTable
CREATE TABLE "ReportCardShare" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "emailTo" TEXT,
    "emailStatus" TEXT,
    "emailError" TEXT,
    "emailedAt" TIMESTAMP(3),
    "openedCount" INTEGER NOT NULL DEFAULT 0,
    "lastOpenedAt" TIMESTAMP(3),

    CONSTRAINT "ReportCardShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReportCardShare_token_key" ON "ReportCardShare"("token");

-- CreateIndex
CREATE INDEX "ReportCardShare_examId_idx" ON "ReportCardShare"("examId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportCardShare_studentId_examId_key" ON "ReportCardShare"("studentId", "examId");

-- AddForeignKey
ALTER TABLE "ReportCardShare" ADD CONSTRAINT "ReportCardShare_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCardShare" ADD CONSTRAINT "ReportCardShare_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

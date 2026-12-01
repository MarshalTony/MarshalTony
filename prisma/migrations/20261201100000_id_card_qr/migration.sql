-- CreateTable
CREATE TABLE "IdCardIssue" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "firstIssuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastIssuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "timesIssued" INTEGER NOT NULL DEFAULT 0,
    "verifiedCount" INTEGER NOT NULL DEFAULT 0,
    "lastVerifiedAt" TIMESTAMP(3),

    CONSTRAINT "IdCardIssue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IdCardIssue_token_key" ON "IdCardIssue"("token");

-- CreateIndex
CREATE UNIQUE INDEX "IdCardIssue_studentId_key" ON "IdCardIssue"("studentId");

-- AddForeignKey
ALTER TABLE "IdCardIssue" ADD CONSTRAINT "IdCardIssue_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;


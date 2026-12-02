-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('RECEIVED', 'INVITED', 'ADMITTED', 'WAITING_LIST', 'NOT_ADMITTED', 'WITHDRAWN');

-- AlterTable
ALTER TABLE "SchoolSetting" ADD COLUMN     "applicationsCloseOn" DATE,
ADD COLUMN     "applicationsNote" TEXT,
ADD COLUMN     "applicationsOpen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "applicationsYear" INTEGER;

-- CreateTable
CREATE TABLE "AdmissionApplication" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'RECEIVED',
    "entryYear" INTEGER NOT NULL,
    "classId" TEXT NOT NULL,
    "combinationId" TEXT,
    "residence" "Residence" NOT NULL DEFAULT 'BOARDING',
    "lastName" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "otherNames" TEXT,
    "gender" "Gender" NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "nationality" TEXT,
    "religion" TEXT,
    "linNumber" TEXT,
    "homeAddress" TEXT,
    "previousSchool" TEXT NOT NULL,
    "examIndexNo" TEXT,
    "examYear" INTEGER,
    "examAggregate" INTEGER,
    "examResults" TEXT,
    "medicalInfo" TEXT,
    "guardianName" TEXT NOT NULL,
    "guardianRelationship" TEXT NOT NULL,
    "guardianPhone" TEXT NOT NULL,
    "guardianAltPhone" TEXT,
    "guardianEmail" TEXT,
    "guardianOccupation" TEXT,
    "photoFileId" TEXT,
    "resultSlipFileId" TEXT,
    "reportFileId" TEXT,
    "interviewAt" TIMESTAMP(3),
    "interviewNote" TEXT,
    "officeNote" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "studentId" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdmissionApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionApplication_reference_key" ON "AdmissionApplication"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionApplication_studentId_key" ON "AdmissionApplication"("studentId");

-- CreateIndex
CREATE INDEX "AdmissionApplication_status_idx" ON "AdmissionApplication"("status");

-- CreateIndex
CREATE INDEX "AdmissionApplication_classId_entryYear_idx" ON "AdmissionApplication"("classId", "entryYear");

-- CreateIndex
CREATE INDEX "AdmissionApplication_guardianPhone_idx" ON "AdmissionApplication"("guardianPhone");

-- AddForeignKey
ALTER TABLE "AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_classId_fkey" FOREIGN KEY ("classId") REFERENCES "SchoolClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_combinationId_fkey" FOREIGN KEY ("combinationId") REFERENCES "SubjectCombination"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- CreateEnum
CREATE TYPE "GradeSubmissionMatchStatus" AS ENUM ('MATCHED', 'UNMATCHED', 'AMBIGUOUS');

-- CreateEnum
CREATE TYPE "GradeSubmissionScoresStatus" AS ENUM ('PENDING_FILE');

-- CreateTable
CREATE TABLE "gradeSubmissions" (
    "id" TEXT NOT NULL,
    "importKey" TEXT NOT NULL,
    "jotformSubmissionId" TEXT,
    "formId" TEXT NOT NULL,
    "schoolYear" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL,
    "studentName" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "accreditation" TEXT,
    "parentName" TEXT,
    "parentEmail" TEXT NOT NULL,
    "documentationLink" TEXT,
    "gradingSheetUrl" TEXT,
    "studentRecordId" TEXT,
    "matchStatus" "GradeSubmissionMatchStatus" NOT NULL DEFAULT 'UNMATCHED',
    "scoresStatus" "GradeSubmissionScoresStatus" NOT NULL DEFAULT 'PENDING_FILE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gradeSubmissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gradeSubmissions_importKey_key" ON "gradeSubmissions"("importKey");

-- CreateIndex
CREATE UNIQUE INDEX "gradeSubmissions_jotformSubmissionId_key" ON "gradeSubmissions"("jotformSubmissionId");

-- CreateIndex
CREATE INDEX "gradeSubmissions_studentRecordId_idx" ON "gradeSubmissions"("studentRecordId");

-- AddForeignKey
ALTER TABLE "gradeSubmissions" ADD CONSTRAINT "gradeSubmissions_studentRecordId_fkey" FOREIGN KEY ("studentRecordId") REFERENCES "studentRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterEnum
ALTER TYPE "GradeSubmissionScoresStatus" ADD VALUE 'READ';
ALTER TYPE "GradeSubmissionScoresStatus" ADD VALUE 'NEEDS_REVIEW';
ALTER TYPE "GradeSubmissionScoresStatus" ADD VALUE 'UNREADABLE';

-- AlterTable
ALTER TABLE "gradeSubmissions" ADD COLUMN     "scores" JSONB,
ADD COLUMN     "scoresReadAt" TIMESTAMP(3);

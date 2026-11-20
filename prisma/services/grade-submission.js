import { GradeSubmissionMatchStatus } from '@prisma/client';
import prisma from '@/prisma/index';

// A student can be matched by more than one row for the same term when the
// parent typed the name differently, so only the latest per term is returned.
export const getStudentGradeSubmissions = async (workspaceId) => {
  const submissions = await prisma.gradeSubmission.findMany({
    select: {
      id: true,
      schoolYear: true,
      term: true,
      gradeLevel: true,
      submittedAt: true,
      scoresStatus: true,
    },
    where: {
      matchStatus: GradeSubmissionMatchStatus.MATCHED,
      studentRecord: {
        studentId: workspaceId,
        deletedAt: null,
      },
    },
    orderBy: { submittedAt: 'desc' },
  });

  const latestByTerm = new Map();
  for (const submission of submissions) {
    const key = `${submission.schoolYear}|${submission.term}`;
    if (!latestByTerm.has(key)) latestByTerm.set(key, submission);
  }

  return [...latestByTerm.values()].sort((a, b) =>
    a.term.localeCompare(b.term, undefined, { numeric: true })
  );
};

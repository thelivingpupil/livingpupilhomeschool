import {
  GradeSubmissionMatchStatus,
  GradeSubmissionScoresStatus,
} from '@prisma/client';
import prisma from '@/prisma/index';

const SUBJECT_LABELS = {
  english: 'English',
  filipino: 'Filipino',
  math: 'Mathematics',
  science: 'Science',
  araling_panlipunan: 'Araling Panlipunan',
  mapeh: 'MAPEH',
  music: 'Music',
  arts: 'Arts',
  pe: 'P.E.',
  health: 'Health',
  values: 'Values Education (GMRC)',
  he: 'H.E.',
};
const MAPEH_PARTS = ['music', 'arts', 'pe', 'health'];

const G46_LEVELS = new Set(['GRADE_4', 'GRADE_5', 'GRADE_6']);

// Report card (DOTM) layouts built so far. Prefer the grading sheet header;
// fall back to the student record's partner school and grade.
const reportCardLayout = (template, record) => {
  const school = template?.school || '';
  const band = (template?.band || '').replace(/\s/g, '');
  const isG46 = /4-6/.test(band) || G46_LEVELS.has(record?.incomingGradeLevel);
  if (!isG46) return null;
  if (/MANDAUE/i.test(school) || record?.partnerSchool === 'MANDAUE') {
    return 'mcn-g4-6';
  }
  if (/KAIROS/i.test(school) || record?.partnerSchool === 'KAIROS') {
    return 'kairos-g4-6';
  }
  return null;
};

const formatGradeLevel = (level) =>
  level ? level.replace(/^GRADE_/, 'Grade ').replace(/_/g, ' ') : null;

const formatStudentName = (record) =>
  record
    ? [record.firstName, record.middleName, record.lastName]
        .filter(Boolean)
        .join(' ')
    : null;

// Each new sheet carries the earlier terms too, so the latest read sheet is
// the whole report. Raw scores and review notes stay on the server.
const buildReport = (submission) => {
  const { scores } = submission;
  const terms = (scores?.terms || []).filter((term) => term.entered);
  if (!terms.length) return null;

  const gradeFor = (termNumber, key) =>
    terms
      .find((term) => term.term === termNumber)
      ?.subjects.find((subject) => subject.key === key)?.grade ?? null;
  const keys = scores.terms
    .find((term) => term.subjects?.length)
    .subjects.map((subject) => subject.key)
    .filter(Boolean);
  // Final and General Average are left blank until the school decides
  // whether they are computed here or entered by the school.
  const subjectRow = (key) => ({
    key,
    label: SUBJECT_LABELS[key] || key,
    terms: [1, 2, 3].map((n) => gradeFor(n, key)),
    final: null,
  });
  const record = submission.studentRecord;

  return {
    schoolYear: submission.schoolYear,
    school: scores.template?.school || null,
    layout: reportCardLayout(scores.template, record),
    student: {
      name: formatStudentName(record) || scores.student?.name || null,
      sex: record?.gender
        ? record.gender === 'MALE'
          ? 'Male'
          : 'Female'
        : scores.student?.sex || null,
      level:
        formatGradeLevel(record?.incomingGradeLevel) ||
        scores.student?.gradeLevel ||
        null,
    },
    termsEntered: terms.map((term) => term.term),
    subjects: keys
      .filter((key) => !MAPEH_PARTS.includes(key))
      .map((key) => ({
        ...subjectRow(key),
        parts:
          key === 'mapeh'
            ? keys.filter((k) => MAPEH_PARTS.includes(k)).map(subjectRow)
            : [],
      })),
    averages: [1, 2, 3].map(
      (n) => terms.find((term) => term.term === n)?.average ?? null
    ),
    generalAverage: null,
    attendance: scores.attendance || null,
    coreValues: (scores.coreValues || []).map(({ value, marks }) => ({
      value,
      marks,
    })),
    traits: (scores.traits || []).map(({ trait, marks }) => ({
      trait,
      marks,
    })),
    comments: scores.comments || null,
    readAt: submission.scoresReadAt,
  };
};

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
      scores: true,
      scoresReadAt: true,
      studentRecord: {
        select: {
          firstName: true,
          middleName: true,
          lastName: true,
          gender: true,
          incomingGradeLevel: true,
          partnerSchool: true,
        },
      },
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

  const latestRead = submissions.find(
    (submission) =>
      submission.scoresStatus === GradeSubmissionScoresStatus.READ
  );

  return {
    submissions: [...latestByTerm.values()]
      .sort((a, b) => a.term.localeCompare(b.term, undefined, { numeric: true }))
      .map(
        ({ scores, scoresReadAt, studentRecord, ...submission }) => submission
      ),
    report: latestRead ? buildReport(latestRead) : null,
  };
};

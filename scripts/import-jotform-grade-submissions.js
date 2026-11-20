/**
 * Import Jotform Term grade submissions from the CSV exports and link each
 * row to a student record.
 *
 * Keep the CSVs in the gitignored data/jotform/ folder. They contain parent
 * emails and student names.
 *
 * Usage:
 *   node scripts/import-jotform-grade-submissions.js \
 *     --kairos data/jotform/kairos-term.csv \
 *     --mandaue data/jotform/mandaue-term.csv \
 *     [--dry-run]
 */

const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');

// Load .env without dotenv dependency
(() => {
  try {
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) return;
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch (_) {}
})();

const SCHOOL_YEAR = '2026-2027';

// Kairos, Homelife Academy, and Dual families all submit on the Kairos form.
const FORMS = {
  kairos: '262088747216464',
  mandaue: '262098951793472',
};

const NAME_SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v']);

function parseArgs(argv) {
  const args = { dryRun: false, kairos: null, mandaue: null };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--kairos') args.kairos = argv[++i];
    else if (arg === '--mandaue') args.mandaue = argv[++i];
  }
  return args;
}

function clean(value) {
  return String(value || '')
    .replace(/[\r\n\u200b]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeEmail(value) {
  return clean(value).toLowerCase();
}

function nameTokens(value) {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !NAME_SUFFIXES.has(token));
}

function pickField(row, candidates) {
  const entries = Object.entries(row || {});
  for (const candidate of candidates) {
    const wanted = candidate.toLowerCase();
    const match = entries.find(([key]) =>
      clean(key).toLowerCase().startsWith(wanted),
    );
    if (match && clean(match[1])) return clean(match[1]);
  }
  return '';
}

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

// Jotform exports dates like "Nov 9, 2026".
function parseSubmissionDate(value) {
  const match = clean(value).match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),\s*(\d{4})/);
  if (!match) return null;
  const month = MONTHS[match[1].toLowerCase()];
  if (month === undefined) return null;
  return new Date(Date.UTC(Number(match[3]), month, Number(match[2])));
}

// Upload links look like /uploads/livingpupil/<formId>/<submissionId>/<file>.
function submissionIdFromUploadUrl(url) {
  const match = String(url || '').match(/\/uploads\/[^/]+\/\d+\/(\d+)\//);
  return match ? match[1] : null;
}

function parseCsv(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const parsed = Papa.parse(content, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => clean(h),
  });
  if (parsed.errors?.length) {
    console.warn(`CSV parse warnings for ${filePath}:`, parsed.errors.slice(0, 5));
  }
  return parsed.data || [];
}

function rowsFromCsv(filePath, formId) {
  const rows = [];
  const skipped = [];

  for (const row of parseCsv(filePath)) {
    const studentName = pickField(row, ['Name of the Student']);
    const parentEmail = normalizeEmail(
      pickField(row, ["Parent/Guardian's Active Email Address"]),
    );
    const term = pickField(row, ['Indicate the Term']);
    const submittedAt = parseSubmissionDate(pickField(row, ['Submission Date']));

    if (!studentName || !parentEmail || !term || !submittedAt) {
      skipped.push(studentName || parentEmail || '(blank row)');
      continue;
    }

    const gradingSheetUrl = pickField(row, ["Upload your child's grading sheet"]);

    rows.push({
      importKey: [formId, parentEmail, nameTokens(studentName).join(' '), term.toLowerCase()].join('|'),
      jotformSubmissionId: submissionIdFromUploadUrl(gradingSheetUrl),
      formId,
      schoolYear: SCHOOL_YEAR,
      term,
      submittedAt,
      studentName,
      gradeLevel: pickField(row, ['Grade Level']),
      accreditation: pickField(row, ['Accreditation']) || null,
      parentName: pickField(row, ["Parent/Guardian's Complete Name"]) || null,
      parentEmail,
      documentationLink:
        pickField(row, ["Link to your child's term documentation"]) || null,
      gradingSheetUrl: gradingSheetUrl || null,
    });
  }

  return { rows, skipped };
}

// The same student and term submitted more than once keeps the latest row.
function keepLatest(rows) {
  const latest = new Map();
  let replaced = 0;
  for (const row of rows) {
    const current = latest.get(row.importKey);
    if (!current) {
      latest.set(row.importKey, row);
      continue;
    }
    replaced += 1;
    if (row.submittedAt > current.submittedAt) latest.set(row.importKey, row);
  }
  return { rows: [...latest.values()], replaced };
}

function recordMatchesName(record, submittedTokens) {
  const submitted = new Set(submittedTokens);
  const required = [...nameTokens(record.firstName), ...nameTokens(record.lastName)];
  return required.length > 0 && required.every((token) => submitted.has(token));
}

const hasPaidSchoolFee = (record) =>
  (record.student?.schoolFees || []).some(
    (fee) => fee?.transaction?.paymentStatus === 'S',
  );

// Jotform grade labels ("K2", "Grade 4") to the GradeLevel enum.
function gradeLevelFromLabel(label) {
  const value = clean(label).toUpperCase();
  if (/^K\s*[12]$/.test(value)) return value.replace(/\s+/g, '');
  const grade = value.match(/^GRADE\s*(\d{1,2})$/);
  return grade ? `GRADE_${Number(grade[1])}` : null;
}

// Duplicate workspaces for the same child are common, so narrow by the
// current school year, the submitted grade, and then a paid school fee
// before calling it ambiguous.
function pickRecord(matches, row) {
  const submittedGrade = gradeLevelFromLabel(row.gradeLevel);
  let candidates = matches;
  for (const narrow of [
    (record) => record.schoolYear === SCHOOL_YEAR,
    (record) => Boolean(submittedGrade) && record.incomingGradeLevel === submittedGrade,
    hasPaidSchoolFee,
  ]) {
    if (candidates.length <= 1) break;
    const narrowed = candidates.filter(narrow);
    if (narrowed.length) candidates = narrowed;
  }
  return candidates.length === 1 ? candidates[0] : null;
}

function matchRow(row, recordsByEmail) {
  const records = recordsByEmail.get(row.parentEmail) || [];
  if (!records.length) {
    return { matchStatus: 'UNMATCHED', studentRecordId: null, reason: 'no account for email' };
  }

  const matches = records.filter((record) =>
    recordMatchesName(record, nameTokens(row.studentName)),
  );
  if (!matches.length) {
    return { matchStatus: 'UNMATCHED', studentRecordId: null, reason: 'no child with that name' };
  }

  const record = pickRecord(matches, row);
  if (!record) {
    return {
      matchStatus: 'AMBIGUOUS',
      studentRecordId: null,
      reason: `${matches.length} student records fit`,
    };
  }

  return { matchStatus: 'MATCHED', studentRecordId: record.id, reason: null };
}

async function loadRecordsByEmail(prisma) {
  const records = await prisma.studentRecord.findMany({
    where: { deletedAt: null, student: { deletedAt: null } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      schoolYear: true,
      incomingGradeLevel: true,
      student: {
        select: {
          creator: { select: { email: true } },
          schoolFees: {
            where: { deletedAt: null },
            select: { transaction: { select: { paymentStatus: true } } },
          },
        },
      },
    },
  });

  const byEmail = new Map();
  for (const record of records) {
    const email = normalizeEmail(record.student?.creator?.email);
    if (!email) continue;
    if (!byEmail.has(email)) byEmail.set(email, []);
    byEmail.get(email).push(record);
  }

  console.log(`Loaded ${records.length} student records across ${byEmail.size} parent emails`);
  return byEmail;
}

async function saveRows(prisma, rows) {
  const BATCH = 50;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    await prisma.$transaction(
      batch.map(({ importKey, ...data }) =>
        prisma.gradeSubmission.upsert({
          where: { importKey },
          create: { importKey, ...data },
          update: data,
        }),
      ),
    );
    console.log(`Saved ${Math.min(i + BATCH, rows.length)} / ${rows.length}`);
  }
}

function printGroup(title, rows) {
  console.log(`\n${title}: ${rows.length}`);
  for (const row of rows) {
    console.log(
      `  - ${row.studentName} (${row.gradeLevel}, ${row.term}) <${row.parentEmail}>: ${row.reason}`,
    );
  }
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.kairos || !args.mandaue) {
    console.error(
      'Usage: node scripts/import-jotform-grade-submissions.js --kairos <file> --mandaue <file> [--dry-run]',
    );
    process.exit(1);
  }

  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  try {
    const dbUrl = process.env.DATABASE_URL || '';
    const dbHost = dbUrl.match(/@([^/:]+)/)?.[1] || '(unknown host)';
    console.log(`Database host: ${dbHost}`);
    console.log(`Mode: ${args.dryRun ? 'DRY RUN' : 'WRITE'}`);

    const kairos = rowsFromCsv(args.kairos, FORMS.kairos);
    const mandaue = rowsFromCsv(args.mandaue, FORMS.mandaue);
    console.log(`Kairos rows: ${kairos.rows.length}`);
    console.log(`Mandaue rows: ${mandaue.rows.length}`);
    const skipped = [...kairos.skipped, ...mandaue.skipped];
    if (skipped.length) {
      console.log(
        `Skipped ${skipped.length} rows missing a student name, parent email, term, or date: ${skipped.join(', ')}`,
      );
    }

    const { rows, replaced } = keepLatest([...kairos.rows, ...mandaue.rows]);
    console.log(`Unique submissions: ${rows.length} (${replaced} older repeats dropped)`);

    const recordsByEmail = await loadRecordsByEmail(prisma);
    const results = rows.map((row) => ({ ...row, ...matchRow(row, recordsByEmail) }));

    const matched = results.filter((r) => r.matchStatus === 'MATCHED');
    const unmatched = results.filter((r) => r.matchStatus === 'UNMATCHED');
    const ambiguous = results.filter((r) => r.matchStatus === 'AMBIGUOUS');

    console.log(`\nMatched: ${matched.length}`);
    printGroup('Unmatched', unmatched);
    printGroup('Ambiguous', ambiguous);

    if (args.dryRun) {
      console.log(`\nDry run. Would save ${results.length} submissions.`);
      return;
    }

    await saveRows(
      prisma,
      results.map(({ reason, ...row }) => row),
    );
    console.log(`\nDone. Saved ${results.length} submissions.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  keepLatest,
  matchRow,
  nameTokens,
  parseSubmissionDate,
  rowsFromCsv,
  submissionIdFromUploadUrl,
};

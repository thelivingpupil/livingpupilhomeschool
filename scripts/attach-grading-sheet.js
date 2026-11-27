/*
 * Reads a grading sheet (.xlsx) and saves the scores on one grade submission.
 *
 *   node scripts/attach-grading-sheet.js --submission <id | jotformSubmissionId | importKey> --file <sheet.xlsx> [--dry-run]
 *
 * READ is only set when the sheet was recognised, the student name matches the
 * submission, and the reader found no problems; otherwise the submission is
 * marked NEEDS_REVIEW or UNREADABLE and parents do not see the scores.
 */

const fs = require('fs');
const path = require('path');
const { readGradingSheet } = require('../src/lib/server/grading-sheet');
const { nameTokens } = require('./import-jotform-grade-submissions');

function parseArgs(argv) {
  const args = { dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--submission') args.submission = argv[(i += 1)];
    else if (argv[i] === '--file') args.file = argv[(i += 1)];
    else if (argv[i] === '--dry-run') args.dryRun = true;
  }
  return args;
}

function namesMatch(sheetName, submittedName) {
  const sheet = nameTokens(sheetName || '');
  const submitted = nameTokens(submittedName || '');
  return sheet.length > 0 && submitted.every((token) => sheet.includes(token));
}

function statusFor(result, issues) {
  if (!result.recognised) return 'UNREADABLE';
  return issues.length ? 'NEEDS_REVIEW' : 'READ';
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.submission || !args.file) {
    console.error(
      'Usage: node scripts/attach-grading-sheet.js --submission <id | jotformSubmissionId> --file <sheet.xlsx> [--dry-run]',
    );
    process.exit(1);
  }

  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const host = (process.env.DATABASE_URL || '').match(/@([^:/?]+)/)?.[1] || '(unknown)';
    console.log(`Database: ${host}${args.dryRun ? ' (dry run)' : ''}`);

    const submission = await prisma.gradeSubmission.findFirst({
      where: {
        OR: [
          { id: args.submission },
          { jotformSubmissionId: args.submission },
          { importKey: args.submission },
        ],
      },
    });
    if (!submission) throw new Error(`No grade submission ${args.submission}`);

    const result = readGradingSheet(fs.readFileSync(args.file));
    const issues = [...(result.issues || [])];
    if (result.recognised && !namesMatch(result.student?.name, submission.studentName)) {
      issues.push(`Sheet is for "${result.student?.name || '(blank)'}", submission is for "${submission.studentName}"`);
    }
    const scoresStatus = statusFor(result, issues);

    console.log(`Submission: ${submission.id} | ${submission.studentName} | ${submission.term}`);
    console.log(`Sheet:      ${path.basename(args.file)} | ${result.template?.title || 'not recognised'}`);
    console.log(`Status:     ${scoresStatus}`);
    if (issues.length) console.log(`Issues:\n  - ${issues.join('\n  - ')}`);

    if (args.dryRun) return;
    await prisma.gradeSubmission.update({
      where: { id: submission.id },
      data: { scores: { ...result, issues }, scoresStatus, scoresReadAt: new Date() },
    });
    console.log('Saved.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

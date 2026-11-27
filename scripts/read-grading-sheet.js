/*
 * Reads Living Pupil grading sheets (.xlsx) and prints what was found.
 * Read-only: nothing is written to the database.
 *
 *   node scripts/read-grading-sheet.js <file.xlsx> [more files...] [--json]
 */

const fs = require('fs');
const path = require('path');
const { readGradingSheet } = require('../src/lib/server/grading-sheet');

function printResult(file, result) {
  console.log(`\n=== ${path.basename(file)}`);
  if (!result.recognised) {
    console.log('Not recognised:', result.issues.join('; '));
    return;
  }
  const { template, student } = result;
  console.log(`Template: ${template.title}`);
  console.log(`School:   ${template.school} (ID ${template.schoolId}), S.Y. ${template.schoolYear}`);
  console.log(`Student:  ${student?.name || '(blank)'} | ${student?.sex || '-'} | ${student?.gradeLevel || '-'}`);

  result.terms.forEach((term) => {
    if (term.error) return console.log(`\nTerm ${term.term}: ${term.error}`);
    if (!term.entered) return console.log(`\nTerm ${term.term}: not filled in`);
    console.log(`\nTerm ${term.term}: average ${term.average} (sheet says ${term.sheetAverage})`);
    term.subjects.forEach((s) => {
      console.log(
        `  ${s.label.padEnd(26)} WW ${String(s.writtenWorks).padStart(3)}  PT ${String(s.performanceTasks).padStart(3)}  Exam ${String(s.exam ?? '-').padStart(3)}  Total ${String(s.computedTotal).padStart(6)}  Grade ${s.grade ?? '-'}${s.sheetGrade !== s.grade ? ` (sheet ${s.sheetGrade})` : ''}`,
      );
    });
  });

  console.log('\nFinal grades:', result.finals ? JSON.stringify(result.finals) : 'not until all three terms are filled in');
  const present = result.attendance?.daysPresent || {};
  const filledMonths = Object.entries(present).filter(([, v]) => v != null);
  console.log(`Attendance: school days ${JSON.stringify(result.attendance?.schoolDays)}`);
  console.log(`            days present ${filledMonths.length ? JSON.stringify(Object.fromEntries(filledMonths)) : 'not filled in'}`);
  console.log('Core values:');
  (result.coreValues || []).forEach((v) => console.log(`  ${v.value.padEnd(16)} ${JSON.stringify(v.marks)}`));
  console.log('Comments:', JSON.stringify(result.comments));
  console.log(result.issues.length ? `Issues:\n  - ${result.issues.join('\n  - ')}` : 'Issues: none');
}

function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const files = args.filter((a) => a !== '--json');
  if (!files.length) {
    console.error('Usage: node scripts/read-grading-sheet.js <file.xlsx> [more files...] [--json]');
    process.exit(1);
  }
  files.forEach((file) => {
    const result = readGradingSheet(fs.readFileSync(file));
    if (asJson) console.log(JSON.stringify({ file: path.basename(file), ...result }, null, 2));
    else printResult(file, result);
  });
}

main();

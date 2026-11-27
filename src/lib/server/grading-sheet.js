const XLSX = require('xlsx');

// Same steps as the nested IF in the sheet's FINAL GRADE column: [minimum total score, grade].
const TRANSMUTATION = [
  [99.5, 100], [97.5, 99], [96, 98], [95, 97], [94, 96], [93, 95], [92, 94], [91, 93],
  [90, 92], [89, 91], [88, 90], [87, 89], [86, 88], [85, 87], [84, 86], [83, 85],
  [82, 84], [81, 83], [80, 82], [79, 81], [78, 80], [77, 79], [76, 78], [75, 77],
  [73, 76], [70, 75], [68, 74], [66, 73], [64, 72], [62, 71], [60, 70], [58, 69],
  [56, 68], [54, 67], [52, 66], [50, 65], [48, 64], [46, 63], [43, 62], [40, 61],
];

const SUBJECTS = {
  ENGLISH: 'english',
  FILIPINO: 'filipino',
  MATHEMATICS: 'math',
  SCIENCE: 'science',
  'ARALING PANLIPUNAN': 'araling_panlipunan',
  MUSIC: 'music',
  ARTS: 'arts',
  'P.E.': 'pe',
  HEALTH: 'health',
  'M.A.P.E.H.': 'mapeh',
  '(GMRC) VALUES EDUCATION': 'values',
  'H.E.': 'he',
};
const MAPEH_PARTS = ['music', 'arts', 'pe', 'health'];
const MONTHS = ['JUNE', 'JUL', 'AUG', 'SEPT', 'OCT', 'NOV', 'DEC', 'JAN', 'FEB', 'MAR', 'APR'];
const TOTAL_TOLERANCE = 0.1;

const transmute = (total) => {
  const step = TRANSMUTATION.find(([min]) => total >= min);
  return step ? step[1] : 60;
};

const round2 = (value) => Math.round(value * 100) / 100;

const normalize = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

function sheetReader(ws) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:A1');
  const cell = (r, c) => ws[XLSX.utils.encode_cell({ r, c })];
  const value = (r, c) => {
    const v = cell(r, c)?.v;
    return typeof v === 'string' ? v.trim() : v;
  };
  const number = (r, c) => {
    const v = cell(r, c)?.v;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };
  const find = (test, { fromRow = range.s.r, toRow = range.e.r, col } = {}) => {
    for (let r = fromRow; r <= toRow; r += 1) {
      for (let c = col ?? range.s.c; c <= (col ?? range.e.c); c += 1) {
        if (test(normalize(value(r, c)))) return { r, c };
      }
    }
    return null;
  };
  const valueRightOf = ({ r, c }, stopCol = range.e.c) => {
    for (let x = c + 1; x <= stopCol; x += 1) {
      const v = value(r, x);
      if (v !== undefined && v !== '') return v;
    }
    return null;
  };
  return { range, value, number, find, valueRightOf };
}

function readHeader(sheet) {
  const title = sheet.find((t) => t.includes('GRADING SHEET'));
  const nameLabel = sheet.find((t) => t.startsWith("STUDENT'S NAME"));
  const schoolLabel = sheet.find((t) => t === 'SCHOOL NAME');
  const field = (label) => {
    const at = sheet.find((t) => t.startsWith(label));
    if (!at) return null;
    const stop = schoolLabel && schoolLabel.c > at.c ? schoolLabel.c - 1 : undefined;
    return sheet.valueRightOf(at, stop) ?? null;
  };
  const titleText = title ? String(sheet.value(title.r, title.c)) : '';
  const match = titleText.match(/S\.Y\.\s*(\d{4}-\d{4})\s*\(FORM\s*(\d+)\s*\|\s*([^)]+)\)/i);

  return {
    title: titleText || null,
    form: match ? Number(match[2]) : null,
    band: match ? match[3].trim() : null,
    schoolYear: field('SCHOOL YEAR') || (match ? match[1] : null),
    school: schoolLabel ? sheet.valueRightOf(schoolLabel) : null,
    schoolId: field('SCHOOL ID'),
    student: nameLabel
      ? { name: field("STUDENT'S NAME"), sex: field('SEX'), gradeLevel: field('GRADE LEVEL') }
      : null,
  };
}

function readTermColumns(sheet, headerRow) {
  const labelRow = headerRow + 1;
  const totals = [];
  const columns = {};
  for (let c = sheet.range.s.c; c <= sheet.range.e.c; c += 1) {
    const top = normalize(sheet.value(headerRow, c));
    const label = normalize(sheet.value(labelRow, c));
    if (label === 'TOTAL') totals.push(c);
    if (label === 'ACTUAL SCORE') columns.exam = c;
    if (top === 'TOTAL SCORE') columns.total = c;
    if (top === 'FINAL GRADE') columns.grade = c;
  }
  const [wwTotal, ptTotal] = totals;
  if (wwTotal == null || ptTotal == null || columns.exam == null || columns.grade == null) {
    return null;
  }
  const items = (totalCol) => {
    const cols = [];
    for (let c = totalCol - 1; c >= 0 && /^\d+$/.test(normalize(sheet.value(labelRow, c))); c -= 1) {
      cols.unshift(c);
    }
    return cols;
  };
  return {
    ...columns,
    wwTotal,
    ptTotal,
    wwItems: items(wwTotal),
    ptItems: items(ptTotal),
    wwWeight: wwTotal + 1,
    ptWeight: ptTotal + 1,
    examWeight: columns.exam + 1,
  };
}

function readTerm(sheet, termNumber) {
  const header = sheet.find((t) => t === `TERM ${termNumber}`);
  if (!header) return { term: termNumber, error: `No "TERM ${termNumber}" header found` };
  const cols = readTermColumns(sheet, header.r);
  if (!cols) return { term: termNumber, error: 'Score columns not recognised' };

  const hpsRow = sheet.find((t) => t === 'HIGHEST POSSIBLE SCORE', { fromRow: header.r });
  const endRow = sheet.find((t) => t.startsWith('AVERAGE GRADE'), { fromRow: header.r });
  if (!hpsRow || !endRow) return { term: termNumber, error: 'Subject rows not recognised' };

  const sumItems = (r, items) => items.reduce((sum, c) => sum + (sheet.number(r, c) || 0), 0);
  const hps = {
    ww: sumItems(hpsRow.r, cols.wwItems),
    pt: sumItems(hpsRow.r, cols.ptItems),
    exam: sheet.number(hpsRow.r, cols.exam),
  };
  const issues = [];
  const subjects = [];

  for (let r = hpsRow.r + 1; r < endRow.r; r += 1) {
    const label = normalize(sheet.value(r, 0));
    if (!label) continue;
    const key = SUBJECTS[label] || null;
    if (!key) issues.push(`Unknown subject row "${label}"`);

    const entered =
      cols.wwItems.some((c) => sheet.number(r, c) != null) ||
      cols.ptItems.some((c) => sheet.number(r, c) != null) ||
      sheet.number(r, cols.exam) != null;

    // The exam weight is a formula (100% - WW - PT) with no stored result in
    // sheets saved by apps that do not recalculate.
    const weights = {
      ww: sheet.number(r, cols.wwWeight),
      pt: sheet.number(r, cols.ptWeight),
      exam: sheet.number(r, cols.examWeight),
    };
    if (weights.exam == null && weights.ww != null && weights.pt != null) {
      weights.exam = round2(1 - weights.ww - weights.pt);
    }
    const writtenWorks = sumItems(r, cols.wwItems);
    const performanceTasks = sumItems(r, cols.ptItems);
    const exam = sheet.number(r, cols.exam);
    const computedTotal =
      hps.ww && hps.pt && hps.exam && weights.ww != null && weights.pt != null && weights.exam != null
        ? (writtenWorks / hps.ww) * weights.ww * 100 +
          (performanceTasks / hps.pt) * weights.pt * 100 +
          ((exam || 0) / hps.exam) * weights.exam * 100
        : null;

    subjects.push({
      key,
      label,
      row: r + 1,
      entered,
      writtenWorks,
      performanceTasks,
      exam,
      weights,
      sheetTotal: sheet.number(r, cols.total),
      sheetGrade: sheet.number(r, cols.grade),
      computedTotal,
    });
  }

  // MAPEH's row holds averages of its four parts, so its total is the average of their totals.
  const mapeh = subjects.find((s) => s.key === 'mapeh');
  const parts = subjects.filter((s) => MAPEH_PARTS.includes(s.key));
  if (mapeh && parts.length === MAPEH_PARTS.length) {
    mapeh.entered = parts.some((p) => p.entered);
    mapeh.computedTotal = parts.every((p) => p.computedTotal != null)
      ? parts.reduce((sum, p) => sum + p.computedTotal, 0) / parts.length
      : null;
  }

  const entered = subjects.some((s) => s.entered);
  subjects.forEach((s) => {
    if (!s.entered) {
      s.grade = null;
      return;
    }
    s.grade = s.computedTotal != null ? transmute(s.computedTotal) : s.sheetGrade;
    if (s.sheetTotal != null && s.computedTotal != null && Math.abs(s.sheetTotal - s.computedTotal) > TOTAL_TOLERANCE) {
      issues.push(`${s.label}: sheet total ${round2(s.sheetTotal)} but scores add up to ${round2(s.computedTotal)}`);
    }
    if (s.sheetGrade != null && s.grade != null && s.sheetGrade !== s.grade) {
      issues.push(`${s.label}: sheet grade ${s.sheetGrade} but scores give ${s.grade}`);
    }
    if (s.grade != null && (s.grade < 75 || s.grade > 98)) {
      issues.push(`${s.label}: grade ${s.grade} is outside the allowed 75-98`);
    }
  });
  if (entered) {
    subjects
      .filter((s) => s.key && !MAPEH_PARTS.includes(s.key) && !s.entered)
      .forEach((s) => issues.push(`${s.label}: no scores entered`));
  }

  const reported = subjects.filter((s) => s.key && !MAPEH_PARTS.includes(s.key));
  const average =
    entered && reported.every((s) => s.grade != null)
      ? round2(reported.reduce((sum, s) => sum + s.grade, 0) / reported.length)
      : null;

  return {
    term: termNumber,
    entered,
    average,
    sheetAverage: entered ? Number(sheet.valueRightOf(endRow)) || null : null,
    subjects: subjects.map(({ row, weights, ...s }) => ({
      ...s,
      computedTotal: s.computedTotal == null ? null : round2(s.computedTotal),
    })),
    issues,
  };
}

function readAttendance(sheet) {
  const header = sheet.find((t) => t === 'ATTENDANCE', { col: 0 });
  if (!header) return null;
  const monthCols = MONTHS.map((m) => {
    const at = sheet.find((t) => t === m, { fromRow: header.r, toRow: header.r });
    return at ? at.c : null;
  });
  const row = (label) => sheet.find((t) => t.replace(/\s/g, '') === label, { col: 0, fromRow: header.r });
  const months = (at) =>
    at ? Object.fromEntries(MONTHS.map((m, i) => [m, monthCols[i] == null ? null : sheet.number(at.r, monthCols[i])])) : null;
  return {
    schoolDays: months(row('SCHOOLDAYS')),
    daysPresent: months(row('DAYSPRESENT')),
  };
}

function readCoreValues(sheet) {
  const header = sheet.find((t) => t === 'CORE VALUES');
  if (!header) return null;
  const colFor = (label) => sheet.find((t) => t === label, { fromRow: header.r, toRow: header.r })?.c;
  const termCols = { 1: colFor('TERM 1'), 2: colFor('TERM 2'), 3: colFor('TERM 3'), final: colFor('FINAL') };
  const values = [];
  for (let r = header.r + 1; r <= sheet.range.e.r; r += 1) {
    const label = sheet.value(r, header.c);
    if (!label) continue;
    if (/observed values|marking/i.test(label)) break;
    const marks = Object.fromEntries(
      Object.entries(termCols).map(([term, c]) => [term, c == null ? null : sheet.value(r, c) || null]),
    );
    values.push({ value: label, statement: sheet.value(r, header.c + 1) || null, marks });
  }
  return values;
}

// The "1st Term:" label and the comment space are one merged cell, so the
// comment is whatever follows the label.
function readComments(sheet) {
  const coreValues = sheet.find((t) => t === 'CORE VALUES');
  const stopCol = coreValues ? coreValues.c - 1 : sheet.range.e.c;
  return Object.fromEntries(
    [['1', /^1st term\s*:?/i], ['2', /^2nd term\s*:?/i], ['3', /^3rd term\s*:?/i]].map(([term, label]) => {
      const at = sheet.find((t) => label.test(t), { col: 0 });
      if (!at) return [term, null];
      const text =
        String(sheet.value(at.r, at.c)).replace(label, '').trim() || sheet.valueRightOf(at, stopCol);
      return [term, text || null];
    }),
  );
}

function computeFinals(terms) {
  const complete = [1, 2, 3].map((n) => terms.find((t) => t.term === n)).filter((t) => t?.entered);
  if (complete.length < 3) return null;
  const keys = complete[0].subjects.filter((s) => s.key && !MAPEH_PARTS.includes(s.key)).map((s) => s.key);
  const subjects = keys.map((key) => {
    const grades = complete.map((t) => t.subjects.find((s) => s.key === key)?.grade);
    return {
      key,
      final: grades.every((g) => g != null) ? Math.round(grades.reduce((a, b) => a + b, 0) / 3) : null,
    };
  });
  const generalAverage = subjects.every((s) => s.final != null)
    ? round2(subjects.reduce((sum, s) => sum + s.final, 0) / subjects.length)
    : null;
  return { subjects, generalAverage };
}

function readGradingSheet(input) {
  const wb = XLSX.read(input, { type: Buffer.isBuffer(input) ? 'buffer' : 'array' });
  const tabs = Object.fromEntries(wb.SheetNames.map((name) => [normalize(name), wb.Sheets[name]]));
  const tab = (prefix) => {
    const name = Object.keys(tabs).find((n) => n.startsWith(prefix));
    return name ? sheetReader(tabs[name]) : null;
  };

  const issues = [];
  const termTabs = [1, 2, 3].map((n) => tab(`TERM ${n}`));
  if (!termTabs[0]) {
    return { recognised: false, issues: ['No "Term 1" tab; not a Living Pupil grading sheet'] };
  }

  const header = readHeader(termTabs[0]);
  const student =
    [header.student, ...termTabs.slice(1).map((t) => t && readHeader(t).student)].find((s) => s?.name) ||
    header.student;

  const terms = termTabs.map((sheet, i) => {
    if (!sheet) return { term: i + 1, error: `No "Term ${i + 1}" tab` };
    return readTerm(sheet, i + 1);
  });
  terms.forEach((t) => {
    if (t.error) issues.push(`Term ${t.term}: ${t.error}`);
    (t.issues || []).forEach((msg) => issues.push(`Term ${t.term}: ${msg}`));
  });

  const extras = tab('ATTENDANCE');
  if (!student?.name) issues.push('Student name is blank');

  return {
    recognised: terms.some((t) => !t.error),
    template: {
      title: header.title,
      form: header.form,
      band: header.band,
      school: header.school,
      schoolId: header.schoolId,
      schoolYear: header.schoolYear,
    },
    student,
    terms,
    finals: computeFinals(terms),
    attendance: extras ? readAttendance(extras) : null,
    coreValues: extras ? readCoreValues(extras) : null,
    comments: extras ? readComments(extras) : null,
    issues,
  };
}

module.exports = { readGradingSheet, transmute };

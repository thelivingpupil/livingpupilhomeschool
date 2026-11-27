import { Fragment } from 'react';
import Link from 'next/link';
import Card from '@/components/Card';

const MONTH_LABELS = {
  JUNE: 'Jun',
  JUL: 'Jul',
  AUG: 'Aug',
  SEPT: 'Sep',
  OCT: 'Oct',
  NOV: 'Nov',
  DEC: 'Dec',
  JAN: 'Jan',
  FEB: 'Feb',
  MAR: 'Mar',
  APR: 'Apr',
};
const PASSING_GRADE = 75;

const Grade = ({ value }) => (
  <span className={value != null && value < PASSING_GRADE ? 'text-red-600' : ''}>
    {value ?? '—'}
  </span>
);

const cell = 'px-3 py-2 text-center';
const headerCell = `${cell} font-semibold text-gray-600`;

const GradeReport = ({ report, reportCardHref }) => {
  const daysPresent = report.attendance?.daysPresent || {};
  const schoolDays = report.attendance?.schoolDays || {};
  const months = Object.keys(MONTH_LABELS);
  const hasAttendance = months.some((m) => daysPresent[m] != null);
  const hasTraits = (report.traits || []).some((t) =>
    Object.values(t.marks || {}).some(Boolean)
  );
  const hasCoreValues =
    !hasTraits &&
    (report.coreValues || []).some((v) =>
      Object.values(v.marks || {}).some(Boolean)
    );
  const comments = Object.entries(report.comments || {}).filter(
    ([, text]) => text
  );

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="text-lg font-semibold">
          Grades · S.Y. {report.schoolYear}
        </h3>
        {report.school && (
          <p className="text-xs text-gray-500">{report.school}</p>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b bg-gray-50 dark:bg-transparent">
              <th className={`${headerCell} text-left`}>Learning Areas</th>
              <th className={headerCell}>Term 1</th>
              <th className={headerCell}>Term 2</th>
              <th className={headerCell}>Term 3</th>
              <th className={headerCell}>Final</th>
              <th className={headerCell}>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {report.subjects.map((subject) => (
              <Fragment key={subject.key}>
                <tr className="border-b">
                  <td className="px-3 py-2 font-medium">{subject.label}</td>
                  {subject.terms.map((grade, i) => (
                    <td key={i} className={cell}>
                      <Grade value={grade} />
                    </td>
                  ))}
                  <td className={`${cell} font-semibold`}>
                    <Grade value={subject.final} />
                  </td>
                  <td className={`${cell} text-xs`}>
                    {subject.final == null
                      ? ''
                      : subject.final >= PASSING_GRADE
                      ? 'Passed'
                      : 'Failed'}
                  </td>
                </tr>
                {subject.parts.map((part) => (
                  <tr
                    key={`${subject.key}-${part.key}`}
                    className="border-b text-gray-500"
                  >
                    <td className="px-3 py-1.5 pl-8 text-xs">{part.label}</td>
                    {part.terms.map((grade, i) => (
                      <td key={i} className={`${cell} py-1.5 text-xs`}>
                        <Grade value={grade} />
                      </td>
                    ))}
                    <td className={`${cell} py-1.5 text-xs`}>
                      <Grade value={part.final} />
                    </td>
                    <td />
                  </tr>
                ))}
              </Fragment>
            ))}
            <tr className="font-semibold bg-gray-50 dark:bg-transparent">
              <td className="px-3 py-2">General Average</td>
              {report.averages.map((average, i) => (
                <td key={i} className={cell}>
                  {average ?? '—'}
                </td>
              ))}
              <td className={cell}>{report.generalAverage ?? '—'}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Final grades and the general average will be added by the school.
        Passing grade is {PASSING_GRADE}.
      </p>
      {reportCardHref && (
        <div className="mt-3">
          <Link href={reportCardHref}>
            <a
              className="inline-block px-4 py-2 text-sm text-white rounded bg-primary-500 hover:bg-primary-400"
              rel="noopener noreferrer"
              target="_blank"
            >
              View / Print Report Card
            </a>
          </Link>
        </div>
      )}

      {hasAttendance && (
        <div className="mt-6 overflow-x-auto">
          <h4 className="mb-2 text-sm font-semibold">Attendance</h4>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-gray-50 dark:bg-transparent">
                <th className={`${headerCell} text-left`} />
                {months.map((m) => (
                  <th key={m} className={headerCell}>
                    {MONTH_LABELS[m]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <td className="px-3 py-2 font-medium">School days</td>
                {months.map((m) => (
                  <td key={m} className={cell}>
                    {schoolDays[m] ?? ''}
                  </td>
                ))}
              </tr>
              <tr className="border-b">
                <td className="px-3 py-2 font-medium">Days present</td>
                {months.map((m) => (
                  <td key={m} className={cell}>
                    {daysPresent[m] ?? ''}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {hasTraits && (
        <div className="mt-6 overflow-x-auto">
          <h4 className="mb-2 text-sm font-semibold">
            Spiritual &amp; Social Development
          </h4>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-gray-50 dark:bg-transparent">
                <th className={`${headerCell} text-left`}>Trait</th>
                <th className={headerCell}>Term 1</th>
                <th className={headerCell}>Term 2</th>
                <th className={headerCell}>Term 3</th>
              </tr>
            </thead>
            <tbody>
              {report.traits.map((t) => (
                <tr key={t.trait} className="border-b">
                  <td className="px-3 py-2 font-medium">{t.trait}</td>
                  {['1', '2', '3'].map((term) => (
                    <td key={term} className={cell}>
                      {t.marks[term] || '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-500">
            E Excellent · VS Very Satisfactory · S Satisfactory · I Improving ·
            NI Needs Improvement
          </p>
        </div>
      )}

      {hasCoreValues && (
        <div className="mt-6 overflow-x-auto">
          <h4 className="mb-2 text-sm font-semibold">Core Values</h4>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-gray-50 dark:bg-transparent">
                <th className={`${headerCell} text-left`}>Value</th>
                <th className={headerCell}>Term 1</th>
                <th className={headerCell}>Term 2</th>
                <th className={headerCell}>Term 3</th>
              </tr>
            </thead>
            <tbody>
              {report.coreValues.map((v) => (
                <tr key={v.value} className="border-b">
                  <td className="px-3 py-2 font-medium">{v.value}</td>
                  {['1', '2', '3'].map((term) => (
                    <td key={term} className={cell}>
                      {v.marks[term] || '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-500">
            AO Always Observed · SO Sometimes Observed · RO Rarely Observed ·
            NO Not Observed
          </p>
        </div>
      )}

      {comments.length > 0 && (
        <div className="mt-6">
          <h4 className="mb-2 text-sm font-semibold">Teacher&apos;s Comments</h4>
          {comments.map(([term, text]) => (
            <p key={term} className="text-sm text-gray-700 dark:text-gray-300">
              <span className="font-medium">Term {term}:</span> {text}
            </p>
          ))}
        </div>
      )}
    </Card>
  );
};

export default GradeReport;

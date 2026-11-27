// Form 138-E, Mandaue Christian School elementary report card (DOTM layout),
// printed on long bond paper in landscape: two panels per page.

const MONTHS = [
  ['JUNE', 'JUN'],
  ['JUL', 'JUL'],
  ['AUG', 'AUG'],
  ['SEPT', 'SEPT'],
  ['OCT', 'OCT'],
  ['NOV', 'NOV'],
  ['DEC', 'DEC'],
  ['JAN', 'JAN'],
  ['FEB', 'FEB'],
  ['MAR', 'MAR'],
  ['APR', 'APR'],
];

const LEARNING_AREAS = [
  ['english', 'English'],
  ['filipino', 'Filipino'],
  ['math', 'Mathematics'],
  ['science', 'Science'],
  ['araling_panlipunan', 'Social Studies (AP)'],
  ['values', 'Values Educ/Bible(EP)'],
  ['mapeh', 'MAPEH'],
  ['he', 'H.E.L.E.'],
];

const CORE_VALUES = [
  [
    'Maka-Diyos',
    'Everyone expresses one’s spiritual beliefs while respecting the spiritual beliefs of others.',
  ],
  ['Makatao', 'Is sensitive to individual, social and cultural differences.'],
  [
    'Maka-Kalikasan',
    'Cares for the environment and utilizes resources wisely, judiciously, and economically.',
  ],
  [
    'Maka-bansa',
    'Demonstrate pride in being a Filipino; exercises the rights and responsibilities of a Filipino citizen.',
  ],
];

const PRINCIPAL = 'DR. MARIA ROSARIO B. ALFAFARA';

const td = 'border border-black px-1 py-1 text-center';
const th = `${td} font-bold`;

const sum = (values) => {
  const filled = values.filter((v) => v != null);
  return filled.length ? filled.reduce((a, b) => a + b, 0) : null;
};

const Line = ({ label, className = '' }) => (
  <div className={`flex items-end gap-2 ${className}`}>
    {label && <span className="whitespace-nowrap">{label}</span>}
    <span className="flex-1 border-b border-black" />
  </div>
);

const Panel = ({ children }) => (
  <section className="flex flex-col w-1/2 h-full px-10 py-8 overflow-hidden">
    {children}
  </section>
);

const Page = ({ children }) => (
  <div className="report-card-page relative flex mx-auto mb-8 bg-white shadow-lg print:shadow-none print:mb-0">
    {children}
  </div>
);

const MandaueElementary = ({ report }) => {
  const subjects = Object.fromEntries(report.subjects.map((s) => [s.key, s]));
  const marks = Object.fromEntries(
    report.coreValues.map((v) => [v.value.toLowerCase(), v.marks])
  );
  const schoolDays = report.attendance?.schoolDays || {};
  const daysPresent = report.attendance?.daysPresent || {};

  return (
    <div className="report-card text-[11pt] leading-snug text-black">
      {/* Outside: attendance and comments | cover */}
      <Page>
        <Panel>
          <h2 className="mb-2 text-center font-bold tracking-[0.3em]">
            ATTENDANCE
          </h2>
          <table className="w-full text-[9pt] border-collapse">
            <thead>
              <tr>
                <th className={th} />
                {MONTHS.map(([, label]) => (
                  <th key={label} className={th}>
                    {label}
                  </th>
                ))}
                <th className={th}>TOTAL</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={`${td} text-left font-bold`}>SCHOOL DAYS</td>
                {MONTHS.map(([key]) => (
                  <td key={key} className={td}>
                    {schoolDays[key] ?? ''}
                  </td>
                ))}
                <td className={`${td} font-bold`}>
                  {sum(MONTHS.map(([key]) => schoolDays[key])) ?? ''}
                </td>
              </tr>
              <tr>
                <td className={`${td} text-left font-bold`}>DAYS PRESENT</td>
                {MONTHS.map(([key]) => (
                  <td key={key} className={td}>
                    {daysPresent[key] ?? ''}
                  </td>
                ))}
                <td className={`${td} font-bold`}>
                  {sum(MONTHS.map(([key]) => daysPresent[key])) ?? ''}
                </td>
              </tr>
              <tr>
                <td className={`${td} text-left font-bold`}>TIMES TARDY</td>
                {MONTHS.map(([key]) => (
                  <td key={key} className={td} />
                ))}
                <td className={td} />
              </tr>
            </tbody>
          </table>

          <h2 className="mt-8 mb-2 font-bold">TEACHER’S COMMENT</h2>
          {['1', '2', '3'].map((term) => (
            <div key={term} className="mb-3">
              <span className="font-semibold">Term {term} – </span>
              <span>{report.comments?.[term] || ''}</span>
              {!report.comments?.[term] && (
                <span className="block mt-4 border-b border-black" />
              )}
            </div>
          ))}

          <h2 className="mt-8 mb-4 font-bold">PARENT’S SIGNATURE</h2>
          {['1', '2', '3'].map((term) => (
            <Line key={term} label={`Term ${term}`} className="mb-6" />
          ))}
        </Panel>

        <Panel>
          <div className="flex items-start justify-between">
            <img
              alt="Mandaue Christian School"
              className="h-24"
              src="/images/report-card/mandaue-christian-school-logo.png"
            />
            <p className="font-bold">FORM 138 – E</p>
            <img
              alt="Living Pupil Homeschool"
              className="h-28"
              src="/images/report-card/living-pupil-logo.png"
            />
          </div>
          <div className="mt-2 text-center">
            <p className="text-lg font-bold">MANDAUE CHRISTIAN SCHOOL, INC.</p>
            <p className="font-bold">LIVING PUPIL HOMESCHOOL</p>
            <p className="text-[9pt]">
              Living Pupil Homeschool, Lot 49 Sector 6 Greenview Subdivision
              Pagsabungan, Mandaue City, Cebu 6014
            </p>
            <p className="text-[9pt]">
              Tel. No. (032) 252 7568 / +63 917 1199 351
            </p>
            <p className="mt-4 text-xl font-bold">Elementary Report Card</p>
            <p className="font-semibold">School Year: {report.schoolYear}</p>
          </div>

          <div className="grid grid-cols-2 mt-5 gap-x-6 gap-y-2">
            <div className="flex col-span-2 gap-2">
              <span className="font-semibold">Name:</span>
              <span className="flex-1 border-b border-black">
                {report.student?.name || ''}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="font-semibold">Sex:</span>
              <span className="flex-1 border-b border-black">
                {report.student?.sex || ''}
              </span>
            </div>
            <div className="flex gap-2">
              <span className="font-semibold">Level:</span>
              <span className="flex-1 border-b border-black">
                {report.student?.level || ''}
              </span>
            </div>
            <div className="flex col-span-2 gap-2">
              <span className="font-semibold">LRN:</span>
              <span className="flex-1 border-b border-black" />
            </div>
          </div>

          <p className="mt-5 text-[10pt]">Dear Parents,</p>
          <p className="mt-1 text-[10pt] indent-8 text-justify">
            This REPORT CARD shows the ability and the progress your child has
            made in the different learning areas as well as in character
            development. This school welcomes you if you desire to know more in
            making your child achieve fully his/her potential.
          </p>

          <div className="mt-5 text-[10pt]">
            <Line label="Eligible for Transfer and Admission to:" />
            <div className="flex justify-between mt-6 gap-10">
              <div className="flex-1 text-center">
                <span className="block border-b border-black h-5" />
                Date
              </div>
              <div className="flex-1 text-center">
                <span className="block font-bold border-b border-black">
                  {PRINCIPAL}
                </span>
                Principal
              </div>
            </div>
            <p className="mt-4 font-bold text-center">
              Cancellation of Transfer Eligibility
            </p>
            <Line label="Has been admitted to" className="mt-2" />
            <p className="text-center text-[9pt]">Name of School</p>
            <div className="flex justify-between mt-4 gap-10">
              <div className="flex-1 text-center">
                <span className="block border-b border-black h-5" />
                Date
              </div>
              <div className="flex-1 text-center">
                <span className="block border-b border-black h-5" />
                Principal
              </div>
            </div>
          </div>
        </Panel>
        <img
          alt=""
          className="absolute bottom-0 left-0 w-full h-12 pointer-events-none"
          src="/images/report-card/wave.png"
        />
      </Page>

      {/* Inside: academic performance | character building */}
      <Page>
        <Panel>
          <h2 className="mb-3 text-center font-bold tracking-[0.3em]">
            I. ACADEMIC PERFORMANCE
          </h2>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={th} rowSpan={2}>
                  LEARNING AREAS
                </th>
                <th className={th} colSpan={3}>
                  TERM
                </th>
                <th className={th} rowSpan={2}>
                  FINAL
                </th>
                <th className={th} rowSpan={2}>
                  REMARKS
                </th>
              </tr>
              <tr>
                <th className={`${th} w-14`}>1</th>
                <th className={`${th} w-14`}>2</th>
                <th className={`${th} w-14`}>3</th>
              </tr>
            </thead>
            <tbody>
              {LEARNING_AREAS.map(([key, label]) => (
                <tr key={key}>
                  <td className={`${td} text-left py-2`}>{label}</td>
                  {[0, 1, 2].map((i) => (
                    <td key={i} className={td}>
                      {subjects[key]?.terms[i] ?? ''}
                    </td>
                  ))}
                  <td className={td}>{subjects[key]?.final ?? ''}</td>
                  <td className={td} />
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end mt-3 gap-2 font-bold">
            <span>GENERAL AVERAGE:</span>
            <span className="w-24 border-b border-black text-center">
              {report.generalAverage ?? ''}
            </span>
          </div>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-center font-bold tracking-[0.3em]">
            II. CHARACTER BUILDING
          </h2>
          <table className="w-full text-[10pt] border-collapse">
            <thead>
              <tr>
                <th className={th} rowSpan={2}>
                  CORE VALUES
                </th>
                <th className={th} rowSpan={2}>
                  BEHAVIOR STATEMENTS
                </th>
                <th className={th} colSpan={3}>
                  TERM
                </th>
              </tr>
              <tr>
                <th className={`${th} w-12`}>1</th>
                <th className={`${th} w-12`}>2</th>
                <th className={`${th} w-12`}>3</th>
              </tr>
            </thead>
            <tbody>
              {CORE_VALUES.map(([value, statement]) => (
                <tr key={value}>
                  <td className={`${td} font-semibold`}>{value}</td>
                  <td className={`${td} text-left`}>{statement}</td>
                  {['1', '2', '3'].map((term) => (
                    <td key={term} className={td}>
                      {marks[value.toLowerCase()]?.[term] || ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <table className="mt-5 text-[10pt] border-collapse">
            <thead>
              <tr>
                <th className={th} colSpan={2}>
                  OBSERVED VALUES
                </th>
              </tr>
              <tr>
                <th className={th}>Marking</th>
                <th className={th}>Non-numerical Rating</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['AO', 'Always observed'],
                ['SO', 'Sometimes observed'],
                ['RO', 'Rarely Observed'],
                ['NO', 'Not Observed'],
              ].map(([mark, rating]) => (
                <tr key={mark}>
                  <td className={td}>{mark}</td>
                  <td className={`${td} text-left px-3`}>{rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <img
          alt=""
          className="absolute bottom-0 left-0 w-full h-12 pointer-events-none"
          src="/images/report-card/wave.png"
        />
      </Page>
    </div>
  );
};

export default MandaueElementary;

import { useState } from 'react';
import Content from '@/components/Content/index';
import Meta from '@/components/Meta';
import { AccountLayout } from '@/layouts/index';
import Card from '@/components/Card';
import GradeReport from '@/components/GradeReport';
import { useWorkspace } from '@/providers/workspace';
import { useGradeSubmissions } from '@/hooks/data';
import JotFormEmbed from 'react-jotform-embed';
import { GradeLevel } from '@prisma/client';
import { ChevronDownIcon } from '@heroicons/react/outline';
import { getSession } from 'next-auth/react';
import {
  PartnerSchool,
  formatStudentPartnerSchools,
  getUsPartnerSchool,
} from '@/utils/constants';

// Homelife Academy and Dual use this one term form.
const HOMELIFE_DUAL_TERM_FORM_ID = '262088747216464';

// S.Y. 2026-2027 Term Requirements - by partner school
const termForms = {
  [PartnerSchool.KAIROS]: HOMELIFE_DUAL_TERM_FORM_ID,
  [PartnerSchool.MANDAUE]: '262098951793472',
};

// S.Y. 2026-2027 Year End Requirements - by partner school and grade band
// K2 | Grades 1-3 | Grades 4-6 | Grades 7-10
const yearEndForms = {
  [PartnerSchool.KAIROS]: {
    [GradeLevel.K2]: '261957952103461',
    [GradeLevel.GRADE_1]: '261958436762470',
    [GradeLevel.GRADE_2]: '261958436762470',
    [GradeLevel.GRADE_3]: '261958436762470',
    [GradeLevel.GRADE_4]: '261958956818479',
    [GradeLevel.GRADE_5]: '261958956818479',
    [GradeLevel.GRADE_6]: '261958956818479',
    [GradeLevel.GRADE_7]: '261958599117474',
    [GradeLevel.GRADE_8]: '261958599117474',
    [GradeLevel.GRADE_9]: '261958599117474',
    [GradeLevel.GRADE_10]: '261958599117474',
  },
  [PartnerSchool.MANDAUE]: {
    [GradeLevel.K2]: '262097919231462',
    [GradeLevel.GRADE_1]: '262098072330453',
    [GradeLevel.GRADE_2]: '262098072330453',
    [GradeLevel.GRADE_3]: '262098072330453',
    [GradeLevel.GRADE_4]: '262098587041463',
    [GradeLevel.GRADE_5]: '262098587041463',
    [GradeLevel.GRADE_6]: '262098587041463',
    [GradeLevel.GRADE_7]: '262098100048451',
    [GradeLevel.GRADE_8]: '262098100048451',
    [GradeLevel.GRADE_9]: '262098100048451',
    [GradeLevel.GRADE_10]: '262098100048451',
  },
};

const formatSubmittedDate = (value) =>
  new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

const Grades = () => {
  const { workspace } = useWorkspace();
  const [formPage, setFormPage] = useState('card');

  const handleSelectChange = (event) => {
    setFormPage(event.target.value);
  };

  const gradesDisabled = Boolean(workspace?.studentRecord?.gradesDisabled);
  const { data: gradeData } = useGradeSubmissions(
    workspace && !gradesDisabled ? workspace.slug : null,
  );
  const termSubmissions = gradeData?.submissions || [];
  const gradeReport = gradeData?.report;
  const schoolYearReportCardUrl =
    workspace?.studentRecord?.schoolYearReportCard;
  const gradeLevel = workspace?.studentRecord?.incomingGradeLevel;
  const storedPartnerSchool = workspace?.studentRecord?.partnerSchool;
  const partnerSchool = getUsPartnerSchool(storedPartnerSchool);
  const showPartnerForms = formPage === 'term' || formPage === 'year-end';

  const isHomelifeOrDual =
    workspace?.studentRecord?.accreditation === 'DUAL' ||
    storedPartnerSchool === PartnerSchool.HOMELIFE_ACADEMY ||
    storedPartnerSchool === PartnerSchool.HOMELIFE_KAIROS ||
    storedPartnerSchool === PartnerSchool.HOMELIFE_MANDAUE;

  const getFormId = () => {
    if (formPage === 'term' && isHomelifeOrDual) {
      return HOMELIFE_DUAL_TERM_FORM_ID;
    }

    if (!partnerSchool) return null;

    if (formPage === 'term') {
      return termForms[partnerSchool];
    }

    if (formPage === 'year-end') {
      return yearEndForms[partnerSchool]?.[gradeLevel];
    }

    return null;
  };

  const formId = getFormId();

  return (
    <AccountLayout>
      {workspace ? (
        <>
          <Meta title="Living Pupil Homeschool - Student Grades" />
          <Content.Title
            title={`${workspace.name} - Grades`}
            subtitle="View your student's grades"
          />
          <Content.Divider />
          {gradesDisabled ? (
            <Card>
              <div className="p-4 text-center">
                <p className="text-lg font-semibold text-red-500">
                  Grade uploads are currently disabled. Please settle any
                  outstanding dues first.
                </p>
              </div>
            </Card>
          ) : (
            <Content.Container>
              <div className="relative inline-block w-full sm:w-1/2 md:w-1/3 border-none">
                <select
                  className="w-full px-3 py-1.5 text-xs sm:text-sm capitalize rounded appearance-none border leading-tight"
                  onChange={handleSelectChange}
                  value={formPage}
                >
                  <option value="term">Term Requirements</option>
                  <option value="year-end">Year End Requirements</option>
                  <option value="card">Card</option>
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                  <ChevronDownIcon className="w-5 h-5" />
                </div>
              </div>

              {formPage === 'term' && termSubmissions.length > 0 && (
                <div className="mt-4 space-y-3">
                  {termSubmissions.map((submission) => (
                    <Card key={submission.id}>
                      <p className="font-semibold">
                        {submission.term} grading sheet received
                      </p>
                      <p className="mt-1 text-sm text-gray-600">
                        {submission.gradeLevel} · S.Y. {submission.schoolYear}{' '}
                        · Submitted {formatSubmittedDate(submission.submittedAt)}
                      </p>
                      <p className="mt-2 text-sm text-gray-600">
                        {submission.scoresStatus === 'READ'
                          ? 'Scores are ready. Choose Card to see them.'
                          : 'Scores are not ready yet. The grading sheet has not been read.'}
                      </p>
                    </Card>
                  ))}
                </div>
              )}

              {showPartnerForms && !storedPartnerSchool && (
                <p className="mt-4 text-gray-600">
                  Partner school not assigned. Please contact Living Pupil.
                </p>
              )}

              {showPartnerForms && storedPartnerSchool && (
                <>
                  <p className="mt-3 text-sm text-gray-600">
                    Partner School:{' '}
                    {formatStudentPartnerSchools(workspace?.studentRecord)}
                  </p>
                  {formId ? (
                    <div className="mt-4 min-h-[600px] w-full">
                      <JotFormEmbed
                        key={`${formPage}-${partnerSchool}-${gradeLevel}`}
                        src={`https://form.jotform.com/${formId}`}
                        scrolling={true}
                        style={{ height: '100%', minHeight: 600 }}
                      />
                    </div>
                  ) : (
                    <p className="mt-4 text-gray-600">
                      No form available for this partner school or grade level.
                    </p>
                  )}
                </>
              )}

              {formPage === 'card' && (
                <div className="mt-4 space-y-4">
                  {gradeReport && (
                    <GradeReport
                      report={gradeReport}
                      reportCardHref={
                        gradeReport.layout
                          ? `/account/${workspace.slug}/report-card`
                          : null
                      }
                    />
                  )}
                  {schoolYearReportCardUrl ? (
                    <>
                      <div className="w-full min-h-[600px] border rounded overflow-hidden bg-gray-50">
                        <iframe
                          className="w-full min-h-[600px] border-0"
                          src={`https://docs.google.com/gview?url=${encodeURIComponent(
                            schoolYearReportCardUrl,
                          )}&embedded=true`}
                          title="School Year Report Card"
                        />
                      </div>
                      <a
                        className="inline-block px-4 py-2 text-sm text-white rounded bg-primary-500 hover:bg-primary-400"
                        download
                        href={schoolYearReportCardUrl}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        Download Report Card
                      </a>
                    </>
                  ) : (
                    <p className="text-gray-600">
                      No school year report card has been uploaded yet.
                    </p>
                  )}
                </div>
              )}
            </Content.Container>
          )}
        </>
      ) : null}
    </AccountLayout>
  );
};

// Force server-side rendering to ensure router.query is available
export const getServerSideProps = async (context) => {
  const session = await getSession(context);

  // Redirect to login if not authenticated, preserving the original URL
  if (!session) {
    const callbackUrl = encodeURIComponent(
      context.resolvedUrl || context.req.url,
    );
    return {
      redirect: {
        destination: `/auth/login?callbackUrl=${callbackUrl}`,
        permanent: false,
      },
    };
  }

  // Return empty props - workspace will be loaded by AccountLayout
  return {
    props: {},
  };
};

export default Grades;

import { useRouter } from 'next/router';
import { getSession } from 'next-auth/react';
import Meta from '@/components/Meta';
import KairosElementary from '@/components/ReportCard/KairosElementary';
import MandaueElementary from '@/components/ReportCard/MandaueElementary';
import { useGradeSubmissions } from '@/hooks/data';

const LAYOUTS = {
  'mcn-g4-6': MandaueElementary,
  'kairos-g4-6': KairosElementary,
};

const ReportCard = () => {
  const router = useRouter();
  const { workspaceSlug } = router.query;
  const { data, isError: error, isLoading } =
    useGradeSubmissions(workspaceSlug);
  const report = data?.report;
  const Layout = report?.layout ? LAYOUTS[report.layout] : null;

  let message = null;
  if (error) message = 'Unable to load the report card.';
  else if (isLoading || !data) message = 'Loading report card…';
  else if (!report) message = 'No grades have been read for this student yet.';
  else if (!Layout)
    message = 'The report card for this grade level is not available yet.';

  return (
    <main className="min-h-screen py-6 bg-gray-200 print:p-0 print:bg-white">
      <Meta title="Living Pupil Homeschool - Report Card" />
      <style jsx global>{`
        .report-card-page {
          width: 13in;
          height: 8.5in;
          font-family: 'Arial Narrow', Arial, sans-serif;
        }
        @page {
          size: 13in 8.5in;
          margin: 0;
        }
        @media print {
          html,
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .report-card-page {
            break-after: page;
          }
        }
      `}</style>

      <div className="flex items-center justify-between max-w-[13in] mx-auto mb-4 px-2 print:hidden">
        <button
          className="text-sm text-gray-700 underline"
          onClick={() => router.push(`/account/${workspaceSlug}/grades`)}
          type="button"
        >
          ← Back to Grades
        </button>
        {Layout && (
          <button
            className="px-4 py-2 text-sm text-white rounded bg-primary-500 hover:bg-primary-400"
            onClick={() => window.print()}
            type="button"
          >
            Print / Save as PDF
          </button>
        )}
      </div>

      {message ? (
        <p className="text-center text-gray-600">{message}</p>
      ) : (
        <>
          <p className="max-w-[13in] mx-auto mb-4 px-2 text-xs text-gray-600 print:hidden">
            Use long bond paper (8.5 × 13 in), landscape. Final grades and
            the general average will be added by the school.
          </p>
          <Layout report={report} />
        </>
      )}
    </main>
  );
};

export const getServerSideProps = async (context) => {
  const session = await getSession(context);

  if (!session) {
    const callbackUrl = encodeURIComponent(
      context.resolvedUrl || context.req.url
    );
    return {
      redirect: {
        destination: `/auth/login?callbackUrl=${callbackUrl}`,
        permanent: false,
      },
    };
  }

  return { props: {} };
};

export default ReportCard;

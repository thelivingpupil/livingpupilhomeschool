import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';

import Card from '@/components/Card';
import Content from '@/components/Content';
import Meta from '@/components/Meta';
import { useStudents } from '@/hooks/data';
import api from '@/lib/common/api';
import { AdminLayout } from '@/layouts/index';
import { GRADE_LEVEL } from '@/utils/constants';

const FILTERS = [
  { id: 'disabled', label: 'Disabled' },
  { id: 'enabled', label: 'Enabled' },
  { id: 'all', label: 'All' },
];

const PAGE_SIZES = [10, 25, 50, 100];

const studentName = (student) =>
  [student.firstName, student.middleName, student.lastName]
    .filter(Boolean)
    .join(' ');

const DisabledGrades = () => {
  const { data, isLoading } = useStudents();
  const [filter, setFilter] = useState('disabled');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const students = useMemo(() => {
    const records = data?.students || [];
    return [...records].sort((left, right) =>
      studentName(left).localeCompare(studentName(right))
    );
  }, [data]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return students.filter((student) => {
      const disabled = Boolean(student.gradesDisabled);
      const matchesStatus =
        filter === 'all' ||
        (filter === 'disabled' ? disabled : !disabled);
      const email = student.student?.creator?.email || '';
      const matchesQuery =
        needle.length === 0 ||
        studentName(student).toLowerCase().includes(needle) ||
        email.toLowerCase().includes(needle);
      return matchesStatus && matchesQuery;
    });
  }, [students, filter, query]);

  const disabledCount = students.filter((student) => student.gradesDisabled)
    .length;
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = visible.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const pageRows = visible.slice(pageStart, pageStart + pageSize);
  const selectedStudents = selected
    .map((studentId) =>
      students.find((student) => student.studentId === studentId)
    )
    .filter(Boolean);
  const allPageSelected =
    pageRows.length > 0 &&
    pageRows.every((student) => selected.includes(student.studentId));

  const toggleOne = (studentId, checked) => {
    setSelected((current) =>
      checked
        ? [...current, studentId]
        : current.filter((id) => id !== studentId)
    );
  };

  const togglePage = (checked) => {
    const pageIds = pageRows.map((student) => student.studentId);
    setSelected((current) => {
      if (checked) {
        return [...new Set([...current, ...pageIds])];
      }
      return current.filter((id) => !pageIds.includes(id));
    });
  };

  const applyStatus = (gradesDisabled) => {
    if (selectedStudents.length === 0 || isSaving) return;
    const studentIds = selectedStudents.map((student) => student.studentId);
    setIsSaving(true);
    api('/api/admin/students/grades-access', {
      body: { studentIds, gradesDisabled },
      method: 'PUT',
    })
      .then((response) => {
        setIsSaving(false);
        if (response.errors) {
          Object.keys(response.errors).forEach((error) =>
            toast.error(response.errors[error].msg)
          );
          return;
        }
        window.location.reload();
      })
      .catch((error) => {
        setIsSaving(false);
        toast.error(error.message || 'Failed to update grades access');
      });
  };

  return (
    <AdminLayout>
      <Meta title="Living Pupil Homeschool - Disabled Grades" />
      <Content.Title
        title="Disabled Grades"
        subtitle="Turn grades on or off for individual students. Siblings stay on separate rows."
      />
      <Content.Divider />
      <Card>
        <Card.Body title="Student grades access">
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
            <span>{disabledCount} disabled</span>
            <span>{students.length - disabledCount} enabled</span>
            <span>{selectedStudents.length} selected</span>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <input
              className="w-full px-3 py-2 text-sm border rounded md:w-80"
              onChange={(event) => {
                setQuery(event.target.value);
                setSelected([]);
                setPage(1);
              }}
              placeholder="Search student or parent email"
              type="search"
              value={query}
            />
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((item) => (
                <button
                  className={`px-3 py-1 text-sm rounded ${
                    filter === item.id
                      ? 'bg-primary-500 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                  key={item.id}
                  onClick={() => {
                    setFilter(item.id);
                    setPage(1);
                  }}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="px-3 py-2 text-sm text-white rounded bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={selectedStudents.length === 0 || isSaving}
              onClick={() => applyStatus(false)}
              type="button"
            >
              {isSaving ? 'Saving...' : 'Enable selected'}
            </button>
            <button
              className="px-3 py-2 text-sm text-white rounded bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={selectedStudents.length === 0 || isSaving}
              onClick={() => applyStatus(true)}
              type="button"
            >
              {isSaving ? 'Saving...' : 'Disable selected'}
            </button>
          </div>
          {selectedStudents.length > 0 && (
            <div className="sticky top-0 z-10 p-3 space-y-2 bg-white border rounded">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-gray-700">
                  Selected ({selectedStudents.length})
                </p>
                <button
                  className="text-sm text-gray-600 underline hover:text-gray-800 disabled:opacity-50"
                  disabled={isSaving}
                  onClick={() => setSelected([])}
                  type="button"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedStudents.map((student) => (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-1 text-sm bg-gray-100 rounded-full"
                    key={student.studentId}
                  >
                    {studentName(student)}
                    <button
                      aria-label={`Remove ${studentName(student)}`}
                      className="px-1 text-gray-500 hover:text-gray-800 disabled:opacity-50"
                      disabled={isSaving}
                      onClick={() => toggleOne(student.studentId, false)}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="overflow-auto border rounded">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 w-10">
                    <input
                      checked={allPageSelected}
                      disabled={pageRows.length === 0 || isSaving}
                      onChange={(event) => togglePage(event.target.checked)}
                      type="checkbox"
                    />
                  </th>
                  <th className="p-3 font-medium text-left">Student</th>
                  <th className="p-3 font-medium text-left">Grade</th>
                  <th className="p-3 font-medium text-left">School year</th>
                  <th className="p-3 font-medium text-left">Parent email</th>
                  <th className="p-3 font-medium text-left">Grades</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td className="p-4 text-gray-500" colSpan={6}>
                      Loading students...
                    </td>
                  </tr>
                ) : visible.length === 0 ? (
                  <tr>
                    <td className="p-4 text-gray-500" colSpan={6}>
                      No students match this search.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((student) => {
                    const disabled = Boolean(student.gradesDisabled);
                    return (
                      <tr className="border-t" key={student.studentId}>
                        <td className="p-3">
                          <input
                            checked={selected.includes(student.studentId)}
                            disabled={isSaving}
                            onChange={(event) =>
                              toggleOne(student.studentId, event.target.checked)
                            }
                            type="checkbox"
                          />
                        </td>
                        <td className="p-3">{studentName(student)}</td>
                        <td className="p-3">
                          {GRADE_LEVEL[student.incomingGradeLevel] ||
                            student.incomingGradeLevel}
                        </td>
                        <td className="p-3">{student.schoolYear || '—'}</td>
                        <td className="p-3">
                          {student.student?.creator?.email || '—'}
                        </td>
                        <td className="p-3">
                          <span
                            className={`rounded-full py-0.5 text-xs px-2 ${
                              disabled
                                ? 'bg-red-100 text-red-700'
                                : 'bg-green-100 text-green-700'
                            }`}
                          >
                            {disabled ? 'Disabled' : 'Enabled'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {!isLoading && (
            <div className="flex flex-col md:flex-row justify-between items-center space-y-3 md:space-y-0">
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">Items per page:</span>
                <select
                  className="px-2 py-1 border rounded"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
                <span className="text-sm text-gray-600">
                  {visible.length === 0
                    ? '0 students'
                    : `${pageStart + 1}–${pageStart + pageRows.length} of ${visible.length}`}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </Card.Body>
      </Card>
    </AdminLayout>
  );
};

export default DisabledGrades;

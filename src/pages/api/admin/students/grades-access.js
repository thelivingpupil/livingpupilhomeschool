import { validateSession } from '@/config/api-validation';
import { updateGradesDisabledMany } from '@/prisma/services/student-record';

const MAX_STUDENTS = 500;

const handler = async (req, res) => {
  const { method } = req;

  if (method !== 'PUT') {
    return res.status(405).json({
      errors: { error: { msg: `${method} method unsupported` } },
    });
  }

  try {
    const session = await validateSession(req, res);

    if (!session || session.user?.userType !== 'ADMIN') {
      return res.status(403).json({
        errors: { error: { msg: 'Forbidden: Admin access required' } },
      });
    }

    const { studentIds, gradesDisabled } = req.body;
    const ids = Array.isArray(studentIds)
      ? [...new Set(studentIds.filter((id) => typeof id === 'string' && id))]
      : [];

    if (ids.length === 0) {
      return res.status(400).json({
        errors: { error: { msg: 'Select at least one student' } },
      });
    }

    if (ids.length > MAX_STUDENTS) {
      return res.status(400).json({
        errors: { error: { msg: `Select at most ${MAX_STUDENTS} students` } },
      });
    }

    if (typeof gradesDisabled !== 'boolean') {
      return res.status(400).json({
        errors: { error: { msg: 'gradesDisabled must be true or false' } },
      });
    }

    const result = await updateGradesDisabledMany(ids, gradesDisabled);

    return res.status(200).json({
      data: { updated: result.count, gradesDisabled },
    });
  } catch (error) {
    console.error('Error updating grades access:', error);
    return res.status(500).json({
      errors: { error: { msg: 'Failed to update grades access' } },
    });
  }
};

export default handler;

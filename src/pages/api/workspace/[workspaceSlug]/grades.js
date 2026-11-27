import { validateSession } from '@/config/api-validation';
import { getStudentGradeSubmissions } from '@/prisma/services/grade-submission';
import { getWorkspace } from '@/prisma/services/workspace';

const handler = async (req, res) => {
  const { method } = req;

  if (method === 'GET') {
    try {
      const session = await validateSession(req, res);
      const workspace = await getWorkspace(
        session.user.userId,
        session.user.email,
        req.query.workspaceSlug
      );

      if (!workspace) {
        return res
          .status(404)
          .json({ errors: { error: { msg: 'Workspace not found' } } });
      }

      const { submissions, report } = await getStudentGradeSubmissions(
        workspace.id
      );
      res.status(200).json({ data: { submissions, report } });
    } catch (error) {
      res.status(500).json({ errors: { error: { msg: error.message } } });
    }
  } else {
    res
      .status(405)
      .json({ errors: { error: { msg: `${method} method unsupported` } } });
  }
};

export default handler;

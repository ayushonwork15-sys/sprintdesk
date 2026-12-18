const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { isAdmin } = require('../middleware/roleMiddleware');
const { getAccessibleProjectIds, findProjectAndVerifyAccess } = require('../services/accessService');

const getActivities = asyncHandler(async (req, res) => {
  const { entityType, project: projectId, action, page = 1, limit = 30 } = req.query;

  const query = {};

  if (projectId) {
    await findProjectAndVerifyAccess(projectId, req.user);
    query.project = projectId;
  } else if (!isAdmin(req.user)) {
    const accessibleProjectIds = await getAccessibleProjectIds(req.user);
    query.$or = [
      { project: { $in: accessibleProjectIds } },
      { project: null, actor: req.user._id },
    ];
  }

  if (entityType && ['User', 'Project', 'Task', 'Bug'].includes(entityType)) {
    query.entityType = entityType;
  }

  if (action && action.trim()) {
    query.action = action.trim();
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const skip = (pageNum - 1) * limitNum;

  const [activities, total] = await Promise.all([
    ActivityLog.find(query)
      .populate('actor', 'name email role')
      .populate('project', 'name status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    ActivityLog.countDocuments(query),
  ]);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Activity history retrieved successfully.',
    data: activities,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

module.exports = { getActivities };

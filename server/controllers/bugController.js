const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { assertValidObjectId } = require('../utils/objectId');
const {
  getAccessibleProjectIds,
  findProjectAndVerifyAccess,
  isProjectMember,
  canManageProject,
  getIdString,
} = require('../services/accessService');
const { recordActivity } = require('../services/activityService');

const populateBug = (query) =>
  query
    .populate('project', 'name status owner')
    .populate('reportedBy', 'name email role')
    .populate('assignedTo', 'name email role jobTitle');

const getBugs = asyncHandler(async (req, res) => {
  const {
    project: projectId,
    severity,
    status,
    assignedTo,
    search,
    sort = 'newest',
    page = 1,
    limit = 100,
  } = req.query;

  const query = {};

  if (projectId) {
    await findProjectAndVerifyAccess(projectId, req.user);
    query.project = projectId;
  } else {
    const accessibleProjectIds = await getAccessibleProjectIds(req.user);
    query.project = { $in: accessibleProjectIds };
  }

  if (severity && ['Low', 'Medium', 'High', 'Critical'].includes(severity)) {
    query.severity = severity;
  }

  if (status && ['Open', 'In Progress', 'Resolved'].includes(status)) {
    query.status = status;
  }

  if (assignedTo) {
    assertValidObjectId(assignedTo, 'assignedTo user');
    query.assignedTo = assignedTo;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ title: regex }, { description: regex }];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
  };
  const sortOption = sortMap[sort] || sortMap.newest;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
  const skip = (pageNum - 1) * limitNum;

  const [bugs, total] = await Promise.all([
    populateBug(Bug.find(query)).sort(sortOption).skip(skip).limit(limitNum),
    Bug.countDocuments(query),
  ]);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Bugs retrieved successfully.',
    data: bugs,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

const createBug = asyncHandler(async (req, res) => {
  const { title, description, project: projectId, assignedTo, severity, status } = req.body;

  const project = await findProjectAndVerifyAccess(projectId, req.user);

  let assigneeUser = null;
  if (assignedTo) {
    assertValidObjectId(assignedTo, 'assignedTo user');
    assigneeUser = await User.findById(assignedTo);
    if (!assigneeUser) {
      throw new AppError('Assigned developer not found.', 404);
    }
    if (!isProjectMember(project, assigneeUser)) {
      throw new AppError('Assigned developer must be a member of the project.', 400);
    }
  }

  const bug = await Bug.create({
    title: title.trim(),
    description: description ? description.trim() : '',
    project: project._id,
    reportedBy: req.user._id,
    assignedTo: assigneeUser ? assigneeUser._id : null,
    severity: severity || 'Medium',
    status: status || 'Open',
  });

  const populated = await populateBug(Bug.findById(bug._id));

  await recordActivity({
    actor: req.user._id,
    action: 'BUG_REPORTED',
    entityType: 'Bug',
    entityId: bug._id,
    project: project._id,
    metadata: {
      bugTitle: bug.title,
      projectName: project.name,
      severity: bug.severity,
    },
  });

  return sendResponse(res, {
    statusCode: 201,
    message: 'Bug reported successfully.',
    data: populated,
  });
});

const getBugById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'bug');

  const bug = await populateBug(Bug.findById(req.params.id));
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  await findProjectAndVerifyAccess(bug.project._id, req.user);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Bug retrieved successfully.',
    data: bug,
  });
});

const updateBug = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'bug');

  const bug = await Bug.findById(req.params.id);
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(bug.project, req.user);
  const previousStatus = bug.status;

  const { title, description, assignedTo, severity, status } = req.body;

  if (assignedTo !== undefined) {
    if (assignedTo === null || assignedTo === '') {
      bug.assignedTo = null;
    } else {
      assertValidObjectId(assignedTo, 'assignedTo user');
      const assigneeUser = await User.findById(assignedTo);
      if (!assigneeUser) {
        throw new AppError('Assigned developer not found.', 404);
      }
      if (!isProjectMember(project, assigneeUser)) {
        throw new AppError('Assigned developer must be a member of the project.', 400);
      }
      bug.assignedTo = assigneeUser._id;
    }
  }

  if (title !== undefined) bug.title = title.trim();
  if (description !== undefined) bug.description = description.trim();
  if (severity !== undefined) bug.severity = severity;
  if (status !== undefined) bug.status = status;

  await bug.save();
  const populated = await populateBug(Bug.findById(bug._id));

  if (status && status !== previousStatus) {
    await recordActivity({
      actor: req.user._id,
      action: status === 'Resolved' ? 'BUG_RESOLVED' : 'BUG_STATUS_CHANGED',
      entityType: 'Bug',
      entityId: bug._id,
      project: project._id,
      metadata: {
        bugTitle: bug.title,
        projectName: project.name,
        severity: bug.severity,
        fromStatus: previousStatus,
        toStatus: status,
      },
    });
  } else {
    await recordActivity({
      actor: req.user._id,
      action: 'BUG_UPDATED',
      entityType: 'Bug',
      entityId: bug._id,
      project: project._id,
      metadata: {
        bugTitle: bug.title,
        projectName: project.name,
        severity: bug.severity,
      },
    });
  }

  return sendResponse(res, {
    statusCode: 200,
    message: 'Bug updated successfully.',
    data: populated,
  });
});

const updateBugStatus = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'bug');

  const bug = await Bug.findById(req.params.id);
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(bug.project, req.user);
  const previousStatus = bug.status;
  const { status } = req.body;

  bug.status = status;
  await bug.save();

  const populated = await populateBug(Bug.findById(bug._id));

  if (status !== previousStatus) {
    await recordActivity({
      actor: req.user._id,
      action: status === 'Resolved' ? 'BUG_RESOLVED' : 'BUG_STATUS_CHANGED',
      entityType: 'Bug',
      entityId: bug._id,
      project: project._id,
      metadata: {
        bugTitle: bug.title,
        projectName: project.name,
        severity: bug.severity,
        fromStatus: previousStatus,
        toStatus: status,
      },
    });
  }

  return sendResponse(res, {
    statusCode: 200,
    message: `Bug status updated to ${status}.`,
    data: populated,
  });
});

const deleteBug = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'bug');

  const bug = await Bug.findById(req.params.id);
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(bug.project, req.user);
  const userId = getIdString(req.user);
  const canDelete =
    canManageProject(project, req.user) ||
    getIdString(bug.reportedBy) === userId ||
    getIdString(bug.assignedTo) === userId;

  if (!canDelete) {
    throw new AppError('Forbidden. You do not have permission to delete this bug.', 403);
  }

  const bugTitle = bug.title;
  const bugId = bug._id;

  await Promise.all([
    Bug.deleteOne({ _id: bugId }),
    Comment.deleteMany({ entityType: 'Bug', entityId: bugId }),
  ]);

  await recordActivity({
    actor: req.user._id,
    action: 'BUG_DELETED',
    entityType: 'Bug',
    entityId: bugId,
    project: project._id,
    metadata: {
      bugTitle,
      projectName: project.name,
    },
  });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Bug deleted successfully.',
    data: { id: bugId },
  });
});

module.exports = {
  getBugs,
  createBug,
  getBugById,
  updateBug,
  updateBugStatus,
  deleteBug,
};

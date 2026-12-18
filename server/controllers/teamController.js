const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { assertValidObjectId } = require('../utils/objectId');
const { getAccessibleProjectsFilter } = require('../services/accessService');

const getTeam = asyncHandler(async (req, res) => {
  const { search, role } = req.query;

  const userQuery = {};
  if (role && ['Admin', 'Member'].includes(role)) {
    userQuery.role = role;
  }
  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    userQuery.$or = [{ name: regex }, { email: regex }, { jobTitle: regex }];
  }

  const accessibleProjectsFilter = getAccessibleProjectsFilter(req.user);

  const [users, accessibleProjects] = await Promise.all([
    User.find(userQuery).sort({ role: 1, name: 1 }).lean(),
    Project.find(accessibleProjectsFilter).select('name status owner members').lean(),
  ]);

  const accessibleProjectIds = accessibleProjects.map((p) => p._id);

  const [tasks, bugs, activities] = await Promise.all([
    Task.find({ project: { $in: accessibleProjectIds } })
      .select('assignedTo status project')
      .lean(),
    Bug.find({ project: { $in: accessibleProjectIds } })
      .select('assignedTo status severity')
      .lean(),
    ActivityLog.find({
      $or: [
        { project: { $in: accessibleProjectIds } },
        { project: null },
      ],
    })
      .select('actor createdAt')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean(),
  ]);

  const teamData = users.map((user) => {
    const uid = String(user._id);
    const memberProjects = accessibleProjects
      .filter(
        (p) =>
          String(p.owner) === uid ||
          (p.members || []).some((m) => String(m) === uid)
      )
      .map((p) => ({
        _id: p._id,
        name: p.name,
        status: p.status,
        isOwner: String(p.owner) === uid,
      }));

    const memberTasks = tasks.filter((t) => t.assignedTo && String(t.assignedTo) === uid);
    const completedTasks = memberTasks.filter((t) => t.status === 'Done').length;
    const memberOpenBugs = bugs.filter(
      (b) => b.assignedTo && String(b.assignedTo) === uid && b.status !== 'Resolved'
    ).length;

    const memberActivities = activities.filter((a) => String(a.actor) === uid);

    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      jobTitle: user.jobTitle || 'Software Engineer',
      createdAt: user.createdAt,
      assignedProjects: memberProjects,
      stats: {
        projectCount: memberProjects.length,
        assignedTasks: memberTasks.length,
        completedTasks,
        openBugs: memberOpenBugs,
        activityCount: memberActivities.length,
        lastActiveAt: memberActivities[0]?.createdAt || user.createdAt,
      },
    };
  });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Team members retrieved successfully.',
    data: teamData,
    meta: {
      total: teamData.length,
    },
  });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { role } = req.body;

  assertValidObjectId(userId, 'user');

  if (!['Admin', 'Member'].includes(role)) {
    throw new AppError('Role must be either Admin or Member.', 400);
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) {
    throw new AppError('User not found.', 404);
  }

  if (targetUser.role === 'Admin' && role === 'Member') {
    const adminCount = await User.countDocuments({ role: 'Admin' });
    if (adminCount <= 1) {
      throw new AppError('Cannot demote the only remaining Admin in the workspace.', 400);
    }
  }

  targetUser.role = role;
  await targetUser.save();

  return sendResponse(res, {
    statusCode: 200,
    message: `${targetUser.name}'s role updated to ${role}.`,
    data: targetUser.toJSON(),
  });
});

module.exports = {
  getTeam,
  updateUserRole,
};

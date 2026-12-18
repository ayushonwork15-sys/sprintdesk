const Project = require('../models/Project');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const User = require('../models/User');
const Comment = require('../models/Comment');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { assertValidObjectId, isValidObjectId } = require('../utils/objectId');
const {
  getAccessibleProjectsFilter,
  findProjectAndVerifyAccess,
  getIdString,
  canManageProject,
} = require('../services/accessService');
const { calculateProjectHealth, isTaskOverdue } = require('../services/projectHealthService');
const { recordActivity } = require('../services/activityService');

const enrichProjectsWithMetrics = async (projects, currentUser) => {
  if (!projects.length) return [];

  const projectIds = projects.map((p) => p._id);
  const [tasks, bugs] = await Promise.all([
    Task.find({ project: { $in: projectIds } }).select('project status dueDate').lean(),
    Bug.find({ project: { $in: projectIds } }).select('project severity status').lean(),
  ]);

  const tasksByProject = new Map();
  const bugsByProject = new Map();

  for (const task of tasks) {
    const key = String(task.project);
    if (!tasksByProject.has(key)) tasksByProject.set(key, []);
    tasksByProject.get(key).push(task);
  }

  for (const bug of bugs) {
    const key = String(bug.project);
    if (!bugsByProject.has(key)) bugsByProject.set(key, []);
    bugsByProject.get(key).push(bug);
  }

  const now = new Date();

  return projects.map((projectDoc) => {
    const projectObj = typeof projectDoc.toJSON === 'function' ? projectDoc.toJSON() : projectDoc;
    const key = String(projectObj._id);
    const projectTasks = tasksByProject.get(key) || [];
    const projectBugs = bugsByProject.get(key) || [];

    const totalTasks = projectTasks.length;
    const completedTasks = projectTasks.filter((t) => t.status === 'Done').length;
    const inProgressTasks = projectTasks.filter((t) => t.status === 'In Progress').length;
    const todoTasks = projectTasks.filter((t) => t.status === 'To Do').length;
    const overdueTasks = projectTasks.filter((t) => isTaskOverdue(t, now)).length;

    const totalBugs = projectBugs.length;
    const openBugs = projectBugs.filter((b) => b.status !== 'Resolved').length;
    const criticalOpenBugs = projectBugs.filter(
      (b) => b.severity === 'Critical' && b.status === 'Open'
    ).length;

    const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
    const health = calculateProjectHealth(projectTasks, projectBugs, now);

    return {
      ...projectObj,
      canManage: canManageProject(projectObj, currentUser),
      progress,
      taskStats: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: inProgressTasks,
        todo: todoTasks,
        overdue: overdueTasks,
      },
      bugStats: {
        total: totalBugs,
        open: openBugs,
        criticalOpen: criticalOpenBugs,
      },
      health,
    };
  });
};

const getProjects = asyncHandler(async (req, res) => {
  const { search, status, sort = 'newest', page = 1, limit = 50 } = req.query;

  const accessFilter = getAccessibleProjectsFilter(req.user);
  const query = { ...accessFilter };

  if (status && ['Active', 'Completed', 'On Hold'].includes(status)) {
    query.status = status;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$and = [
      ...(query.$and || []),
      { $or: [{ name: regex }, { description: regex }] },
    ];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    deadline_asc: { deadline: 1 },
    deadline_desc: { deadline: -1 },
    name_asc: { name: 1 },
    name_desc: { name: -1 },
  };
  const sortOption = sortMap[sort] || sortMap.newest;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [projects, total] = await Promise.all([
    Project.find(query)
      .populate('owner', 'name email role jobTitle')
      .populate('members', 'name email role jobTitle')
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum),
    Project.countDocuments(query),
  ]);

  const enriched = await enrichProjectsWithMetrics(projects, req.user);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Projects retrieved successfully.',
    data: enriched,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

const createProject = asyncHandler(async (req, res) => {
  const { name, description, startDate, deadline, status, members = [] } = req.body;

  const uniqueMemberIds = new Set([String(req.user._id)]);
  if (Array.isArray(members) && members.length > 0) {
    const validIds = members.filter((id) => isValidObjectId(id));
    if (validIds.length > 0) {
      const existingUsers = await User.find({ _id: { $in: validIds } }).select('_id').lean();
      for (const u of existingUsers) {
        uniqueMemberIds.add(String(u._id));
      }
    }
  }

  const project = await Project.create({
    name: name.trim(),
    description: description ? description.trim() : '',
    owner: req.user._id,
    members: Array.from(uniqueMemberIds),
    startDate: startDate ? new Date(startDate) : new Date(),
    deadline: new Date(deadline),
    status: status || 'Active',
  });

  await project.populate('owner', 'name email role jobTitle');
  await project.populate('members', 'name email role jobTitle');

  await recordActivity({
    actor: req.user._id,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    metadata: {
      projectName: project.name,
      status: project.status,
    },
  });

  const [enriched] = await enrichProjectsWithMetrics([project], req.user);

  return sendResponse(res, {
    statusCode: 201,
    message: 'Project created successfully.',
    data: enriched,
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await findProjectAndVerifyAccess(req.params.id, req.user);

  const [tasks, bugs, activities] = await Promise.all([
    Task.find({ project: project._id })
      .populate('assignedTo', 'name email role jobTitle')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 }),
    Bug.find({ project: project._id })
      .populate('reportedBy', 'name email role')
      .populate('assignedTo', 'name email role jobTitle')
      .sort({ createdAt: -1 }),
    ActivityLog.find({ project: project._id })
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  const now = new Date();
  const tasksWithOverdue = tasks.map((t) => ({
    ...t.toJSON(),
    isOverdue: isTaskOverdue(t, now),
  }));

  const health = calculateProjectHealth(tasks, bugs, now);
  const completedTasks = tasks.filter((t) => t.status === 'Done').length;
  const progress = tasks.length === 0 ? 0 : Math.round((completedTasks / tasks.length) * 100);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Project details retrieved successfully.',
    data: {
      ...project.toJSON(),
      canManage: canManageProject(project, req.user),
      progress,
      health,
      tasks: tasksWithOverdue,
      bugs,
      recentActivities: activities,
    },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await findProjectAndVerifyAccess(req.params.id, req.user, {
    requireManage: true,
  });

  const { name, description, startDate, deadline, status } = req.body;

  const nextStartDate = startDate ? new Date(startDate) : project.startDate;
  const nextDeadline = deadline ? new Date(deadline) : project.deadline;

  if (nextDeadline < nextStartDate) {
    throw new AppError('Deadline cannot be earlier than the start date.', 400);
  }

  if (name !== undefined) project.name = name.trim();
  if (description !== undefined) project.description = description.trim();
  if (startDate !== undefined) project.startDate = nextStartDate;
  if (deadline !== undefined) project.deadline = nextDeadline;
  if (status !== undefined) project.status = status;

  await project.save();
  await project.populate('owner', 'name email role jobTitle');
  await project.populate('members', 'name email role jobTitle');

  await recordActivity({
    actor: req.user._id,
    action: 'PROJECT_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    metadata: {
      projectName: project.name,
      status: project.status,
    },
  });

  const [enriched] = await enrichProjectsWithMetrics([project], req.user);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Project updated successfully.',
    data: enriched,
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await findProjectAndVerifyAccess(req.params.id, req.user, {
    requireManage: true,
  });

  const projectName = project.name;
  const projectId = project._id;

  await Promise.all([
    Task.deleteMany({ project: projectId }),
    Bug.deleteMany({ project: projectId }),
    Comment.deleteMany({ project: projectId }),
    Project.deleteOne({ _id: projectId }),
  ]);

  await recordActivity({
    actor: req.user._id,
    action: 'PROJECT_DELETED',
    entityType: 'Project',
    entityId: projectId,
    project: null,
    metadata: {
      projectName,
    },
  });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Project and its associated tasks and bugs were deleted successfully.',
    data: { id: projectId },
  });
});

const addProjectMember = asyncHandler(async (req, res) => {
  const project = await findProjectAndVerifyAccess(req.params.id, req.user, {
    requireManage: true,
  });

  const { userId, email } = req.body;
  let userToAdd = null;

  if (userId) {
    assertValidObjectId(userId, 'user');
    userToAdd = await User.findById(userId);
  } else if (email) {
    userToAdd = await User.findOne({ email: email.toLowerCase().trim() });
  }

  if (!userToAdd) {
    throw new AppError('User not found.', 404);
  }

  const alreadyMember = project.members.some(
    (m) => getIdString(m) === String(userToAdd._id)
  );
  if (alreadyMember) {
    throw new AppError('This user is already a member of the project.', 409);
  }

  project.members.push(userToAdd._id);
  await project.save();
  await project.populate('owner', 'name email role jobTitle');
  await project.populate('members', 'name email role jobTitle');

  await recordActivity({
    actor: req.user._id,
    action: 'MEMBER_ADDED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    metadata: {
      projectName: project.name,
      memberName: userToAdd.name,
      memberEmail: userToAdd.email,
    },
  });

  return sendResponse(res, {
    statusCode: 200,
    message: `${userToAdd.name} added to project successfully.`,
    data: project.toJSON(),
  });
});

const removeProjectMember = asyncHandler(async (req, res) => {
  const project = await findProjectAndVerifyAccess(req.params.id, req.user, {
    requireManage: true,
  });

  const { userId } = req.params;
  assertValidObjectId(userId, 'user');

  if (getIdString(project.owner) === String(userId)) {
    throw new AppError('The project owner cannot be removed from the project.', 400);
  }

  const memberExists = project.members.some((m) => getIdString(m) === String(userId));
  if (!memberExists) {
    throw new AppError('User is not a member of this project.', 404);
  }

  const removedUser = project.members.find((m) => getIdString(m) === String(userId));

  project.members = project.members.filter((m) => getIdString(m) !== String(userId));
  await project.save();
  await project.populate('owner', 'name email role jobTitle');
  await project.populate('members', 'name email role jobTitle');

  await recordActivity({
    actor: req.user._id,
    action: 'MEMBER_REMOVED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    metadata: {
      projectName: project.name,
      memberName: removedUser?.name || 'Team Member',
    },
  });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Team member removed from project.',
    data: project.toJSON(),
  });
});

module.exports = {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
};

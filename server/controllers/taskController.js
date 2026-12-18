const Task = require('../models/Task');
const Comment = require('../models/Comment');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { assertValidObjectId } = require('../utils/objectId');
const { isAdmin } = require('../middleware/roleMiddleware');
const {
  getAccessibleProjectIds,
  findProjectAndVerifyAccess,
  isProjectMember,
  canManageProject,
  getIdString,
} = require('../services/accessService');
const { isTaskOverdue } = require('../services/projectHealthService');
const { recordActivity } = require('../services/activityService');

const populateTask = (query) =>
  query
    .populate('project', 'name status owner')
    .populate('assignedTo', 'name email role jobTitle')
    .populate('createdBy', 'name email role');

const serializeTask = (task, now = new Date()) => {
  const obj = typeof task.toJSON === 'function' ? task.toJSON() : task;
  return {
    ...obj,
    isOverdue: isTaskOverdue(obj, now),
  };
};

const getTasks = asyncHandler(async (req, res) => {
  const {
    project: projectId,
    status,
    priority,
    assignedTo,
    overdue,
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

  if (status && ['To Do', 'In Progress', 'Done'].includes(status)) {
    query.status = status;
  }

  if (priority && ['Low', 'Medium', 'High'].includes(priority)) {
    query.priority = priority;
  }

  if (assignedTo) {
    assertValidObjectId(assignedTo, 'assignedTo user');
    query.assignedTo = assignedTo;
  }

  if (overdue === 'true') {
    query.dueDate = { $lt: new Date(), $ne: null };
    query.status = { $ne: 'Done' };
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ title: regex }, { description: regex }];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    dueDate_asc: { dueDate: 1, createdAt: -1 },
    dueDate_desc: { dueDate: -1, createdAt: -1 },
  };
  const sortOption = sortMap[sort] || sortMap.newest;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
  const skip = (pageNum - 1) * limitNum;

  const [tasks, total] = await Promise.all([
    populateTask(Task.find(query)).sort(sortOption).skip(skip).limit(limitNum),
    Task.countDocuments(query),
  ]);

  const now = new Date();
  const data = tasks.map((t) => serializeTask(t, now));

  return sendResponse(res, {
    statusCode: 200,
    message: 'Tasks retrieved successfully.',
    data,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

const createTask = asyncHandler(async (req, res) => {
  const { title, description, project: projectId, assignedTo, priority, status, dueDate } = req.body;

  const project = await findProjectAndVerifyAccess(projectId, req.user);

  let assigneeUser = null;
  if (assignedTo) {
    if (!isAdmin(req.user)) {
      throw new AppError('Forbidden. Only an Admin can assign tasks to team members.', 403);
    }
    assertValidObjectId(assignedTo, 'assignedTo user');
    assigneeUser = await User.findById(assignedTo);
    if (!assigneeUser) {
      throw new AppError('Assigned developer not found.', 404);
    }
    if (!isProjectMember(project, assigneeUser)) {
      throw new AppError('Assigned developer must be a member of the project.', 400);
    }
  }

  const task = await Task.create({
    title: title.trim(),
    description: description ? description.trim() : '',
    project: project._id,
    assignedTo: assigneeUser ? assigneeUser._id : null,
    createdBy: req.user._id,
    priority: priority || 'Medium',
    status: status || 'To Do',
    dueDate: dueDate ? new Date(dueDate) : null,
  });

  const populated = await populateTask(Task.findById(task._id));

  await recordActivity({
    actor: req.user._id,
    action: 'TASK_CREATED',
    entityType: 'Task',
    entityId: task._id,
    project: project._id,
    metadata: {
      taskTitle: task.title,
      projectName: project.name,
      priority: task.priority,
      status: task.status,
    },
  });

  if (assigneeUser) {
    await recordActivity({
      actor: req.user._id,
      action: 'TASK_ASSIGNED',
      entityType: 'Task',
      entityId: task._id,
      project: project._id,
      metadata: {
        taskTitle: task.title,
        projectName: project.name,
        assigneeName: assigneeUser.name,
      },
    });
  }

  return sendResponse(res, {
    statusCode: 201,
    message: 'Task created successfully.',
    data: serializeTask(populated),
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'task');

  const task = await populateTask(Task.findById(req.params.id));
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  await findProjectAndVerifyAccess(task.project._id, req.user);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task retrieved successfully.',
    data: serializeTask(task),
  });
});

const updateTask = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'task');

  const task = await Task.findById(req.params.id);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(task.project, req.user);

  const { title, description, assignedTo, priority, status, dueDate } = req.body;
  const previousStatus = task.status;
  const previousAssigneeId = getIdString(task.assignedTo);

  let nextAssigneeUser = null;
  if (assignedTo !== undefined) {
    const normalizedNextId = assignedTo ? String(assignedTo) : null;
    const isChangingAssignee = normalizedNextId !== previousAssigneeId;

    if (isChangingAssignee && !isAdmin(req.user)) {
      throw new AppError('Forbidden. Only an Admin can assign or reassign tasks.', 403);
    }

    if (isChangingAssignee) {
      if (normalizedNextId === null) {
        task.assignedTo = null;
      } else {
        assertValidObjectId(assignedTo, 'assignedTo user');
        nextAssigneeUser = await User.findById(assignedTo);
        if (!nextAssigneeUser) {
          throw new AppError('Assigned developer not found.', 404);
        }
        if (!isProjectMember(project, nextAssigneeUser)) {
          throw new AppError('Assigned developer must be a member of the project.', 400);
        }
        task.assignedTo = nextAssigneeUser._id;
      }
    }
  }

  if (title !== undefined) task.title = title.trim();
  if (description !== undefined) task.description = description.trim();
  if (priority !== undefined) task.priority = priority;
  if (status !== undefined) task.status = status;
  if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : null;

  await task.save();
  const populated = await populateTask(Task.findById(task._id));

  if (status && status !== previousStatus) {
    await recordActivity({
      actor: req.user._id,
      action: 'TASK_STATUS_CHANGED',
      entityType: 'Task',
      entityId: task._id,
      project: project._id,
      metadata: {
        taskTitle: task.title,
        projectName: project.name,
        fromStatus: previousStatus,
        toStatus: task.status,
      },
    });
  } else if (nextAssigneeUser && String(nextAssigneeUser._id) !== previousAssigneeId) {
    await recordActivity({
      actor: req.user._id,
      action: 'TASK_ASSIGNED',
      entityType: 'Task',
      entityId: task._id,
      project: project._id,
      metadata: {
        taskTitle: task.title,
        projectName: project.name,
        assigneeName: nextAssigneeUser.name,
      },
    });
  } else {
    await recordActivity({
      actor: req.user._id,
      action: 'TASK_UPDATED',
      entityType: 'Task',
      entityId: task._id,
      project: project._id,
      metadata: {
        taskTitle: task.title,
        projectName: project.name,
      },
    });
  }

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task updated successfully.',
    data: serializeTask(populated),
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'task');

  const task = await Task.findById(req.params.id);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(task.project, req.user);

  const previousStatus = task.status;
  const { status } = req.body;

  task.status = status;
  await task.save();

  const populated = await populateTask(Task.findById(task._id));

  if (status !== previousStatus) {
    await recordActivity({
      actor: req.user._id,
      action: 'TASK_STATUS_CHANGED',
      entityType: 'Task',
      entityId: task._id,
      project: project._id,
      metadata: {
        taskTitle: task.title,
        projectName: project.name,
        fromStatus: previousStatus,
        toStatus: status,
      },
    });
  }

  return sendResponse(res, {
    statusCode: 200,
    message: `Task moved to ${status}.`,
    data: serializeTask(populated),
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'task');

  const task = await Task.findById(req.params.id);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(task.project, req.user);
  const userId = getIdString(req.user);
  const canDelete =
    canManageProject(project, req.user) ||
    getIdString(task.createdBy) === userId ||
    getIdString(task.assignedTo) === userId;

  if (!canDelete) {
    throw new AppError('Forbidden. You do not have permission to delete this task.', 403);
  }

  const taskTitle = task.title;
  const taskId = task._id;

  await Promise.all([
    Task.deleteOne({ _id: taskId }),
    Comment.deleteMany({ entityType: 'Task', entityId: taskId }),
  ]);

  await recordActivity({
    actor: req.user._id,
    action: 'TASK_DELETED',
    entityType: 'Task',
    entityId: taskId,
    project: project._id,
    metadata: {
      taskTitle,
      projectName: project.name,
    },
  });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task deleted successfully.',
    data: { id: taskId },
  });
});

module.exports = {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
};

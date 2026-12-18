const Comment = require('../models/Comment');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { assertValidObjectId } = require('../utils/objectId');
const {
  findProjectAndVerifyAccess,
  canManageProject,
  getIdString,
} = require('../services/accessService');
const { recordActivity } = require('../services/activityService');

const resolveEntity = async (entityType, entityId) => {
  if (!['Task', 'Bug'].includes(entityType)) {
    throw new AppError('Entity type must be Task or Bug.', 400);
  }
  assertValidObjectId(entityId, entityType.toLowerCase());

  const Model = entityType === 'Task' ? Task : Bug;
  const entity = await Model.findById(entityId).select('title project');
  if (!entity) {
    throw new AppError(`${entityType} not found.`, 404);
  }
  return entity;
};

const getComments = asyncHandler(async (req, res) => {
  const { entityType, entityId } = req.params;
  const entity = await resolveEntity(entityType, entityId);
  await findProjectAndVerifyAccess(entity.project, req.user);

  const comments = await Comment.find({ entityType, entityId })
    .populate('author', 'name email role jobTitle')
    .sort({ createdAt: 1 });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Comments retrieved successfully.',
    data: comments,
    meta: { total: comments.length },
  });
});

const createComment = asyncHandler(async (req, res) => {
  const { entityType, entityId, body } = req.body;
  const entity = await resolveEntity(entityType, entityId);
  const project = await findProjectAndVerifyAccess(entity.project, req.user);

  const comment = await Comment.create({
    entityType,
    entityId,
    project: project._id,
    author: req.user._id,
    body: body.trim(),
  });

  await comment.populate('author', 'name email role jobTitle');

  await recordActivity({
    actor: req.user._id,
    action: 'COMMENT_ADDED',
    entityType,
    entityId: entity._id,
    project: project._id,
    metadata: {
      title: entity.title,
      projectName: project.name,
      preview: body.trim().slice(0, 80),
    },
  });

  return sendResponse(res, {
    statusCode: 201,
    message: 'Comment posted successfully.',
    data: comment,
  });
});

const deleteComment = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'comment');

  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    throw new AppError('Comment not found.', 404);
  }

  const project = await findProjectAndVerifyAccess(comment.project, req.user);
  const isAuthor = getIdString(comment.author) === getIdString(req.user);

  if (!isAuthor && !canManageProject(project, req.user)) {
    throw new AppError('Forbidden. You can only delete your own comments.', 403);
  }

  await Comment.deleteOne({ _id: comment._id });

  return sendResponse(res, {
    statusCode: 200,
    message: 'Comment deleted successfully.',
    data: { id: comment._id },
  });
});

module.exports = { getComments, createComment, deleteComment };

const Project = require('../models/Project');
const AppError = require('../utils/AppError');
const { assertValidObjectId } = require('../utils/objectId');
const { isAdmin } = require('../middleware/roleMiddleware');

const getIdString = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return String(entity._id);
  return String(entity);
};

const isProjectOwner = (project, user) => {
  if (!project || !user) return false;
  return getIdString(project.owner) === getIdString(user);
};

const isProjectMember = (project, user) => {
  if (!project || !user) return false;
  if (isAdmin(user) || isProjectOwner(project, user)) return true;
  const userId = getIdString(user);
  return (project.members || []).some((m) => getIdString(m) === userId);
};

const canManageProject = (project, user) => isAdmin(user) || isProjectOwner(project, user);

const getAccessibleProjectsFilter = (user) => {
  if (isAdmin(user)) {
    return {};
  }
  return {
    $or: [{ owner: user._id }, { members: user._id }],
  };
};

const getAccessibleProjectIds = async (user) => {
  const filter = getAccessibleProjectsFilter(user);
  const projects = await Project.find(filter).select('_id').lean();
  return projects.map((p) => p._id);
};

const findProjectAndVerifyAccess = async (projectId, user, { requireManage = false } = {}) => {
  assertValidObjectId(projectId, 'project');

  const project = await Project.findById(projectId)
    .populate('owner', 'name email role jobTitle')
    .populate('members', 'name email role jobTitle');

  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (requireManage) {
    if (!canManageProject(project, user)) {
      throw new AppError('Forbidden. Only the project owner or an Admin can perform this action.', 403);
    }
  } else if (!isProjectMember(project, user)) {
    throw new AppError('Forbidden. You do not have permission to access this project.', 403);
  }

  return project;
};

module.exports = {
  getIdString,
  isProjectOwner,
  isProjectMember,
  canManageProject,
  getAccessibleProjectsFilter,
  getAccessibleProjectIds,
  findProjectAndVerifyAccess,
};

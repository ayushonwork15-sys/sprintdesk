const express = require('express');
const {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
} = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');
const {
  createProjectValidator,
  updateProjectValidator,
  addMemberValidator,
} = require('../validators/projectValidator');

const router = express.Router();

router.use(protect);

router.route('/').get(getProjects).post(createProjectValidator, validateRequest, createProject);

router
  .route('/:id')
  .get(getProjectById)
  .put(updateProjectValidator, validateRequest, updateProject)
  .delete(deleteProject);

router.post('/:id/members', addMemberValidator, validateRequest, addProjectMember);
router.delete('/:id/members/:userId', removeProjectMember);

module.exports = router;

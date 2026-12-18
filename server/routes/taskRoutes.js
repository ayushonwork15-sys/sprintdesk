const express = require('express');
const {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');
const {
  createTaskValidator,
  updateTaskValidator,
  updateTaskStatusValidator,
} = require('../validators/taskValidator');

const router = express.Router();

router.use(protect);

router.route('/').get(getTasks).post(createTaskValidator, validateRequest, createTask);

router
  .route('/:id')
  .get(getTaskById)
  .put(updateTaskValidator, validateRequest, updateTask)
  .delete(deleteTask);

router.patch('/:id/status', updateTaskStatusValidator, validateRequest, updateTaskStatus);

module.exports = router;

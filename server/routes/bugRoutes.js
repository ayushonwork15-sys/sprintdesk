const express = require('express');
const {
  getBugs,
  createBug,
  getBugById,
  updateBug,
  updateBugStatus,
  deleteBug,
} = require('../controllers/bugController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');
const {
  createBugValidator,
  updateBugValidator,
  updateBugStatusValidator,
} = require('../validators/bugValidator');

const router = express.Router();

router.use(protect);

router.route('/').get(getBugs).post(createBugValidator, validateRequest, createBug);

router
  .route('/:id')
  .get(getBugById)
  .put(updateBugValidator, validateRequest, updateBug)
  .delete(deleteBug);

router.patch('/:id/status', updateBugStatusValidator, validateRequest, updateBugStatus);

module.exports = router;

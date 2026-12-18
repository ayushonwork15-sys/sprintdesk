const express = require('express');
const { getComments, createComment, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');
const { createCommentValidator } = require('../validators/commentValidator');

const router = express.Router();

router.use(protect);

router.get('/:entityType/:entityId', getComments);
router.post('/', createCommentValidator, validateRequest, createComment);
router.delete('/:id', deleteComment);

module.exports = router;

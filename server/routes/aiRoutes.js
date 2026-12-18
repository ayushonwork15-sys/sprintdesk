const express = require('express');
const { getAiStatus, chatWithCopilot } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimitMiddleware');
const validateRequest = require('../middleware/validateRequest');
const { chatValidator } = require('../validators/aiValidator');

const router = express.Router();

router.use(protect);

router.get('/status', getAiStatus);
router.post('/chat', aiRateLimiter, chatValidator, validateRequest, chatWithCopilot);

module.exports = router;

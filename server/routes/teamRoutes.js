const express = require('express');
const { getTeam, updateUserRole } = require('../controllers/teamController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getTeam);
router.patch('/:userId/role', authorizeRoles('Admin'), updateUserRole);

module.exports = router;

const { body } = require('express-validator');

const BUG_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const BUG_STATUSES = ['Open', 'In Progress', 'Resolved'];

const createBugValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Bug title is required')
    .isLength({ min: 2, max: 160 })
    .withMessage('Bug title must be between 2 and 160 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Description cannot exceed 3000 characters'),
  body('project')
    .notEmpty()
    .withMessage('Project is required')
    .isMongoId()
    .withMessage('Valid project ID is required'),
  body('assignedTo')
    .optional({ nullable: true, checkFalsy: true })
    .isMongoId()
    .withMessage('Assigned developer must be a valid user ID'),
  body('severity')
    .optional()
    .isIn(BUG_SEVERITIES)
    .withMessage(`Severity must be one of: ${BUG_SEVERITIES.join(', ')}`),
  body('status')
    .optional()
    .isIn(BUG_STATUSES)
    .withMessage(`Status must be one of: ${BUG_STATUSES.join(', ')}`),
];

const updateBugValidator = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Bug title cannot be empty')
    .isLength({ min: 2, max: 160 })
    .withMessage('Bug title must be between 2 and 160 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Description cannot exceed 3000 characters'),
  body('assignedTo')
    .optional({ nullable: true, checkFalsy: true })
    .isMongoId()
    .withMessage('Assigned developer must be a valid user ID'),
  body('severity')
    .optional()
    .isIn(BUG_SEVERITIES)
    .withMessage(`Severity must be one of: ${BUG_SEVERITIES.join(', ')}`),
  body('status')
    .optional()
    .isIn(BUG_STATUSES)
    .withMessage(`Status must be one of: ${BUG_STATUSES.join(', ')}`),
];

const updateBugStatusValidator = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(BUG_STATUSES)
    .withMessage(`Status must be one of: ${BUG_STATUSES.join(', ')}`),
];

module.exports = {
  createBugValidator,
  updateBugValidator,
  updateBugStatusValidator,
};

const { body } = require('express-validator');

const PROJECT_STATUSES = ['Active', 'Completed', 'On Hold'];

const createProjectValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Project name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Project name must be between 2 and 120 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO-8601 date'),
  body('deadline')
    .notEmpty()
    .withMessage('Project deadline is required')
    .isISO8601()
    .withMessage('Deadline must be a valid ISO-8601 date')
    .custom((deadline, { req }) => {
      if (req.body.startDate) {
        const start = new Date(req.body.startDate);
        const end = new Date(deadline);
        if (end < start) {
          throw new Error('Deadline cannot be earlier than the start date');
        }
      }
      return true;
    }),
  body('status')
    .optional()
    .isIn(PROJECT_STATUSES)
    .withMessage(`Status must be one of: ${PROJECT_STATUSES.join(', ')}`),
  body('members')
    .optional()
    .isArray()
    .withMessage('Members must be an array of user IDs'),
];

const updateProjectValidator = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Project name cannot be empty')
    .isLength({ min: 2, max: 120 })
    .withMessage('Project name must be between 2 and 120 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO-8601 date'),
  body('deadline')
    .optional()
    .isISO8601()
    .withMessage('Deadline must be a valid ISO-8601 date'),
  body('status')
    .optional()
    .isIn(PROJECT_STATUSES)
    .withMessage(`Status must be one of: ${PROJECT_STATUSES.join(', ')}`),
];

const addMemberValidator = [
  body('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid userId is required'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  body().custom((value) => {
    if (!value.userId && !value.email) {
      throw new Error('Either userId or email must be provided');
    }
    return true;
  }),
];

module.exports = {
  createProjectValidator,
  updateProjectValidator,
  addMemberValidator,
};

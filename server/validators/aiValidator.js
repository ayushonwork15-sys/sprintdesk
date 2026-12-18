const { body } = require('express-validator');

const chatValidator = [
  body('message')
    .trim()
    .notEmpty()
    .withMessage('Please enter a message for SprintDesk AI.')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message must be between 1 and 2000 characters.'),
  body('history')
    .optional()
    .isArray({ max: 20 })
    .withMessage('History must be an array of at most 20 messages.'),
];

module.exports = { chatValidator };

const { body } = require('express-validator');

const createCommentValidator = [
  body('entityType')
    .notEmpty()
    .withMessage('Entity type is required')
    .isIn(['Task', 'Bug'])
    .withMessage('Entity type must be Task or Bug'),
  body('entityId')
    .notEmpty()
    .withMessage('Entity ID is required')
    .isMongoId()
    .withMessage('Valid entity ID is required'),
  body('body')
    .trim()
    .notEmpty()
    .withMessage('Comment text cannot be empty')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment must be between 1 and 2000 characters'),
];

module.exports = { createCommentValidator };

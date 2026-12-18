const { body } = require('express-validator');

// Strict RFC-aligned email pattern (rejects consecutive dots, double @, 1-char or numeric TLDs)
const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9_%+-]+(?:\.[a-zA-Z0-9_%+-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}$/;

const validateEmailField = () =>
  body('email')
    .isString()
    .withMessage('Email address must be a valid string')
    .trim()
    .notEmpty()
    .withMessage('Email address is required')
    .isLength({ max: 254 })
    .withMessage('Email address is too long')
    .isEmail({ allow_utf8_local_part: false, require_tld: true })
    .withMessage('Please provide a valid email address')
    .matches(STRICT_EMAIL_REGEX)
    .withMessage('Please provide a valid email address')
    // Lowercase only — do NOT use normalizeEmail(), which strips Gmail dots/+subaddresses
    // and would allow altered emails like a.y.u.s.h@gmail.com or user+fake@gmail.com to log in.
    .customSanitizer((value) => value.toLowerCase());

const registerValidator = [
  body('name')
    .isString()
    .withMessage('Full name must be a valid string')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters'),
  validateEmailField(),
  body('password')
    .isString()
    .withMessage('Password must be a valid string')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one letter and one number'),
  body('confirmPassword')
    .optional()
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Passwords do not match');
      }
      return true;
    }),
  body('jobTitle')
    .optional()
    .isString()
    .withMessage('Job title must be a valid string')
    .trim()
    .isLength({ max: 80 })
    .withMessage('Job title cannot exceed 80 characters'),
];

const loginValidator = [
  validateEmailField(),
  body('password')
    .isString()
    .withMessage('Password is required')
    .notEmpty()
    .withMessage('Password is required'),
  body('loginAs')
    .optional()
    .isIn(['Admin', 'Member'])
    .withMessage('Login role must be either Admin or Member'),
];

const updateProfileValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters'),
  body('jobTitle')
    .optional()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Job title cannot exceed 80 characters'),
];

const changePasswordValidator = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .notEmpty()
    .withMessage('New password is required')
    .isLength({ min: 8, max: 128 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('New password must contain at least one letter and one number'),
];

module.exports = {
  registerValidator,
  loginValidator,
  updateProfileValidator,
  changePasswordValidator,
};

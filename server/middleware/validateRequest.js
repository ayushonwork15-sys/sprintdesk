const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

const validateRequest = (req, _res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const formattedErrors = result.array({ onlyFirstError: true }).map((err) => ({
      field: err.path || err.param || 'general',
      message: err.msg,
    }));

    return next(new AppError(formattedErrors[0]?.message || 'Validation failed', 400, formattedErrors));
  }

  return next();
};

module.exports = validateRequest;

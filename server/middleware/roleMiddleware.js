const AppError = require('../utils/AppError');

const isAdmin = (user) => Boolean(user && user.role === 'Admin');

const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(
        `Access denied. This action requires one of the following roles: ${allowedRoles.join(', ')}.`,
        403
      )
    );
  }

  return next();
};

module.exports = { authorizeRoles, isAdmin };

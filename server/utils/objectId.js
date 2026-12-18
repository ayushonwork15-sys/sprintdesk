const mongoose = require('mongoose');
const AppError = require('./AppError');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const assertValidObjectId = (id, label = 'Resource') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} ID format`, 400);
  }
};

module.exports = { isValidObjectId, assertValidObjectId };

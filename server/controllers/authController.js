const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { signToken } = require('../middleware/authMiddleware');
const { recordActivity } = require('../services/activityService');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, jobTitle } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  // First registered user becomes workspace Admin; subsequent users default to Member.
  // Never trust a client-supplied role during public self-registration.
  const userCount = await User.countDocuments();
  const role = userCount === 0 ? 'Admin' : 'Member';

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role,
    jobTitle: jobTitle ? jobTitle.trim() : 'Software Engineer',
  });

  const token = signToken(user._id);

  await recordActivity({
    actor: user._id,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    metadata: {
      name: user.name,
      role: user.role,
    },
  });

  return sendResponse(res, {
    statusCode: 201,
    message: 'Account registered successfully.',
    data: {
      user: user.toJSON(),
      token,
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password, loginAs } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (loginAs && user.role !== loginAs) {
    const targetPortal = user.role === 'Admin' ? 'Admin Login' : 'Member Login';
    throw new AppError(
      `This account is registered as a ${user.role}. Please switch to ${targetPortal}.`,
      403
    );
  }

  const token = signToken(user._id);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Signed in successfully.',
    data: {
      user: user.toJSON(),
      token,
    },
  });
});

const getMe = asyncHandler(async (req, res) => {
  return sendResponse(res, {
    statusCode: 200,
    message: 'Profile retrieved successfully.',
    data: {
      user: req.user.toJSON(),
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, jobTitle } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (name !== undefined) user.name = name.trim();
  if (jobTitle !== undefined) user.jobTitle = jobTitle.trim();

  await user.save();

  return sendResponse(res, {
    statusCode: 200,
    message: 'Profile updated successfully.',
    data: {
      user: user.toJSON(),
    },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 400);
  }

  user.password = newPassword;
  await user.save();

  return sendResponse(res, {
    statusCode: 200,
    message: 'Password updated successfully.',
    data: null,
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};

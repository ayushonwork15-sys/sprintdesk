const ActivityLog = require('../models/ActivityLog');

const recordActivity = async ({
  actor,
  action,
  entityType,
  entityId,
  project = null,
  metadata = {},
}) => {
  try {
    if (!actor || !action || !entityType || !entityId) {
      return null;
    }

    return await ActivityLog.create({
      actor,
      action,
      entityType,
      entityId,
      project,
      metadata,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[ActivityService] Failed to record activity:', err.message);
    }
    return null;
  }
};

module.exports = { recordActivity };

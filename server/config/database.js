const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

let embeddedMongoServer = null;

// Redact any embedded URI credentials before logging error messages
const sanitizeMessage = (msg = '') =>
  String(msg).replace(/(mongodb(?:\+srv)?:\/\/)([^@\s/]+)@/gi, '$1<redacted>@');

const connectDB = async (uri) => {
  let mongoUri = uri || process.env.MONGO_URI || process.env.MONGODB_URI;

  // Optional local-dev convenience: launch a real local mongod via mongodb-memory-server
  // with persistent WiredTiger disk storage when USE_EMBEDDED_MONGO=true in development.
  if (
    !uri &&
    process.env.NODE_ENV !== 'production' &&
    process.env.NODE_ENV !== 'test' &&
    process.env.USE_EMBEDDED_MONGO === 'true'
  ) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = path.join(__dirname, '..', '.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });

    embeddedMongoServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'sprintdesk',
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
    mongoUri = `${embeddedMongoServer.getUri()}sprintdesk`;
    console.log('Started local embedded MongoDB (persistent data in server/.mongo-data)');
  }

  if (!mongoUri) {
    const missingErr = new Error(
      'MongoDB connection failed: MONGO_URI environment variable is not defined in server/.env'
    );
    if (process.env.NODE_ENV !== 'test') {
      console.error(missingErr.message);
    }
    throw missingErr;
  }

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `MongoDB connected successfully (host: ${conn.connection.host}, database: ${conn.connection.name})`
      );
    }

    return conn;
  } catch (err) {
    const safeReason = sanitizeMessage(err.message);
    if (process.env.NODE_ENV !== 'test') {
      console.error(`MongoDB connection failed: ${safeReason}`);
    }
    throw new Error(`MongoDB connection failed: ${safeReason}`);
  }
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (embeddedMongoServer) {
    await embeddedMongoServer.stop();
    embeddedMongoServer = null;
  }
};

module.exports = { connectDB, disconnectDB };

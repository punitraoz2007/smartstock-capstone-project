import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;
let isConnected = false;

export async function connectDatabase(): Promise<void> {
  if (isConnected && mongoose.connection.readyState === 1) {
    return;
  }

  mongoose.set('strictQuery', true);
  const configuredUri = process.env.MONGODB_URI?.trim();

  if (configuredUri) {
    try {
      await mongoose.connect(configuredUri, {
        serverSelectionTimeoutMS: 2500,
        connectTimeoutMS: 2500,
      });
      isConnected = true;
      return;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Connection failed';
      console.warn(
        `External MongoDB connection unavailable (${reason}). Falling back to local MongoDB instance.`
      );
      await mongoose.disconnect().catch(() => {});
    }
  }

  memoryServer = await MongoMemoryServer.create({
    instance: {
      dbName: 'smartstock',
    },
  });
  const localUri = memoryServer.getUri();
  await mongoose.connect(localUri);
  isConnected = true;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  isConnected = false;
}

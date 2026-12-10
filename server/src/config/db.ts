import mongoose from "mongoose";

export async function connectDatabase(uri: string, dbName: string): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 10000
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function pingDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  const result = await mongoose.connection.db.admin().ping();
  return result.ok === 1;
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

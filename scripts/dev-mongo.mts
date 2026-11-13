// Starts a throwaway in-memory MongoDB and prints its URI (for local smoke tests without Docker).
import { MongoMemoryServer } from "mongodb-memory-server";
const m = await MongoMemoryServer.create({ instance: { port: 27018 } });
console.log("MONGODB_URI=" + m.getUri());
setInterval(() => {}, 1 << 30);

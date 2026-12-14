import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "roadsride";

// One shared client per server instance. On Vercel each warm function reuses it,
// so hundreds of visitors share a small pool instead of opening new connections.
const g = globalThis;

function getClientPromise() {
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._rrMongo) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 8_000,
      appName: "roadsride-store",
    });
    g._rrMongo = client.connect().catch((err) => {
      g._rrMongo = null;
      throw err;
    });
  }
  return g._rrMongo;
}

export async function getDb() {
  const client = await getClientPromise();
  const db = client.db(dbName);
  if (!g._rrIndexes) {
    g._rrIndexes = ensureIndexes(db).catch((e) => {
      g._rrIndexes = null;
      console.error("index error", e);
    });
  }
  return db;
}

async function ensureIndexes(db) {
  await Promise.all([
    db.collection("products").createIndex({ slug: 1 }, { unique: true }),
    db.collection("products").createIndex({ active: 1, sort: 1 }),
    db.collection("orders").createIndex({ orderId: 1 }, { unique: true }),
    db.collection("orders").createIndex({ createdAt: -1 }),
    db.collection("orders").createIndex({ status: 1, createdAt: -1 }),
    db.collection("orders").createIndex({ "customer.phone": 1 }),
    db.collection("coupons").createIndex({ code: 1 }, { unique: true }),
    db.collection("messages").createIndex({ createdAt: -1 }),
    db.collection("subscribers").createIndex({ email: 1 }, { unique: true }),
    db.collection("leads").createIndex({ phone: 1 }, { unique: true }),
    // Customer accounts: one per phone and one per email (sparse: a field may be missing).
    db.collection("customers").createIndex({ phone: 1 }, { unique: true, sparse: true }),
    db.collection("customers").createIndex({ email: 1 }, { unique: true, sparse: true }),
    db.collection("otps").createIndex({ target: 1, createdAt: -1 }),
    db.collection("otps").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 3600 }),
    db.collection("reviews").createIndex({ customerId: 1, product: 1 }),
    db.collection("reviews").createIndex({ product: 1, status: 1, createdAt: -1 }),
    db.collection("reviews").createIndex({ status: 1, createdAt: -1 }),
  ]);
}

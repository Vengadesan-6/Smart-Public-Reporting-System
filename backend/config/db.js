import mongoose from "mongoose";

export default async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is missing. Add your existing MongoDB Atlas URI to backend/.env.");
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log("Connected to MongoDB.");
  } catch (error) {
    console.error("MongoDB connection failed:", error?.name || "UnknownError");
    throw new Error("Could not connect to MongoDB. Check MONGODB_URI and Atlas network access.");
  }
}

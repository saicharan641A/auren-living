import mongoose from "mongoose";
let listenersAttached = false;
export const connectDB = async () => {
    const mongoURI = process.env.MONGODB_URI;
    if (!mongoURI) {
        throw new Error("MONGODB_URI is missing");
    }
    if (!listenersAttached) {
        listenersAttached = true;
        mongoose.connection.on("error", (err) => {
            const message = err instanceof Error ? err.message : "Unknown database error";
            console.error("MongoDB connection error:", message);
        });
        mongoose.connection.on("disconnected", () => {
            console.warn("MongoDB connection disconnected");
        });
        mongoose.connection.on("reconnected", () => {
            console.info("MongoDB connection reconnected");
        });
    }
    if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
        return;
    }
    await mongoose.connect(mongoURI, {
        serverSelectionTimeoutMS: 10000,
    });
    console.log("MongoDB connected successfully");
};

import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);
import "dotenv/config";
import { app } from "./app.js";
import { connectDB } from "./config/db.js";
import { startOrderExpiryJob, stopOrderExpiryJob, } from "./modules/orders/order.service.js";
const PORT = Number(process.env.PORT) || 8000;
const startServer = async () => {
    try {
        await connectDB();
        startOrderExpiryJob();
        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
        const shutdown = (signal) => {
            console.log(`Received ${signal}; shutting down gracefully...`);
            stopOrderExpiryJob();
            server.close(() => {
                process.exit(0);
            });
        };
        process.once("SIGINT", () => shutdown("SIGINT"));
        process.once("SIGTERM", () => shutdown("SIGTERM"));
    }
    catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
};
startServer();

import app from "./app.js";
import env from "./config/env.js";
import { connectDB } from "./config/db.js";
import logger from "./utils/logger.js";
import { seedRoles } from "./modules/role/role.seeder.js";

const PORT = process.env.PORT || env.PORT || 5000;

let server;

/**
 * Start the server
 */
const startServer = async () => {
  try {
    // Connect to database
    await connectDB();

    app.set("trust proxy", 1);
    // Seed default roles (safe, idempotent)
    try {
      await seedRoles();
      logger.info("Default roles seeded/validated");
    } catch (err) {
      logger.error("Role seeding failed:", err);
      // Don't exit; app can still run but admin functions may be limited
    }

    // Start Express server
    server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT} in ${env.NODE_ENV} mode`);
      logger.info(`API Documentation available at /api/docs`);
    });

    // Handle graceful shutdown
    process.on("SIGTERM", () => {
      logger.info("SIGTERM received. Starting graceful shutdown...");
      shutdownServer();
    });

    process.on("SIGINT", () => {
      logger.info("SIGINT received. Starting graceful shutdown...");
      shutdownServer();
    });
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

/**
 * Graceful shutdown
 */
const shutdownServer = () => {
  if (server) {
    server.close(() => {
      logger.info("Server closed");
      process.exit(0);
    });

    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error("Forced shutdown due to timeout");
      process.exit(1);
    }, 10000);
  }
};

// Start server
startServer();

export { startServer, shutdownServer };

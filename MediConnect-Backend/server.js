// import dotenv from "dotenv";
// import { dirname, resolve } from "node:path";
// import { fileURLToPath } from "node:url";
// import app from "./app.js";
// import connectDB from "./config/db.js";

// dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), ".env") });

// const PORT = process.env.PORT || 4000;

// const startServer = async () => {
//   try {
//     // Connect Database
//     await connectDB();

//     // Start Server
//     app.listen(PORT, () => {
//       console.log(`Server running on port ${PORT}`);
//       console.log(`http://localhost:${PORT}`);
//     });
//   } catch (error) {
//     console.error("Server Startup Failed:", error.message);
//     process.exit(1);
//   }
// };

// startServer();

import dotenv from "dotenv";

dotenv.config();

import app from "./app.js";
import connectDB from "./config/db.js";
import { startReminderScheduler } from "./services/reminderService.js";
const PORT = process.env.PORT || 4000;

const startServer = async () => {
  try {
    // Connect MongoDB first
    await connectDB();
    startReminderScheduler();

    // Start Express server
    const server = app.listen(PORT, () => {
      console.log("--------------------------------");
      console.log("MediConnect Backend Started");
      console.log(`Server: http://localhost:${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV}`);
      console.log("--------------------------------");
    });

    // Graceful shutdown
    const shutdown = async () => {
      console.log("Shutting down server...");

      server.close(async () => {
        await import("mongoose").then(async ({ default: mongoose }) => {
          await mongoose.connection.close();
        });

        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Backend Startup Failed:", error.message);
    process.exit(1);
  }
};

startServer();

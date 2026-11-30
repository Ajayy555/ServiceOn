const { Queue, Worker } = require("bullmq");
const { sendBookingEmail } = require("../services/emailService");

/**
 * BullMQ Setup
 * Reuses the Redis connection options for async job processing.
 */
const connection = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
};

// Create the notification queue
const notificationQueue = new Queue("notifications", { connection });

// Worker: Consumes notification jobs from the Redis queue in the background
const notificationWorker = new Worker(
  "notifications",
  async (job) => {
    console.log(`⚙️ [BullMQ Worker] Processing job #${job.id}: ${job.name}`);
    const { type, recipientEmail, subject, payload } = job.data;

    if (type === "EMAIL") {
      await sendBookingEmail(recipientEmail, subject, payload.html);
      console.log(`✅ [BullMQ Worker] Email sent for job #${job.id}`);
    } else if (type === "FCM_PUSH") {
      console.log(`📱 [BullMQ Worker] FCM Push mock delivered for job #${job.id}`);
    }
  },
  { connection }
);

notificationWorker.on("failed", (job, err) => {
  console.error(`❌ [BullMQ Worker] Job #${job.id} failed: ${err.message}`);
});

/**
 * enqueueNotification — Helper to add notification jobs to the queue
 */
const enqueueNotification = async (jobName, data) => {
  await notificationQueue.add(jobName, data, {
    attempts: 3, // Retry up to 3 times on failure
    backoff: {
      type: "exponential",
      delay: 2000, // Wait 2s, 4s, 8s between retries
    },
  });
};

module.exports = { enqueueNotification, notificationQueue };

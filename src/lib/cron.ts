import cron from "node-cron";
import { prisma } from "./prisma";
import { sendNotification } from "./notifications";

let cronJob: ReturnType<typeof cron.schedule> | null = null;

export function startReminderWorker() {
  console.log("[CRON] Starting reminder worker...");

  // Run every 30 seconds to check for due reminders
  cronJob = cron.schedule("*/30 * * * * *", async () => {
    try {
      const now = new Date();
      
      // Find all pending reminders that are due
      const dueReminders = await prisma.reminder.findMany({
        where: {
          status: "PENDING",
          scheduledAt: {
            lte: now,
          },
        },
        include: {
          user: true,
        },
      });

      if (dueReminders.length > 0) {
        console.log(`[CRON] Processing ${dueReminders.length} due reminder(s)`);
      }

      for (const reminder of dueReminders) {
        let allSuccess = true;

        // Parse channels from JSON string (SQLite stores as string)
        const channels: string[] = JSON.parse(reminder.channels);

        for (const channel of channels) {
          // For mock purposes, use email as recipient for all channels
          // In production, you'd store user's Telegram chat ID and WhatsApp number
          const recipient = reminder.user.email;
          
          const success = await sendNotification(
            channel,
            recipient,
            reminder.title,
            reminder.message
          );

          if (!success) {
            allSuccess = false;
            console.error(`[CRON] Failed to send ${channel} for reminder ${reminder.id}`);
          }
        }

        // Update reminder status
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: {
            status: allSuccess ? "SENT" : "FAILED",
          },
        });

        // Increment user's reminders sent count
        if (allSuccess) {
          await prisma.user.update({
            where: { id: reminder.userId },
            data: {
              remindersSent: {
                increment: 1,
              },
            },
          });
        }
      }
    } catch (error) {
      console.error("[CRON] Error processing reminders:", error);
    }
  });

  console.log("[CRON] Reminder worker started successfully");
}

export function stopReminderWorker() {
  if (cronJob) {
    cronJob.stop();
    console.log("[CRON] Reminder worker stopped");
  }
}

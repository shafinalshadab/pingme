import { NextResponse } from "next/server";
import { startReminderWorker, stopReminderWorker } from "@/lib/cron";

let workerStarted = false;

// GET /api/cron - Start the cron worker (called on app init)
export async function GET() {
  try {
    if (!workerStarted) {
      startReminderWorker();
      workerStarted = true;
      return NextResponse.json({ message: "Reminder worker started" });
    }
    return NextResponse.json({ message: "Reminder worker already running" });
  } catch (error) {
    console.error("[CRON ERROR]", error);
    return NextResponse.json(
      { error: "Failed to start worker" },
      { status: 500 }
    );
  }
}

// POST /api/cron - Manually trigger reminder check
export async function POST() {
  try {
    const { prisma } = await import("@/lib/prisma");
    const { sendNotification } = await import("@/lib/notifications");

    const now = new Date();
    const dueReminders = await prisma.reminder.findMany({
      where: {
        status: "PENDING",
        scheduledAt: { lte: now },
      },
      include: { user: true },
    });

    for (const reminder of dueReminders) {
      let allSuccess = true;
      for (const channel of reminder.channels) {
        const success = await sendNotification(
          channel,
          reminder.user.email,
          reminder.title,
          reminder.message
        );
        if (!success) allSuccess = false;
      }

      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { status: allSuccess ? "SENT" : "FAILED" },
      });

      if (allSuccess) {
        await prisma.user.update({
          where: { id: reminder.userId },
          data: { remindersSent: { increment: 1 } },
        });
      }
    }

    return NextResponse.json({
      message: `Processed ${dueReminders.length} reminders`,
      processed: dueReminders.length,
    });
  } catch (error) {
    console.error("[CRON MANUAL ERROR]", error);
    return NextResponse.json(
      { error: "Failed to process reminders" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMonthlyLimit } from "@/lib/subscription";

// GET /api/reminders/stats - Get reminder statistics for the current user
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const subscriptionTier = (session.user as any).subscriptionTier;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalReminders,
      sentReminders,
      pendingReminders,
      failedReminders,
      remindersThisMonth,
    ] = await Promise.all([
      prisma.reminder.count({ where: { userId } }),
      prisma.reminder.count({ where: { userId, status: "SENT" } }),
      prisma.reminder.count({ where: { userId, status: "PENDING" } }),
      prisma.reminder.count({ where: { userId, status: "FAILED" } }),
      prisma.reminder.count({
        where: {
          userId,
          createdAt: { gte: startOfMonth },
        },
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalReminders,
        sentReminders,
        pendingReminders,
        failedReminders,
        remindersThisMonth,
        monthlyLimit: getMonthlyLimit(subscriptionTier),
        subscriptionTier,
      },
    });
  } catch (error) {
    console.error("[REMINDERS STATS ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

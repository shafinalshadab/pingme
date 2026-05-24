import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/admin/stats - Get admin dashboard stats
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [
      totalUsers,
      totalReminders,
      sentReminders,
      pendingReminders,
      failedReminders,
      freeUsers,
      premiumUsers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.reminder.count(),
      prisma.reminder.count({ where: { status: "SENT" } }),
      prisma.reminder.count({ where: { status: "PENDING" } }),
      prisma.reminder.count({ where: { status: "FAILED" } }),
      prisma.user.count({ where: { subscriptionTier: "FREE" } }),
      prisma.user.count({ where: { subscriptionTier: "PREMIUM" } }),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        totalReminders,
        sentReminders,
        pendingReminders,
        failedReminders,
        freeUsers,
        premiumUsers,
      },
    });
  } catch (error) {
    console.error("[ADMIN STATS GET ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

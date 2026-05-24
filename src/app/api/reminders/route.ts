import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canCreateReminder } from "@/lib/subscription";

// GET /api/reminders - Get all reminders for the current user
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const userId = (session.user as any).id;
    const isAdmin = (session.user as any).role === "ADMIN";

    const where: any = {};

    // If not admin, only show own reminders
    if (!isAdmin) {
      where.userId = userId;
    }

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.scheduledAt = {};
      if (startDate) where.scheduledAt.gte = new Date(startDate);
      if (endDate) where.scheduledAt.lte = new Date(endDate);
    }

    const reminders = await prisma.reminder.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        scheduledAt: "desc",
      },
    });

    // Parse channels from JSON string to array
    const parsedReminders = reminders.map((r: { channels: string }) => ({
      ...r,
      channels: JSON.parse(r.channels),
    }));

    return NextResponse.json({ reminders: parsedReminders });
  } catch (error) {
    console.error("[REMINDERS GET ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/reminders - Create a new reminder
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const { title, message, scheduledAt, channels } = await request.json();

    if (!title || !message || !scheduledAt || !channels || channels.length === 0) {
      return NextResponse.json(
        { error: "Title, message, scheduled time, and at least one channel are required" },
        { status: 400 }
      );
    }

    // Check subscription limits
    const { allowed, reason } = await canCreateReminder(userId, channels);
    if (!allowed) {
      return NextResponse.json({ error: reason }, { status: 403 });
    }

    const reminder = await prisma.reminder.create({
      data: {
        title,
        message,
        scheduledAt: new Date(scheduledAt),
        channels: JSON.stringify(channels),
        userId,
      },
    });

    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error) {
    console.error("[REMINDERS POST ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

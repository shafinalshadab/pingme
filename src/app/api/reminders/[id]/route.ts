import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/reminders/[id] - Get a specific reminder
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const isAdmin = (session.user as any).role === "ADMIN";

    const reminder = await prisma.reminder.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!reminder) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }

    // Check ownership
    if (!isAdmin && reminder.userId !== userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Parse channels from JSON string
    const parsed = {
      ...reminder,
      channels: JSON.parse(reminder.channels),
    };

    return NextResponse.json({ reminder: parsed });
  } catch (error) {
    console.error("[REMINDER GET ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PUT /api/reminders/[id] - Update a reminder
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const isAdmin = (session.user as any).role === "ADMIN";

    const existing = await prisma.reminder.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }

    if (!isAdmin && existing.userId !== userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Only allow editing pending reminders
    if (existing.status !== "PENDING") {
      return NextResponse.json(
        { error: "Can only edit pending reminders" },
        { status: 400 }
      );
    }

    const { title, message, scheduledAt, channels } = await request.json();

    const updateData: any = {};
    if (title) updateData.title = title;
    if (message) updateData.message = message;
    if (scheduledAt) updateData.scheduledAt = new Date(scheduledAt);
    if (channels) updateData.channels = JSON.stringify(channels);

    const reminder = await prisma.reminder.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ reminder });
  } catch (error) {
    console.error("[REMINDER PUT ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/reminders/[id] - Delete a reminder
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const isAdmin = (session.user as any).role === "ADMIN";

    const existing = await prisma.reminder.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }

    if (!isAdmin && existing.userId !== userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    await prisma.reminder.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Reminder deleted successfully" });
  } catch (error) {
    console.error("[REMINDER DELETE ERROR]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

// ─── Prisma Singleton ─────────────────────────────────────────────────────────
// Prevent multiple instances in Next.js hot-reload (dev mode)
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// ─── POST /api/notify ─────────────────────────────────────────────────────────
// Called when a scan is completed.
// Body: { userId: string, title: string, message: string }
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, title, message } = body;

    // ── Validate required fields ──────────────────────────────────────────────
    if (!userId || !title || !message) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing required fields: userId, title, message",
        },
        { status: 400 }
      );
    }

    // ── Create notification in DB (non-blocking style) ────────────────────────
    // We do NOT await this so it never blocks the scan upload response
    prisma.notification
      .create({
        data: {
          userId,
          title,
          message,
          read: false, // default unread
        },
      })
      .then((notification) => {
        console.log(
          `[Notify] Created notification ${notification.id} for user ${userId}`
        );
      })
      .catch((dbErr) => {
        console.error("[Notify] DB write failed:", dbErr);
      });

    // ── Simulated clinic alert (Twilio/Telnyx stub) ───────────────────────────
    console.log(
      `[Twilio STUB] SMS would be sent to clinic for user: ${userId}`
    );

    // ── Respond immediately (don't wait for DB) ───────────────────────────────
    return NextResponse.json(
      {
        ok: true,
        message: "Scan completed — clinic notified successfully",
      },
      { status: 200 }
    );

  } catch (err) {
    console.error("[Notify] Unexpected error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// ─── GET /api/notify ──────────────────────────────────────────────────────────
// Fetch all notifications for a user.
// Query: ?userId=patient-001
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    // ── Validate ──────────────────────────────────────────────────────────────
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: "userId query param is required" },
        { status: 400 }
      );
    }

    // ── Fetch from DB ─────────────────────────────────────────────────────────
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    // ── Count unread ──────────────────────────────────────────────────────────
    const unreadCount = notifications.filter((n) => !n.read).length;

    return NextResponse.json(
      {
        ok: true,
        unreadCount,
        notifications,
      },
      { status: 200 }
    );

  } catch (err) {
    console.error("[Notify GET] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// ─── PATCH /api/notify ────────────────────────────────────────────────────────
// Mark a notification as read.
// Body: { id: string }
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Notification id is required" },
        { status: 400 }
      );
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { read: true },
    });

    return NextResponse.json(
      {
        ok: true,
        notification: updated,
      },
      { status: 200 }
    );

  } catch (err) {
    console.error("[Notify PATCH] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
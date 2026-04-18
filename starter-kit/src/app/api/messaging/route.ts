import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

// ─── Prisma Singleton ─────────────────────────────────────────────────────────
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: ["error"] });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// ─── GET /api/messaging ───────────────────────────────────────────────────────
// Fetch all messages for a thread
// Query: ?threadId=xxx  OR  ?patientId=xxx (auto-creates thread)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const threadId   = searchParams.get("threadId");
    const patientId  = searchParams.get("patientId");

    // ── Must have at least one param ─────────────────────────────────────────
    if (!threadId && !patientId) {
      return NextResponse.json(
        { ok: false, error: "Provide threadId or patientId" },
        { status: 400 }
      );
    }

    // ── Resolve thread ────────────────────────────────────────────────────────
    let thread;

    if (threadId) {
      thread = await prisma.thread.findUnique({
        where: { id: threadId },
        include: {
          messages: { orderBy: { createdAt: "asc" } },
        },
      });

      if (!thread) {
        return NextResponse.json(
          { ok: false, error: "Thread not found" },
          { status: 404 }
        );
      }
    } else {
      // Auto-find or create thread for this patient
      thread = await prisma.thread.findFirst({
        where: { patientId: patientId! },
        include: {
          messages: { orderBy: { createdAt: "asc" } },
        },
      });

      // If no thread exists yet, return empty
      if (!thread) {
        return NextResponse.json(
          {
            ok: true,
            threadId: null,
            messages: [],
          },
          { status: 200 }
        );
      }
    }

    return NextResponse.json(
      {
        ok: true,
        threadId: thread.id,
        messages: thread.messages,
      },
      { status: 200 }
    );

  } catch (err) {
    console.error("[Messaging GET] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// ─── POST /api/messaging ──────────────────────────────────────────────────────
// Send a new message
// Body: { patientId: string, content: string, sender: "patient" | "dentist" }
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { patientId, content, sender } = body;

    // ── Validate ──────────────────────────────────────────────────────────────
    if (!patientId || !content || !sender) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing required fields: patientId, content, sender",
        },
        { status: 400 }
      );
    }

    if (!["patient", "dentist"].includes(sender)) {
      return NextResponse.json(
        { ok: false, error: "sender must be 'patient' or 'dentist'" },
        { status: 400 }
      );
    }

    if (content.trim().length === 0) {
      return NextResponse.json(
        { ok: false, error: "Message content cannot be empty" },
        { status: 400 }
      );
    }

    // ── Find or create thread (DB transaction) ────────────────────────────────
    const result = await prisma.$transaction(async (tx) => {
      // Try to find existing thread for this patient
      let thread = await tx.thread.findFirst({
        where: { patientId },
      });

      // Create thread if it doesn't exist
      if (!thread) {
        thread = await tx.thread.create({
          data: { patientId },
        });
        console.log(`[Messaging] New thread created: ${thread.id}`);
      }

      // Save the message
      const message = await tx.message.create({
        data: {
          threadId: thread.id,
          content:  content.trim(),
          sender,
        },
      });

      // Update thread's updatedAt
      await tx.thread.update({
        where: { id: thread.id },
        data:  { updatedAt: new Date() },
      });

      return { thread, message };
    });

    console.log(
      `[Messaging] Message saved: ${result.message.id} in thread ${result.thread.id}`
    );

    return NextResponse.json(
      {
        ok:       true,
        threadId: result.thread.id,
        message:  result.message,
      },
      { status: 201 }
    );

  } catch (err) {
    console.error("[Messaging POST] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
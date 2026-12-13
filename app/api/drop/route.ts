import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  isWritesEnabled,
  saveNewNote,
} from "@/lib/redis";
import { sanitizeTag, validateNoteText } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const writesEnabled = await isWritesEnabled();
    if (!writesEnabled) {
      return NextResponse.json(
        { error: "Vault full — Prints still live" },
        { status: 503 }
      );
    }

    const rawIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const todayDate = new Date().toISOString().slice(0, 10);
    const hashedIp = crypto
      .createHash("sha256")
      .update(rawIp + todayDate)
      .digest("hex")
      .slice(0, 16);

    const allowed = await checkRateLimit(hashedIp);
    if (!allowed) {
      return NextResponse.json(
        { error: "Slow down — max 5 notes per hour." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const validation = validateNoteText(String(body?.text ?? ""));
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const tag = sanitizeTag(
      typeof body?.tag === "string" ? body.tag : undefined
    );

    const { slipNumber } = await saveNewNote(validation.cleaned, tag);
    return NextResponse.json({ success: true, slipNumber });
  } catch {
    return NextResponse.json(
      { error: "Failed to seal note into vault." },
      { status: 500 }
    );
  }
}

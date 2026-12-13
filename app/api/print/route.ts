import { NextRequest, NextResponse } from "next/server";
import { printRandomNote } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    let excludeIds: string[] = [];
    try {
      const body = await req.json();
      if (Array.isArray(body?.excludeIds)) {
        excludeIds = body.excludeIds
          .filter((id: unknown): id is string => typeof id === "string")
          .slice(-50);
      }
    } catch {
      // Empty body is fine
    }

    const result = await printRandomNote(excludeIds);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Printer jam. Please try again." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { recordVisitAndGetStatus } from "@/lib/redis";

export const dynamic = "force-dynamic";

const VISITOR_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export async function GET() {
  try {
    const status = await recordVisitAndGetStatus();
    return NextResponse.json(status);
  } catch {
    return NextResponse.json(
      { printedCount: 4280, visitedCount: 1420, writesEnabled: true },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let visitorId: string | undefined;
    try {
      const body = await req.json();
      if (
        typeof body?.visitorId === "string" &&
        VISITOR_ID_REGEX.test(body.visitorId)
      ) {
        visitorId = body.visitorId;
      }
    } catch {
      // Empty or invalid JSON body
    }

    const status = await recordVisitAndGetStatus(visitorId);
    return NextResponse.json(status);
  } catch {
    return NextResponse.json(
      { printedCount: 4280, visitedCount: 1420, writesEnabled: true },
      { status: 200 }
    );
  }
}

import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

/**
 * Public uptime probe for Better Stack / UptimeRobot / similar.
 * Returns 200 when the process + database respond; 503 when DB ping fails.
 */
export async function GET() {
  const time = new Date().toISOString();
  try {
    await sql("select 1 as ok");
    return NextResponse.json(
      {
        ok: true,
        db: "ok",
        tz: "Asia/Kathmandu",
        time,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(
      "health db ping failed",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      {
        ok: false,
        db: "error",
        tz: "Asia/Kathmandu",
        time,
      },
      { status: 503 },
    );
  }
}

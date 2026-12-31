import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/verifyAdmin";
import {
  advanceJob,
  CleanupError,
  getCleanupState,
  setAutoDelete,
  startCheck,
  startDelete,
} from "@/lib/blob/fileCleanup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const unauthorized = () =>
  NextResponse.json({ message: "Unauthorized" }, { status: 401 });

const failure = (error: unknown, fallback: string) => {
  if (error instanceof CleanupError) {
    return NextResponse.json({ message: error.message }, { status: error.status });
  }
  console.error(fallback, error);
  return NextResponse.json({ message: fallback }, { status: 500 });
};

export async function GET(request: NextRequest) {
  if (!(await verifyAdmin(request))) return unauthorized();
  try {
    return NextResponse.json(await getCleanupState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return failure(error, "Could not load the file cleanup settings");
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await verifyAdmin(request))) return unauthorized();
  const body = await request.json().catch(() => null);
  if (typeof body?.autoDelete !== "boolean") {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
  try {
    await setAutoDelete(body.autoDelete);
    return NextResponse.json({
      autoDelete: body.autoDelete,
      message: body.autoDelete ? "Automatic delete is on" : "Automatic delete is off",
    });
  } catch (error) {
    return failure(error, "Could not save the setting");
  }
}

export async function POST(request: NextRequest) {
  if (!(await verifyAdmin(request))) return unauthorized();
  const body = await request.json().catch(() => null);
  const action = body?.action;
  const jobId = typeof body?.jobId === "string" ? body.jobId : "";
  try {
    if (action === "check") return NextResponse.json({ job: await startCheck() });
    if (action === "delete" && jobId) return NextResponse.json({ job: await startDelete(jobId) });
    if (action === "step" && jobId) return NextResponse.json({ job: await advanceJob(jobId) });
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  } catch (error) {
    return failure(error, "The file cleanup could not run");
  }
}

import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import DatasheetSettings from "@/app/models/DatasheetSettings";
import { verifyAdmin } from "@/lib/verifyAdmin";
import { getDatasheetText } from "@/lib/services/datasheetSettings.service";

export async function GET() {
  try {
    return NextResponse.json(await getDatasheetText());
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!(await verifyAdmin(request))) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    await connectDB();
    const body = await request.json();
    const update = {
      documentTitle: String(body.documentTitle ?? ""),
      formFields: Array.isArray(body.formFields)
        ? body.formFields.map((f: unknown) => String(f ?? "").trim()).filter(Boolean)
        : [],
      disclaimer: String(body.disclaimer ?? ""),
      footerNote: String(body.footerNote ?? ""),
      installationNote: String(body.installationNote ?? ""),
    };
    await DatasheetSettings.findOneAndUpdate({}, update, { upsert: true, new: true });
    return NextResponse.json(await getDatasheetText());
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}

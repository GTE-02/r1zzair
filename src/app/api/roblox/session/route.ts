import { NextResponse } from "next/server";
import { clearLinkedSession, getLinkedSession } from "@/lib/session";

export async function GET() {
  const session = await getLinkedSession();
  return NextResponse.json({ session });
}

export async function DELETE() {
  await clearLinkedSession();
  return NextResponse.json({ ok: true });
}

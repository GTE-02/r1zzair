import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/db";

export async function GET() {
  const isProd = process.env.NODE_ENV === "production";
  const allowQuickLink =
    process.env.NEXT_PUBLIC_ALLOW_QUICK_LINK === "true" || !isProd;
  const allowSandboxPayment =
    process.env.NEXT_PUBLIC_ALLOW_SANDBOX_PAYMENT === "true" || !isProd;

  return NextResponse.json({
    storageMode: getStorageMode(),
    allowQuickLink,
    allowSandboxPayment,
    hasRobloxApiSecret: Boolean(process.env.ROBLOX_API_SECRET),
  });
}

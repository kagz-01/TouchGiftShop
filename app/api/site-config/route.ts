import { NextResponse } from "next/server";
import { getSiteConfig } from "@/lib/site-config";

export const revalidate = 60;

export async function GET() {
  const { config, updatedAt } = await getSiteConfig();
  return NextResponse.json(
    { config, updatedAt },
    {
      headers: {
        "cache-control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdmin } from "@/lib/admin-auth";
import { getFleetRiders, upsertFleetRider, removeFleetRider } from "@/lib/fleet";

const RiderSchema = z.object({
  name: z.string().trim().min(1, "Driver name is required").max(80),
  phone: z.string().trim().min(9, "Valid phone number required").max(25),
  vehicle: z.string().trim().max(60).optional(),
});

async function guard() {
  const auth = await verifyAdmin();
  if (auth.ok) return null;
  return NextResponse.json(
    { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
    { status: auth.reason === "unavailable" ? 503 : 401 }
  );
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const riders = await getFleetRiders();
  return NextResponse.json({ riders });
}

export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = RiderSchema.safeParse(body);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const msg = Object.values(flat).flat().join(" ") || "Invalid driver details";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  try {
    const riders = await upsertFleetRider(parsed.data);
    return NextResponse.json({ riders });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save driver" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Driver ID required" }, { status: 400 });
  }

  try {
    const riders = await removeFleetRider(id);
    return NextResponse.json({ riders });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove driver" },
      { status: 500 }
    );
  }
}

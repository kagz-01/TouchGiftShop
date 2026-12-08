import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/** Current date & hour in Nairobi (EAT, UTC+3) */
function getNairobiNow(): { dateStr: string; hour: number; minute: number } {
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return { dateStr: dateFmt, hour, minute };
}

function getDateWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0)).getUTCDay(); // 0 = Sun, 6 = Sat
}

function getSlotLabelAndDescription(
  slot: {
    slot_key: string;
    slot_name: string;
    description: string | null;
    start_hour: number;
    end_hour: number;
  },
  isToday: boolean,
  isWeekend: boolean,
  dateStr: string
): { name: string; description: string } {
  const formattedDay = isToday
    ? "Today"
    : new Date(`${dateStr}T12:00:00Z`).toLocaleDateString("en-KE", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });

  switch (slot.slot_key) {
    case "same_day_express":
      return {
        name: slot.slot_name,
        description: `Order before 4:30 PM EAT for Same-Day rush delivery (${formattedDay}, 2 PM – 6 PM)`,
      };
    case "morning":
      return {
        name: slot.slot_name,
        description: `${formattedDay} morning courier window (8:00 AM – 12:00 PM)`,
      };
    case "afternoon":
      return {
        name: slot.slot_name,
        description: `${formattedDay} afternoon courier window (12:00 PM – 5:00 PM)`,
      };
    case "evening":
      return {
        name: slot.slot_name,
        description: `${formattedDay} evening priority courier (5:00 PM – 9:00 PM)`,
      };
    case "weekend":
      return {
        name: slot.slot_name,
        description: isWeekend
          ? `Weekend delivery window (${formattedDay}, 10:00 AM – 4:00 PM)`
          : slot.description || "Saturday / Sunday priority delivery (10 AM – 4 PM)",
      };
    default:
      return {
        name: slot.slot_name,
        description: slot.description || `${formattedDay} (${slot.start_hour}:00 – ${slot.end_hour}:00)`,
      };
  }
}

// GET /api/delivery-slots?date=YYYY-MM-DD
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const nairobi = getNairobiNow();
  const deliveryDate = searchParams.get("date") || nairobi.dateStr;

  const isToday = deliveryDate === nairobi.dateStr;
  const weekday = getDateWeekday(deliveryDate);
  const isWeekend = weekday === 0 || weekday === 6;

  // Get all active slots
  const { data: slots, error } = await supabaseAdmin
    .from("delivery_slots")
    .select("*")
    .eq("is_active", true)
    .order("start_hour", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Get bookings for the date
  const { data: bookings } = await supabaseAdmin
    .from("delivery_slot_bookings")
    .select("slot_id")
    .eq("delivery_date", deliveryDate);

  const bookingCounts: Record<string, number> = {};
  bookings?.forEach((b) => {
    bookingCounts[b.slot_id] = (bookingCounts[b.slot_id] || 0) + 1;
  });

  // Filter & enrich logically based on chosen date & Nairobi current time
  const enrichedSlots = (slots ?? [])
    .filter((slot) => {
      if (isToday) {
        // Morning / Next-day afternoon slots only apply if today still has >2h lead time
        if (slot.slot_key === "morning" && nairobi.hour >= 7) return false;
        if (slot.slot_key === "afternoon" && nairobi.hour >= 11) return false;
        if (slot.slot_key === "weekend" && !isWeekend) return false;
        return true;
      }
      // Future dates: Same-Day Express doesn't apply to tomorrow/future dates
      if (slot.slot_key === "same_day_express") return false;
      // Weekend-only slot only appears on Saturday/Sunday dates
      if (slot.slot_key === "weekend" && !isWeekend) return false;
      return true;
    })
    .map((slot) => {
      const remaining = Math.max(
        0,
        slot.max_orders_per_day - (bookingCounts[slot.id] || 0)
      );
      let cutoffPassed = false;
      let cutoffNote: string | null = null;

      if (isToday) {
        if (slot.slot_key === "same_day_express" && (nairobi.hour > 16 || (nairobi.hour === 16 && nairobi.minute >= 30))) {
          cutoffPassed = true;
          cutoffNote = "4:30 PM same-day cutoff passed — choose Evening or Tomorrow";
        } else if (slot.slot_key === "evening" && nairobi.hour >= 16) {
          cutoffPassed = true;
          cutoffNote = "4:00 PM cutoff passed for tonight — switch to Tomorrow";
        } else if (slot.slot_key === "weekend" && nairobi.hour >= 13) {
          cutoffPassed = true;
          cutoffNote = "Same-day weekend dispatch cutoff passed — pick tomorrow";
        }
      }

      const copy = getSlotLabelAndDescription(slot, isToday, isWeekend, deliveryDate);

      return {
        id: slot.id,
        name: copy.name,
        key: slot.slot_key,
        description: copy.description,
        startHour: slot.start_hour,
        endHour: slot.end_hour,
        extraFee: Number(slot.extra_fee),
        maxOrders: slot.max_orders_per_day,
        bookedCount: bookingCounts[slot.id] || 0,
        isAvailable: remaining > 0 && !cutoffPassed,
        cutoffPassed,
        cutoffNote,
        remainingSlots: remaining,
      };
    });

  return NextResponse.json({
    date: deliveryDate,
    nairobiToday: nairobi.dateStr,
    nairobiHour: nairobi.hour,
    isWeekend,
    slots: enrichedSlots,
  });
}

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { hasValidSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (!(await hasValidSession())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "anonymous";
    const { allowed } = rateLimit(`push:${ip}`, { windowMs: 60000, maxRequests: 10 });
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const { subscription } = await request.json();

    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      console.error("Error saving push subscription:", error);
      return NextResponse.json({ error: "Failed to save subscription" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Push subscribe error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

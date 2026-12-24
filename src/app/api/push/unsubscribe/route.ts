import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { hasValidSession } from "@/lib/session";

export async function POST(request: Request) {
  try {
    if (!(await hasValidSession())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { endpoint } = await request.json();

    if (!endpoint) {
      return NextResponse.json({ error: "Endpoint required" }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);

    if (error) {
      console.error("Error removing push subscription:", error);
      return NextResponse.json({ error: "Failed to remove subscription" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Push unsubscribe error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

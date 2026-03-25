import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { client_id, content, subject } = await request.json();

    if (!client_id || !content) {
      return NextResponse.json(
        { error: "client_id and content are required" },
        { status: 400 }
      );
    }

    // Fetch client to get email
    const { data: client } = await supabase
      .from("clients")
      .select("*")
      .eq("id", client_id)
      .eq("user_id", user.id)
      .single();

    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    if (!client.email) {
      return NextResponse.json(
        { error: "Client has no email address" },
        { status: 400 }
      );
    }

    // Send email via Resend
    await getResend().emails.send({
      from: "noreply@clientos.app",
      to: client.email,
      subject: subject || "Following up",
      html: content.replace(/\n/g, "<br>"),
    });

    // Log interaction
    await supabase.from("interactions").insert({
      client_id,
      user_id: user.id,
      type: "email_sent",
      content,
      ai_generated: false,
    });

    // Update last_contacted_at
    await supabase
      .from("clients")
      .update({ last_contacted_at: new Date().toISOString() })
      .eq("id", client_id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error sending email:", error);
    return NextResponse.json(
      { error: "Failed to send email" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { daysSince } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { client_id } = await request.json();

    if (!client_id) {
      return NextResponse.json(
        { error: "client_id is required" },
        { status: 400 }
      );
    }

    // Fetch user profile for brand voice and subscription check
    const { data: profile } = await supabase
      .from("users")
      .select("brand_voice, subscription_status")
      .eq("id", user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (
      profile.subscription_status !== "solo" &&
      profile.subscription_status !== "agency"
    ) {
      return NextResponse.json(
        { error: "Upgrade to Solo or Agency plan for AI follow-ups" },
        { status: 403 }
      );
    }

    // Fetch client profile
    const { data: client } = await supabase
      .from("clients")
      .select("*")
      .eq("id", client_id)
      .eq("user_id", user.id)
      .single();

    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    // Fetch last 5 interactions
    const { data: interactions } = await supabase
      .from("interactions")
      .select("*")
      .eq("client_id", client_id)
      .order("created_at", { ascending: false })
      .limit(5);

    const lastInteraction = interactions?.[0];
    const lastInteractionContent = lastInteraction?.content || "No prior interactions";
    const days = lastInteraction
      ? daysSince(lastInteraction.created_at)
      : "unknown";

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 500,
      system:
        "You are a follow-up email writer for a freelancer. Write in their exact voice and style. Be concise, warm, and direct. Never use corporate language. Reference the specific context of the relationship. Output ONLY the email body — no subject line, no greeting, no sign-off. Keep it under 120 words.",
      messages: [
        {
          role: "user",
          content: `Brand voice: ${profile.brand_voice || "Professional and friendly"}. Client: ${client.name} at ${client.company || "their company"}. Stage: ${client.pipeline_stage}. Deal value: $${client.deal_value}. Last interaction (${days} days ago): ${lastInteractionContent}. Write a follow-up.`,
        },
      ],
    });

    const textBlock = message.content[0];
    const draft =
      textBlock.type === "text" ? textBlock.text : "Unable to generate draft";

    return NextResponse.json({ draft });
  } catch (error) {
    console.error("Error generating follow-up:", error);
    return NextResponse.json(
      { error: "Failed to generate follow-up" },
      { status: 500 }
    );
  }
}

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const APP_URL = Deno.env.get("APP_URL") || "https://app.clientaccountability.com";

interface Client {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  company: string | null;
  pipeline_stage: string;
  deal_value: number;
  follow_up_due_at: string | null;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
}

Deno.serve(async (req) => {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Find all clients where follow_up_due_at is within the next 24 hours
    const cutoff = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { data: clients, error: clientsError } = await supabase
      .from("clients")
      .select("id, user_id, name, email, company, pipeline_stage, deal_value, follow_up_due_at")
      .lte("follow_up_due_at", cutoff)
      .not("pipeline_stage", "in", '("closed_won","closed_lost")');

    if (clientsError) {
      console.error("Error fetching clients:", clientsError);
      return new Response(JSON.stringify({ error: clientsError.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!clients || clients.length === 0) {
      return new Response(JSON.stringify({ message: "No follow-ups due." }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Group clients by user_id
    const grouped: Record<string, Client[]> = {};
    for (const client of clients as Client[]) {
      if (!grouped[client.user_id]) {
        grouped[client.user_id] = [];
      }
      grouped[client.user_id].push(client);
    }

    const userIds = Object.keys(grouped);

    // Fetch user emails
    const { data: users, error: usersError } = await supabase
      .from("users")
      .select("id, email, full_name")
      .in("id", userIds);

    if (usersError) {
      console.error("Error fetching users:", usersError);
      return new Response(JSON.stringify({ error: usersError.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const userMap: Record<string, UserRow> = {};
    for (const u of (users as UserRow[]) ?? []) {
      userMap[u.id] = u;
    }

    let emailsSent = 0;

    for (const userId of userIds) {
      const user = userMap[userId];
      if (!user) continue;

      const clientList = grouped[userId];
      const firstName = user.full_name?.split(" ")[0] ?? "there";

      const clientRows = clientList
        .map((c) => {
          const stage = c.pipeline_stage.replace(/_/g, " ");
          const dueDate = c.follow_up_due_at
            ? new Date(c.follow_up_due_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })
            : "N/A";
          const link = `${APP_URL}/clients/${c.id}`;
          return `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #eee;">
              <a href="${link}" style="color:#6366f1;text-decoration:none;font-weight:500;">${c.name}</a>
              ${c.company ? `<br/><span style="color:#888;font-size:13px;">${c.company}</span>` : ""}
            </td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee;text-transform:capitalize;">${stage}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee;">${dueDate}</td>
          </tr>`;
        })
        .join("\n");

      const html = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
          <h2 style="color:#111;margin-bottom:4px;">Daily Follow-up Digest</h2>
          <p style="color:#555;margin-top:0;">Hey ${firstName}, you have <strong>${clientList.length}</strong> client${clientList.length === 1 ? "" : "s"} that need${clientList.length === 1 ? "s" : ""} attention today.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;">
            <thead>
              <tr style="background:#f9fafb;">
                <th style="padding:8px 12px;text-align:left;font-size:13px;color:#666;border-bottom:2px solid #eee;">Client</th>
                <th style="padding:8px 12px;text-align:left;font-size:13px;color:#666;border-bottom:2px solid #eee;">Stage</th>
                <th style="padding:8px 12px;text-align:left;font-size:13px;color:#666;border-bottom:2px solid #eee;">Due</th>
              </tr>
            </thead>
            <tbody>
              ${clientRows}
            </tbody>
          </table>
          <a href="${APP_URL}/dashboard" style="display:inline-block;background:#6366f1;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:500;margin-top:8px;">Open Dashboard</a>
          <p style="color:#999;font-size:12px;margin-top:24px;">You&rsquo;re receiving this because you have active follow-ups in Client Accountability OS.</p>
        </div>
      `;

      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Client Accountability OS <digest@clientaccountability.com>",
          to: [user.email],
          subject: `${clientList.length} client${clientList.length === 1 ? "" : "s"} need${clientList.length === 1 ? "s" : ""} follow-up today`,
          html,
        }),
      });

      if (resendRes.ok) {
        emailsSent++;
      } else {
        const errText = await resendRes.text();
        console.error(`Failed to send email to ${user.email}:`, errText);
      }
    }

    return new Response(
      JSON.stringify({
        message: `Digest sent to ${emailsSent} user(s).`,
        totalClients: clients.length,
        totalUsers: userIds.length,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Daily digest error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
});

import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey =
  Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
  "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

function response(
  body: unknown,
  status: number,
  origin: string | null,
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Vary": "Origin",
  });

  if (origin && allowedOrigins.includes(origin.replace(/\/$/, ""))) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set(
      "Access-Control-Allow-Headers",
      "authorization, x-client-info, apikey, content-type",
    );
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  }

  return new Response(JSON.stringify(body), { status, headers });
}

function validOrigin(origin: string | null) {
  if (!origin) return true;
  return allowedOrigins.includes(origin.replace(/\/$/, ""));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");

  if (!validOrigin(origin)) {
    return response({ error: "Origin not allowed." }, 403, null);
  }

  if (request.method === "OPTIONS") {
    if (!origin) {
      return new Response(null, { status: 204 });
    }
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin",
      },
    });
  }

  if (request.method !== "POST") {
    return response({ error: "Method not allowed." }, 405, origin);
  }

  if (!supabaseUrl || !anonKey) {
    return response({ error: "Server configuration is incomplete." }, 500, origin);
  }

  try {
    const authorization = request.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return response({ error: "Authentication is required." }, 401, origin);
    }

    const contentLength = Number(request.headers.get("Content-Length") ?? "0");
    if (contentLength > 10_000) {
      return response({ error: "Request is too large." }, 413, origin);
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return response({ error: "Your session is invalid or expired." }, 401, origin);
    }

    const body: unknown = await request.json();

    if (!isObject(body) || typeof body.action !== "string") {
      return response({ error: "Invalid request." }, 400, origin);
    }

    if (body.action === "create") {
      const householdId = body.householdId;
      const method = body.method;
      const memberType = body.memberType;
      const recipientEmail = body.recipientEmail;

      if (
        typeof householdId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
          .test(householdId) ||
        typeof method !== "string" ||
        !["email", "link", "code"].includes(method) ||
        typeof memberType !== "string" ||
        !["adult", "child"].includes(memberType)
      ) {
        return response({ error: "Invalid invitation details." }, 400, origin);
      }

      const email = typeof recipientEmail === "string"
        ? recipientEmail.trim().toLowerCase()
        : "";

      if (method === "email") {
        if (
          !email ||
          email.length > 320 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
          return response({ error: "A valid recipient email is required." }, 400, origin);
        }

        if (
          !Deno.env.get("RESEND_API_KEY") ||
          !Deno.env.get("APP_BASE_URL") ||
          !Deno.env.get("INVITATION_FROM_EMAIL") ||
          !serviceRoleKey
        ) {
          return response(
            { error: "Email delivery has not been configured yet." },
            503,
            origin,
          );
        }
      }

      if (method === "link" && !Deno.env.get("APP_BASE_URL")) {
        return response(
          { error: "The application URL has not been configured." },
          503,
          origin,
        );
      }

      const { data, error } = await supabase.rpc(
        "create_household_invitation",
        {
          p_household_id: householdId,
          p_method: method,
          p_member_type: memberType,
          p_recipient_email: method === "email" ? email : null,
        },
      );

      if (error || !isObject(data)) {
        return response(
          { error: "The invitation could not be created." },
          400,
          origin,
        );
      }

      const invitationId = data.invitation_id;
      const secret = data.secret;
      const expiresAt = data.expires_at;

      if (
        typeof invitationId !== "string" ||
        typeof secret !== "string" ||
        typeof expiresAt !== "string"
      ) {
        return response({ error: "Invalid invitation response." }, 500, origin);
      }

      const baseUrl = (Deno.env.get("APP_BASE_URL") ?? "").replace(/\/$/, "");
      const invitationUrl =
        `${baseUrl}/join-household?token=${encodeURIComponent(secret)}`;

      if (method === "email") {
        const emailResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: Deno.env.get("INVITATION_FROM_EMAIL"),
            to: [email],
            subject: "You're invited to join a Hearthside household",
            html: `
              <h2>You've been invited to Hearthside</h2>
              <p>You've received an invitation to join a household.</p>
              <p><a href="${invitationUrl}">Accept your invitation</a></p>
              <p>This invitation expires in seven days and can only be used once.</p>
            `,
          }),
        });

        if (!emailResponse.ok) {
          // This client is server-only. It is used only for cleanup
          // after a delivery failure, never for ordinary user actions.
          const admin = createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });

          const { error: revokeError } = await admin
            .from("household_invitations")
            .update({
              status: "revoked",
              revoked_at: new Date().toISOString(),
            })
            .eq("id", invitationId)
            .eq("status", "pending");

          if (revokeError) {
            console.error(
              "Invitation delivery failed and cleanup needs attention:",
              invitationId,
              revokeError.message,
            );

            return response(
              {
                error:
                  "Email delivery failed and invitation cleanup needs administrator attention.",
              },
              500,
              origin,
            );
          }

          return response(
            { error: "The invitation email could not be delivered. The invitation was revoked." },
            502,
            origin,
          );
        }

        return response({
          success: true,
          invitationId,
          expiresAt,
          message: "Invitation email sent.",
        }, 200, origin);
      }

      if (method === "link") {
        return response({
          success: true,
          invitationId,
          expiresAt,
          invitationUrl,
        }, 200, origin);
      }

      return response({
        success: true,
        invitationId,
        expiresAt,
        invitationCode: secret,
      }, 200, origin);
    }

    if (body.action === "accept") {
      const secret = body.secret;
      const method = body.method;

      if (
        typeof secret !== "string" ||
        typeof method !== "string" ||
        !["email", "link", "code"].includes(method)
      ) {
        return response({ error: "Invalid invitation details." }, 400, origin);
      }

      const { data, error } = await supabase.rpc(
        "accept_household_invitation",
        { p_secret: secret, p_method: method },
      );

      if (error || !isObject(data) || data.success !== true) {
        return response({
          error: isObject(data) && typeof data.message === "string"
            ? data.message
            : "The invitation could not be accepted.",
        }, 400, origin);
      }

      return response(data, 200, origin);
    }

    if (body.action === "revoke") {
      const invitationId = body.invitationId;

      if (typeof invitationId !== "string") {
        return response({ error: "An invitation ID is required." }, 400, origin);
      }

      const { data, error } = await supabase.rpc(
        "revoke_household_invitation",
        { p_invitation_id: invitationId },
      );

      if (error) {
        return response({ error: "The invitation could not be revoked." }, 400, origin);
      }

      return response({ success: data === true }, 200, origin);
    }

    return response({ error: "Unknown invitation action." }, 400, origin);
  } catch (error) {
    console.error("Household invitation function error:", error);
    return response(
      { error: "The invitation request could not be processed." },
      500,
      origin,
    );
  }
});

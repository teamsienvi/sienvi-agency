import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { sendEmail } from "../_shared/ses-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// The 3 SIENVI admin notification emails
const ADMIN_EMAILS = ["teamsienvi@gmail.com", "sienvifba@gmail.com", "info@sienvi.com"];

interface FeedbackNotificationRequest {
  submissionId: string;
  testimonialId?: string | null;
}

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderStars(rating: number): string {
  const clamped = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(clamped) + "☆".repeat(5 - clamped);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // 1. Authenticate caller JWT (clients and admins are allowed)
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const isServiceRole = authHeader === `Bearer ${supabaseServiceKey}`;
    let callerUserId: string | null = null;
    let isAdmin = isServiceRole;

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    if (!isServiceRole) {
      const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
      if (userError || !user) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      callerUserId = user.id;

      const { data: roleRow } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      isAdmin = Boolean(roleRow);
    }

    const body: FeedbackNotificationRequest = await req.json();
    const submissionId = body?.submissionId?.trim();
    const requestedTestimonialId = body?.testimonialId?.trim() || null;

    if (!submissionId) {
      return new Response(
        JSON.stringify({ error: "Missing required field: submissionId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Fetch authoritative submission from DB
    const { data: submission, error: subErr } = await supabaseAdmin
      .from("client_feedback_submissions")
      .select("*")
      .eq("id", submissionId)
      .maybeSingle();

    if (subErr || !submission) {
      return new Response(
        JSON.stringify({ error: "Feedback submission not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Ownership check: only the submitting user (or an admin) can trigger the notification
    if (!isAdmin && submission.submitted_by_user_id !== callerUserId) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. Fetch linked testimonial (by explicit ID or feedback_submission_id) and client profile
    let testimonial: any = null;
    if (requestedTestimonialId) {
      const { data: tsById } = await supabaseAdmin
        .from("client_testimonials")
        .select("*")
        .eq("id", requestedTestimonialId)
        .eq("client_profile_id", submission.client_profile_id)
        .maybeSingle();
      testimonial = tsById;
    }
    if (!testimonial) {
      const { data: tsBySub } = await supabaseAdmin
        .from("client_testimonials")
        .select("*")
        .eq("feedback_submission_id", submission.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      testimonial = tsBySub;
    }

    const { data: profile } = await supabaseAdmin
      .from("client_profiles")
      .select("first_name, last_name, email, plan, contract_details")
      .eq("id", submission.client_profile_id)
      .maybeSingle();

    const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim();
    const clientName = submission.respondent_name || fullName || submission.respondent_email || profile?.email || "Client";
    const clientEmail = submission.respondent_email || profile?.email || "";
    const companyName =
      testimonial?.display_company ||
      (profile?.contract_details as any)?.clientTradeName ||
      (profile?.contract_details as any)?.clientLegalName ||
      "";

    const needsAttention = Boolean(submission.needs_attention || submission.rating <= 3 || submission.wants_follow_up);
    const headerColor = needsAttention ? "#dc2626" : "#10b981";
    const headerEmoji = needsAttention ? "🚨" : "⭐";
    const headerTitle = needsAttention
      ? "Client Feedback Received — Follow-Up Needed"
      : "New Client Feedback & Testimonial Received";

    const subject = needsAttention
      ? `🚨 Client Feedback Needs Attention (${submission.rating}/5 - ${submission.rating_label}) - ${clientName}`
      : `⭐ New Client Feedback & Testimonial (${submission.rating}/5 - ${submission.rating_label}) - ${clientName}`;

    const timestamp = new Date(submission.created_at || Date.now()).toLocaleString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });

    const attributionParts = [
      testimonial?.display_name,
      testimonial?.display_role,
      testimonial?.display_company,
    ].filter((v) => typeof v === "string" && v.trim().length > 0);

    const permissionBadge = testimonial?.publish_permission_granted
      ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#d1fae5;color:#065f46;font-size:12px;font-weight:600;">✓ Publishing Permission Granted</span>`
      : `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#f3f4f6;color:#4b5563;font-size:12px;font-weight:600;">Internal Only (No Public Publish Permission)</span>`;

    const privateCommentHtml = submission.comment
      ? `<p style="margin:0;font-size:14px;color:#1f2937;white-space:pre-wrap;">${escapeHtml(submission.comment)}</p>`
      : `<p style="margin:0;font-size:14px;color:#9ca3af;font-style:italic;">No additional private comment provided.</p>`;

    const testimonialSectionHtml = testimonial
      ? `
        <div style="margin-top:24px;padding:20px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;">
          <div style="margin-bottom:10px;">
            <h3 style="margin:0 0 8px 0;font-size:15px;color:#065f46;">Client Testimonial</h3>
            ${permissionBadge}
          </div>
          <blockquote style="margin:12px 0;padding:12px 16px;background:#ffffff;border-left:4px solid #10b981;border-radius:6px;font-size:14px;color:#111827;white-space:pre-wrap;">“${escapeHtml(testimonial.testimonial_text)}”</blockquote>
          <p style="margin:8px 0 0 0;font-size:13px;color:#374151;font-weight:600;">
            — ${escapeHtml(attributionParts.join(" · ") || clientName)}
          </p>
        </div>
      `
      : "";

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;line-height:1.6;background-color:#f3f4f6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <tr>
            <td style="background:${headerColor};border-radius:12px 12px 0 0;padding:24px;text-align:center;">
              <span style="font-size:32px;">${headerEmoji}</span>
              <h1 style="margin:10px 0 0 0;font-size:21px;font-weight:700;color:#ffffff;">${headerTitle}</h1>
            </td>
          </tr>

          <tr>
            <td style="background:#ffffff;padding:32px;border-radius:0 0 12px 12px;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
              <p style="margin:0 0 20px 0;font-size:13px;color:#6b7280;">${escapeHtml(timestamp)}</p>

              <div style="background:#f8fafc;border-radius:10px;padding:18px 20px;border-left:4px solid ${headerColor};">
                <h3 style="margin:0 0 12px 0;font-size:15px;color:#1f2937;">Submission Details</h3>
                <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                  <tr>
                    <td style="padding:6px 0;color:#6b7280;"><strong>Client:</strong></td>
                    <td style="padding:6px 0;text-align:right;color:#111827;font-weight:600;">${escapeHtml(clientName)}${companyName ? ` (${escapeHtml(companyName)})` : ""}</td>
                  </tr>
                  ${clientEmail ? `
                  <tr>
                    <td style="padding:6px 0;color:#6b7280;"><strong>Email:</strong></td>
                    <td style="padding:6px 0;text-align:right;"><a href="mailto:${escapeHtml(clientEmail)}" style="color:#4f46e5;text-decoration:none;">${escapeHtml(clientEmail)}</a></td>
                  </tr>
                  ` : ""}
                  <tr>
                    <td style="padding:6px 0;color:#6b7280;"><strong>Rating:</strong></td>
                    <td style="padding:6px 0;text-align:right;color:${headerColor};font-weight:700;">
                      ${renderStars(submission.rating)} ${submission.rating}/5 (${escapeHtml(submission.rating_label)})
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:6px 0;color:#6b7280;"><strong>Follow-Up Requested:</strong></td>
                    <td style="padding:6px 0;text-align:right;color:${submission.wants_follow_up ? "#dc2626" : "#374151"};font-weight:${submission.wants_follow_up ? "700" : "500"};">
                      ${submission.wants_follow_up ? "Yes — Account Manager Follow-Up Requested" : "No"}
                    </td>
                  </tr>
                </table>
              </div>

              <div style="margin-top:24px;padding:18px 20px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;">
                <h3 style="margin:0 0 10px 0;font-size:15px;color:#1f2937;">Private Feedback</h3>
                ${privateCommentHtml}
              </div>

              ${testimonialSectionHtml}

              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding:28px 0 8px 0;">
                    <a href="https://sienvi.com/admin/feedback" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:8px;font-weight:600;font-size:14px;">
                      Review in Admin Feedback Dashboard
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:20px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9ca3af;">
                Automated notification from SIENVI Client Feedback &amp; Testimonials System
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    console.log(`Sending feedback notification for submission ${submission.id} to:`, ADMIN_EMAILS);

    const { data: emailData, error: emailError } = await sendEmail({
      from: "Sienvi Feedback <info@sienvi.com>",
      to: ADMIN_EMAILS,
      replyTo: clientEmail || undefined,
      subject,
      html: emailHtml,
    });

    if (emailError) {
      console.error("Failed to send feedback admin notification:", emailError);
      return new Response(
        JSON.stringify({ error: emailError.message || "Failed to send notification email" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        recipients: ADMIN_EMAILS,
        messageId: emailData?.id || null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in send-feedback-notification:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

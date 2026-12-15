export type FeedbackRating = 1 | 2 | 3 | 4 | 5;

export interface RatingOption {
  value: FeedbackRating;
  label: "Very Poor" | "Poor" | "Okay" | "Good" | "Excellent";
  shortHint: string;
}

export const FEEDBACK_RATING_OPTIONS: RatingOption[] = [
  { value: 1, label: "Very Poor", shortHint: "Needs immediate attention" },
  { value: 2, label: "Poor", shortHint: "Below expectations" },
  { value: 3, label: "Okay", shortHint: "Room to improve" },
  { value: 4, label: "Good", shortHint: "Working well overall" },
  { value: 5, label: "Excellent", shortHint: "Exceeding expectations" },
];

export const DEFAULT_PERMISSION_TEXT =
  "I authorize SIENVI to publish this testimonial with the display name, role, and company shown above on its website and marketing materials.";

export const DEFAULT_PERMISSION_VERSION = "v1.0";

export type TestimonialStatus =
  | "pending_review"
  | "approved_for_use"
  | "published"
  | "declined"
  | "permission_withdrawn";

export type FollowUpStatus = "not_needed" | "open" | "in_progress" | "resolved";

export type RequestStatus =
  | "pending"
  | "shown"
  | "snoozed"
  | "completed"
  | "declined"
  | "expired"
  | "cancelled";

export interface FeedbackAutomationSettings {
  id: string;
  automation_enabled: boolean;
  initial_trigger_days: number;
  post_submit_cooldown_days: number;
  snooze_days: number;
  decline_cooldown_days: number;
  permission_text: string;
  permission_version: string;
  updated_by?: string | null;
  updated_at?: string;
}

export interface ClientFeedbackRequest {
  id: string;
  client_profile_id: string;
  trigger_type: "scheduled_30d" | "scheduled_90d" | "milestone" | "manual_admin";
  milestone_label: string | null;
  status: RequestStatus;
  eligible_at: string;
  first_shown_at: string | null;
  last_shown_at: string | null;
  snooze_count: number;
  remind_at: string | null;
  responded_at: string | null;
  triggered_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientFeedbackSubmission {
  id: string;
  client_profile_id: string;
  request_id: string | null;
  idempotency_key: string | null;
  submitted_by_user_id: string | null;
  respondent_name: string | null;
  respondent_email: string | null;
  rating: FeedbackRating;
  rating_label: string;
  comment: string | null;
  wants_follow_up: boolean;
  needs_attention: boolean;
  assigned_account_manager: string | null;
  follow_up_status: FollowUpStatus;
  follow_up_notes: string | null;
  follow_up_completed_at: string | null;
  source: "automated_request" | "milestone_request" | "voluntary_link";
  created_at: string;
  updated_at: string;
}

export interface ClientTestimonial {
  id: string;
  client_profile_id: string;
  feedback_submission_id: string | null;
  idempotency_key: string | null;
  submitted_by_user_id: string | null;
  respondent_name: string | null;
  respondent_email: string | null;
  testimonial_text: string;
  display_name: string;
  display_role: string | null;
  display_company: string | null;
  publish_permission_granted: boolean;
  permission_wording: string;
  permission_version: string;
  permission_granted_at: string | null;
  status: TestimonialStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientFeedbackStateResponse {
  settings: FeedbackAutomationSettings;
  activeRequest: ClientFeedbackRequest | null;
  hasSubmitted?: boolean;
  canSnooze?: boolean;
  snoozedUntil?: string | null;
  cooldownUntil?: string | null;
  feedbackPaused?: boolean;
  isPrimaryContact?: boolean;
}

export const TESTIMONIAL_STATUS_META: Record<
  TestimonialStatus,
  { label: string; className: string }
> = {
  pending_review: {
    label: "Pending Review",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  approved_for_use: {
    label: "Approved For Use",
    className: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  },
  published: {
    label: "Published",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  declined: {
    label: "Declined",
    className: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
  permission_withdrawn: {
    label: "Permission Withdrawn",
    className: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  },
};

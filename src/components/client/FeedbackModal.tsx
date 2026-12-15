import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Loader2,
  MessageSquareHeart,
  Quote,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_PERMISSION_TEXT,
  FEEDBACK_RATING_OPTIONS,
  FeedbackRating,
} from "@/types/feedback";

interface FeedbackModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientProfileId: string;
  requestId?: string | null;
  defaultDisplayName: string;
  defaultDisplayRole?: string;
  defaultDisplayCompany?: string;
  permissionText?: string;
  isAdminPreview?: boolean;
  onFeedbackCompleted?: () => void;
}

type ModalStep = "private_feedback" | "testimonial" | "done";

function createIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function FeedbackModal({
  open,
  onOpenChange,
  clientProfileId,
  requestId = null,
  defaultDisplayName,
  defaultDisplayRole = "",
  defaultDisplayCompany = "",
  permissionText = DEFAULT_PERMISSION_TEXT,
  isAdminPreview = false,
  onFeedbackCompleted,
}: FeedbackModalProps) {
  const [step, setStep] = useState<ModalStep>("private_feedback");

  // Step 1: Private feedback state (preserved across retries)
  const [rating, setRating] = useState<FeedbackRating | null>(null);
  const [privateComment, setPrivateComment] = useState("");
  const [wantsFollowUp, setWantsFollowUp] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Step 2: Required testimonial state (STRICTLY separate from privateComment)
  const [testimonialText, setTestimonialText] = useState("");
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [displayRole, setDisplayRole] = useState(defaultDisplayRole);
  const [displayCompany, setDisplayCompany] = useState(defaultDisplayCompany);
  const [publishPermission, setPublishPermission] = useState(false); // Always starts unchecked
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Stable idempotency keys per modal session so retries & double clicks never duplicate
  const feedbackKeyRef = useRef<string>(createIdempotencyKey("fb"));
  const testimonialKeyRef = useRef<string>(createIdempotencyKey("ts"));

  // Reset cleanly only when a fresh modal session opens after a completed session
  useEffect(() => {
    if (open && step === "done") {
      setStep("private_feedback");
      setRating(null);
      setPrivateComment("");
      setWantsFollowUp(false);
      setFeedbackError(null);
      setTestimonialText("");
      setDisplayName(defaultDisplayName);
      setDisplayRole(defaultDisplayRole);
      setDisplayCompany(defaultDisplayCompany);
      setPublishPermission(false);
      setSubmitError(null);
      feedbackKeyRef.current = createIdempotencyKey("fb");
      testimonialKeyRef.current = createIdempotencyKey("ts");
    }
  }, [open, step, defaultDisplayName, defaultDisplayRole, defaultDisplayCompany]);

  // Keep prefilled attribution synced before the user edits them
  useEffect(() => {
    if (!displayName && defaultDisplayName) setDisplayName(defaultDisplayName);
    if (!displayRole && defaultDisplayRole) setDisplayRole(defaultDisplayRole);
    if (!displayCompany && defaultDisplayCompany) setDisplayCompany(defaultDisplayCompany);
  }, [defaultDisplayName, defaultDisplayRole, defaultDisplayCompany, displayName, displayRole, displayCompany]);

  const handleContinueToTestimonial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      setFeedbackError("Please choose a rating from Very Poor to Excellent.");
      return;
    }
    if (!privateComment.trim()) {
      setFeedbackError("Please share a few words about what’s working well or what we could do better.");
      return;
    }
    setFeedbackError(null);
    setSubmitError(null);
    setStep("testimonial");
  };

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!rating) {
      setStep("private_feedback");
      setFeedbackError("Please choose a rating from Very Poor to Excellent.");
      return;
    }
    if (!privateComment.trim()) {
      setStep("private_feedback");
      setFeedbackError("Please share a few words about what’s working well or what we could do better.");
      return;
    }
    if (!testimonialText.trim()) {
      setSubmitError("Please write a short testimonial to complete your submission.");
      return;
    }
    if (!displayName.trim()) {
      setSubmitError("Please provide the display name to attribute this testimonial.");
      return;
    }
    if (isAdminPreview) {
      toast.info("Admin preview is read-only — feedback and testimonial were not submitted.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      // 1. Save private feedback (idempotent via feedbackKeyRef)
      const { data: fbData, error: fbError } = await (supabase.rpc as any)("submit_client_feedback", {
        p_client_profile_id: clientProfileId,
        p_rating: rating,
        p_comment: privateComment.trim() || null,
        p_wants_follow_up: wantsFollowUp,
        p_request_id: requestId || null,
        p_idempotency_key: feedbackKeyRef.current,
      });

      if (fbError) throw fbError;

      const submissionId: string | null = fbData?.submission?.id || null;

      // 2. Save required testimonial linked to the submission (idempotent via testimonialKeyRef)
      const { data: tsData, error: tsError } = await (supabase.rpc as any)("submit_client_testimonial", {
        p_client_profile_id: clientProfileId,
        p_testimonial_text: testimonialText.trim(),
        p_display_name: displayName.trim(),
        p_display_role: displayRole.trim() || null,
        p_display_company: displayCompany.trim() || null,
        p_publish_permission_granted: publishPermission,
        p_feedback_submission_id: submissionId,
        p_idempotency_key: testimonialKeyRef.current,
      });

      if (tsError) throw tsError;

      const testimonialId: string | null = tsData?.testimonial?.id || null;

      // 3. Notify the 3 admin emails (best-effort; never fail an already-saved submission)
      if (submissionId) {
        supabase.functions
          .invoke("send-feedback-notification", {
            body: { submissionId, testimonialId },
          })
          .then(({ error: notifyErr }) => {
            if (notifyErr) {
              console.warn("Admin feedback email notification failed:", notifyErr);
            }
          })
          .catch((notifyErr) => {
            console.warn("Admin feedback email notification error:", notifyErr);
          });
      }

      toast.success("Thank you! Your feedback and testimonial have been submitted.");
      onFeedbackCompleted?.();
      setStep("done");
    } catch (err: any) {
      console.error("Failed to submit feedback & testimonial:", err);
      // Preserve all entered fields for safe idempotent retry
      setSubmitError(
        err?.message || "We couldn't submit your feedback right now. Your text is preserved—please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && submitting) return;
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        {step === "private_feedback" && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <MessageSquareHeart className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <DialogTitle className="text-lg">Share Your Feedback</DialogTitle>
                    <Badge variant="secondary" className="text-[10px] font-medium">
                      Step 1 of 2
                    </Badge>
                  </div>
                  <DialogDescription className="text-xs flex items-center gap-1 mt-0.5">
                    <Lock className="w-3 h-3" />
                    Private feedback goes directly to the SIENVI team.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleContinueToTestimonial} className="space-y-5 pt-2">
              {feedbackError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-relaxed">
                    {feedbackError}
                  </AlertDescription>
                </Alert>
              )}

              {/* Required 5-point clearly labeled rating */}
              <div className="space-y-2.5">
                <Label className="text-sm font-semibold">
                  Overall, how has your experience with SIENVI been? <span className="text-destructive">*</span>
                </Label>
                <div
                  role="radiogroup"
                  aria-label="Overall experience with SIENVI"
                  className="grid grid-cols-5 gap-2"
                >
                  {FEEDBACK_RATING_OPTIONS.map((opt) => {
                    const selected = rating === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setRating(opt.value);
                          setFeedbackError(null);
                        }}
                        className={`flex flex-col items-center justify-center rounded-lg border px-2 py-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          selected
                            ? "border-primary bg-primary/10 text-primary shadow-xs ring-1 ring-primary"
                            : "border-border bg-card hover:bg-muted/60 text-foreground"
                        }`}
                      >
                        <span className="text-base font-bold leading-none mb-1.5">
                          {opt.value}
                        </span>
                        <span className="text-[11px] font-medium leading-tight">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Required private feedback text */}
              <div className="space-y-2">
                <Label htmlFor="private-feedback-comment" className="text-sm font-medium">
                  What’s working well, or what could we do better?{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="private-feedback-comment"
                  rows={4}
                  required
                  placeholder="Share honest feedback directly with our team..."
                  value={privateComment}
                  onChange={(e) => {
                    setPrivateComment(e.target.value);
                    setFeedbackError(null);
                  }}
                  disabled={submitting}
                  className="resize-y text-sm"
                />
              </div>

              {/* Optional follow-up checkbox */}
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3">
                <Checkbox
                  id="wants-follow-up"
                  checked={wantsFollowUp}
                  onCheckedChange={(checked) => setWantsFollowUp(checked === true)}
                  disabled={submitting}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="wants-follow-up"
                  className="text-sm font-normal leading-snug cursor-pointer"
                >
                  Would you like your account manager to follow up?
                </Label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleClose(false)}
                  disabled={submitting}
                >
                  Later
                </Button>
                <Button type="submit" disabled={!rating || !privateComment.trim()}>
                  Continue to Testimonial
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            </form>
          </>
        )}

        {step === "testimonial" && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
                  <Quote className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <DialogTitle className="text-lg">Share Your Testimonial</DialogTitle>
                    <Badge variant="secondary" className="text-[10px] font-medium">
                      Step 2 of 2 · Required
                    </Badge>
                  </div>
                  <DialogDescription className="text-xs mt-0.5">
                    Please write a short testimonial to complete your feedback submission.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleSubmitAll} className="space-y-4 pt-2">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Tell us in a few words what working with SIENVI has been like — what we helped with,
                what changed, or what stood out to you.
              </p>

              {submitError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-relaxed">
                    {submitError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="testimonial-text" className="text-sm font-medium">
                  Testimonial <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="testimonial-text"
                  rows={4}
                  required
                  placeholder="Write a few words about your experience with SIENVI..."
                  value={testimonialText}
                  onChange={(e) => {
                    setTestimonialText(e.target.value);
                    setSubmitError(null);
                  }}
                  disabled={submitting}
                  className="resize-y text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="testimonial-name" className="text-xs font-medium">
                    Display Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="testimonial-name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    disabled={submitting}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="testimonial-role" className="text-xs font-medium">
                    Role / Title
                  </Label>
                  <Input
                    id="testimonial-role"
                    value={displayRole}
                    onChange={(e) => setDisplayRole(e.target.value)}
                    placeholder="e.g., Founder"
                    disabled={submitting}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="testimonial-company" className="text-xs font-medium">
                    Company
                  </Label>
                  <Input
                    id="testimonial-company"
                    value={displayCompany}
                    onChange={(e) => setDisplayCompany(e.target.value)}
                    placeholder="Company name"
                    disabled={submitting}
                    className="h-9 text-sm"
                  />
                </div>
              </div>

              {/* Explicit unchecked publishing permission checkbox */}
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3.5">
                <Checkbox
                  id="testimonial-permission"
                  checked={publishPermission}
                  onCheckedChange={(checked) => setPublishPermission(checked === true)}
                  disabled={submitting}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="testimonial-permission"
                  className="text-xs leading-relaxed font-normal cursor-pointer text-foreground"
                >
                  “{permissionText}”
                </Label>
              </div>
              {!publishPermission && testimonialText.trim().length > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  Note: Without checking the authorization box above, your testimonial will stay private for internal review and will not be published publicly.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setSubmitError(null);
                    setStep("private_feedback");
                  }}
                  disabled={submitting}
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" />
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || !testimonialText.trim() || !displayName.trim()}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : submitError ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Retry Submission
                    </>
                  ) : (
                    "Submit Feedback & Testimonial"
                  )}
                </Button>
              </div>
            </form>
          </>
        )}

        {step === "done" && (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold">Thank You for Your Feedback!</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                We’ve received both your feedback and your testimonial. Our team will review your
                submission shortly.
              </p>
            </div>
            <div className="pt-2">
              <Button onClick={() => onOpenChange(false)}>Back to Dashboard</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

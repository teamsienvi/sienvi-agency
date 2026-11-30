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
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertCircle,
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

type ModalStep = "private_feedback" | "optional_testimonial" | "done";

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

  // Step 1: Private feedback state (preserved across submission failures)
  const [rating, setRating] = useState<FeedbackRating | null>(null);
  const [privateComment, setPrivateComment] = useState("");
  const [wantsFollowUp, setWantsFollowUp] = useState(false);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [savedSubmissionId, setSavedSubmissionId] = useState<string | null>(null);

  // Step 2: Optional testimonial state (STRICTLY separate from privateComment)
  const [testimonialText, setTestimonialText] = useState("");
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [displayRole, setDisplayRole] = useState(defaultDisplayRole);
  const [displayCompany, setDisplayCompany] = useState(defaultDisplayCompany);
  const [publishPermission, setPublishPermission] = useState(false); // Always starts unchecked
  const [submittingTestimonial, setSubmittingTestimonial] = useState(false);
  const [testimonialError, setTestimonialError] = useState<string | null>(null);
  const [submittedTestimonial, setSubmittedTestimonial] = useState(false);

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
      setSavedSubmissionId(null);
      setTestimonialText("");
      setDisplayName(defaultDisplayName);
      setDisplayRole(defaultDisplayRole);
      setDisplayCompany(defaultDisplayCompany);
      setPublishPermission(false);
      setTestimonialError(null);
      setSubmittedTestimonial(false);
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

  const handleSubmitPrivateFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingFeedback) return;
    if (!rating) {
      setFeedbackError("Please choose a rating from Very Poor to Excellent.");
      return;
    }
    if (isAdminPreview) {
      toast.info("Admin preview is read-only — feedback was not submitted.");
      return;
    }

    setSubmittingFeedback(true);
    setFeedbackError(null);

    try {
      const { data, error } = await (supabase.rpc as any)("submit_client_feedback", {
        p_client_profile_id: clientProfileId,
        p_rating: rating,
        p_comment: privateComment.trim() || null,
        p_wants_follow_up: wantsFollowUp,
        p_request_id: requestId || null,
        p_idempotency_key: feedbackKeyRef.current,
      });

      if (error) throw error;

      const submissionId = data?.submission?.id || null;
      setSavedSubmissionId(submissionId);
      // Never copy privateComment into testimonialText — ensure Step 2 starts clean & unchecked
      setTestimonialText("");
      setPublishPermission(false);
      setTestimonialError(null);
      toast.success("Your private feedback has been sent to our team.");
      onFeedbackCompleted?.();
      // Offer optional testimonial step to EVERY respondent regardless of rating
      setStep("optional_testimonial");
    } catch (err: any) {
      console.error("Failed to submit private feedback:", err);
      // Preserve entered rating, comment, and checkbox so user can retry safely
      setFeedbackError(
        err?.message || "We couldn't save your feedback right now. Your text is preserved—please try again."
      );
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleSubmitTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingTestimonial) return;

    if (!testimonialText.trim()) {
      setTestimonialError("Please enter your testimonial text, or click Skip.");
      return;
    }
    if (!displayName.trim()) {
      setTestimonialError("Please provide the display name to attribute this testimonial.");
      return;
    }
    if (isAdminPreview) {
      toast.info("Admin preview is read-only — testimonial was not submitted.");
      return;
    }

    setSubmittingTestimonial(true);
    setTestimonialError(null);

    try {
      const { error } = await (supabase.rpc as any)("submit_client_testimonial", {
        p_client_profile_id: clientProfileId,
        p_testimonial_text: testimonialText.trim(),
        p_display_name: displayName.trim(),
        p_display_role: displayRole.trim() || null,
        p_display_company: displayCompany.trim() || null,
        p_publish_permission_granted: publishPermission,
        p_feedback_submission_id: savedSubmissionId,
        p_idempotency_key: testimonialKeyRef.current,
      });

      if (error) throw error;

      setSubmittedTestimonial(true);
      toast.success("Thank you for sharing a testimonial! Our team will review it.");
      setStep("done");
    } catch (err: any) {
      console.error("Failed to submit testimonial:", err);
      // Preserve all entered fields for safe retry
      setTestimonialError(
        err?.message || "We couldn't submit your testimonial right now. Your text is preserved—please try again."
      );
    } finally {
      setSubmittingTestimonial(false);
    }
  };

  const handleSkipTestimonial = () => {
    setSubmittedTestimonial(false);
    setStep("done");
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && (submittingFeedback || submittingTestimonial)) return;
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
                  <DialogTitle className="text-lg">Share Private Feedback</DialogTitle>
                  <DialogDescription className="text-xs flex items-center gap-1 mt-0.5">
                    <Lock className="w-3 h-3" />
                    Private to the SIENVI team — never published automatically.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleSubmitPrivateFeedback} className="space-y-5 pt-2">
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

              {/* Optional private text */}
              <div className="space-y-2">
                <Label htmlFor="private-feedback-comment" className="text-sm font-medium">
                  What’s working well, or what could we do better?{" "}
                  <span className="text-muted-foreground font-normal">(Optional)</span>
                </Label>
                <Textarea
                  id="private-feedback-comment"
                  rows={4}
                  placeholder="Share honest feedback directly with our team..."
                  value={privateComment}
                  onChange={(e) => setPrivateComment(e.target.value)}
                  disabled={submittingFeedback}
                  className="resize-y text-sm"
                />
              </div>

              {/* Optional follow-up checkbox */}
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3">
                <Checkbox
                  id="wants-follow-up"
                  checked={wantsFollowUp}
                  onCheckedChange={(checked) => setWantsFollowUp(checked === true)}
                  disabled={submittingFeedback}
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
                  disabled={submittingFeedback}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingFeedback || !rating}>
                  {submittingFeedback ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : feedbackError ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Retry Sending Feedback
                    </>
                  ) : (
                    "Send Private Feedback"
                  )}
                </Button>
              </div>
            </form>
          </>
        )}

        {step === "optional_testimonial" && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
                  <Quote className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-lg">Want To Share A Testimonial?</DialogTitle>
                  <DialogDescription className="text-xs mt-0.5">
                    Your private feedback has already been saved. This step is completely optional.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleSubmitTestimonial} className="space-y-4 pt-2">
              <p className="text-sm text-muted-foreground leading-relaxed">
                If you’re open to sharing a few words about working with SIENVI, we’d appreciate it.
                You can mention what we helped with, what changed, or what stood out.
              </p>

              {testimonialError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-relaxed">
                    {testimonialError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="testimonial-text" className="text-sm font-medium">
                  Testimonial
                </Label>
                <Textarea
                  id="testimonial-text"
                  rows={4}
                  placeholder="Write a few words you'd be comfortable sharing publicly..."
                  value={testimonialText}
                  onChange={(e) => {
                    setTestimonialText(e.target.value);
                    setTestimonialError(null);
                  }}
                  disabled={submittingTestimonial}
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
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    disabled={submittingTestimonial}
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
                    disabled={submittingTestimonial}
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
                    disabled={submittingTestimonial}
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
                  disabled={submittingTestimonial}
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
                  Note: Without checking the authorization box above, your note will stay private for internal review and will not be eligible for publication.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleSkipTestimonial}
                  disabled={submittingTestimonial}
                >
                  Skip
                </Button>
                <Button type="submit" disabled={submittingTestimonial || !testimonialText.trim()}>
                  {submittingTestimonial ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : testimonialError ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Retry Testimonial
                    </>
                  ) : (
                    "Submit Testimonial"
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
                {submittedTestimonial
                  ? "We’ve received both your private feedback and your testimonial. Our team will review your testimonial before anything is published."
                  : "Your private feedback has been shared directly with the SIENVI team."}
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

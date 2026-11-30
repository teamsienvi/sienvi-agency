import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, Loader2, MessageSquareHeart, X } from "lucide-react";
import { toast } from "sonner";
import {
  ClientFeedbackRequest,
  ClientFeedbackStateResponse,
  DEFAULT_PERMISSION_TEXT,
} from "@/types/feedback";
import { FeedbackModal } from "./FeedbackModal";

interface ClientFeedbackSectionProps {
  clientProfileId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  companyName?: string | null;
  roleTitle?: string | null;
  isAdminPreview?: boolean;
  /** Controlled trigger for permanent "Give Feedback" button in dashboard header/footer */
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
}

export function ClientFeedbackSection({
  clientProfileId,
  firstName,
  lastName,
  email,
  companyName,
  roleTitle,
  isAdminPreview = false,
  externalOpen,
  onExternalOpenChange,
}: ClientFeedbackSectionProps) {
  const [activeRequest, setActiveRequest] = useState<ClientFeedbackRequest | null>(null);
  const [canSnooze, setCanSnooze] = useState(true);
  const [permissionText, setPermissionText] = useState(DEFAULT_PERMISSION_TEXT);
  const [respondingAction, setRespondingAction] = useState<"remind_later" | "no_thanks" | null>(null);
  const [internalModalOpen, setInternalModalOpen] = useState(false);
  const [modalRequestId, setModalRequestId] = useState<string | null>(null);
  const shownLoggedRef = useRef<string | null>(null);

  const modalOpen = externalOpen !== undefined ? externalOpen || internalModalOpen : internalModalOpen;

  const setModalOpen = (next: boolean) => {
    setInternalModalOpen(next);
    if (!next) {
      setModalRequestId(null);
    }
    onExternalOpenChange?.(next);
  };

  const evaluateState = useCallback(async () => {
    if (!clientProfileId) return;
    try {
      const { data, error } = await (supabase.rpc as any)("get_or_evaluate_client_feedback_state", {
        p_client_profile_id: clientProfileId,
        p_read_only: isAdminPreview,
      });
      if (error) {
        // Fail silently on dashboard if migration isn't applied yet so client portal never breaks
        console.warn("Feedback state evaluation unavailable:", error.message);
        return;
      }
      const res = data as ClientFeedbackStateResponse | null;
      if (res?.settings?.permission_text) {
        setPermissionText(res.settings.permission_text);
      }
      setActiveRequest(res?.activeRequest || null);
      setCanSnooze(res?.canSnooze ?? true);
    } catch (err) {
      console.warn("Feedback state check failed:", err);
    }
  }, [clientProfileId, isAdminPreview]);

  useEffect(() => {
    evaluateState();
  }, [evaluateState]);

  // Record that the invitation card was actually shown to the client (once per request)
  useEffect(() => {
    if (!activeRequest || isAdminPreview) return;
    if (shownLoggedRef.current === activeRequest.id) return;
    shownLoggedRef.current = activeRequest.id;

    (supabase.rpc as any)("record_feedback_invitation_shown", {
      p_request_id: activeRequest.id,
    }).catch((err: any) => {
      console.warn("Could not log invitation impression:", err);
    });
  }, [activeRequest, isAdminPreview]);

  const handleOpenFromCard = () => {
    setModalRequestId(activeRequest?.id || null);
    setInternalModalOpen(true);
  };

  const handleRespond = async (action: "remind_later" | "no_thanks") => {
    if (!activeRequest || respondingAction) return;
    if (isAdminPreview) {
      toast.info("Admin preview is read-only.");
      return;
    }

    setRespondingAction(action);
    try {
      const { error } = await (supabase.rpc as any)("respond_to_feedback_invitation", {
        p_request_id: activeRequest.id,
        p_action: action,
      });
      if (error) throw error;

      setActiveRequest(null);
      if (action === "remind_later") {
        toast.success("No problem! We'll check back in 7 days.");
      } else {
        toast.info("Got it — we've closed this request. You can still share feedback anytime.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not update feedback preference. Please try again.");
    } finally {
      setRespondingAction(null);
    }
  };

  const displayName = [firstName, lastName].filter(Boolean).join(" ").trim() || email.split("@")[0];
  const greetingName = firstName?.trim() || "there";

  return (
    <>
      {/* Non-blocking Dashboard Invitation Card */}
      {activeRequest && (
        <Card className="border-primary/25 bg-gradient-to-r from-primary/5 via-background to-background shadow-xs">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0 mt-0.5">
                  <MessageSquareHeart className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-foreground">
                    How Are We Doing?
                  </h2>
                  <p className="text-sm text-foreground/90 leading-relaxed max-w-2xl">
                    Hey {greetingName}! 😊 We’d love to hear how your experience with SIENVI has been.
                    What’s working well, and what could we do better?
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Your feedback goes privately to our team. Sharing a public testimonial is completely optional.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-4 sm:pl-12">
              <Button size="sm" onClick={handleOpenFromCard} disabled={respondingAction !== null}>
                Share Feedback
              </Button>
              {canSnooze && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRespond("remind_later")}
                  disabled={respondingAction !== null}
                  className="gap-1.5"
                >
                  {respondingAction === "remind_later" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  Remind Me Later
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleRespond("no_thanks")}
                disabled={respondingAction !== null}
                className="text-muted-foreground hover:text-foreground gap-1"
              >
                {respondingAction === "no_thanks" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <X className="w-3.5 h-3.5" />
                )}
                No Thanks
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Two-step Private Feedback -> Optional Testimonial Modal */}
      <FeedbackModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        clientProfileId={clientProfileId}
        requestId={modalRequestId || (externalOpen ? null : activeRequest?.id || null)}
        defaultDisplayName={displayName}
        defaultDisplayRole={roleTitle || ""}
        defaultDisplayCompany={companyName || ""}
        permissionText={permissionText}
        isAdminPreview={isAdminPreview}
        onFeedbackCompleted={() => {
          setActiveRequest(null);
        }}
      />
    </>
  );
}

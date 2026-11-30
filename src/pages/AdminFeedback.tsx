import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MessageSquareHeart,
  PauseCircle,
  PlayCircle,
  Quote,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  ClientFeedbackRequest,
  ClientFeedbackSubmission,
  ClientTestimonial,
  FeedbackAutomationSettings,
  FollowUpStatus,
  TESTIMONIAL_STATUS_META,
  TestimonialStatus,
} from "@/types/feedback";

interface AdminClientRow {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  account_status: string | null;
  subscription_status: string | null;
  contract_details: any;
  feedback_paused: boolean;
  feedback_cooldown_until: string | null;
  is_primary_feedback_contact: boolean;
  account_manager_name: string | null;
  account_manager_email: string | null;
  created_at: string;
}

const FOLLOW_UP_OPTIONS: { value: FollowUpStatus; label: string }[] = [
  { value: "not_needed", label: "Not Needed" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getClientDisplayName(c?: AdminClientRow): string {
  if (!c) return "Unknown Client";
  const full = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
  const company = c.contract_details?.clientTradeName || c.contract_details?.clientLegalName;
  if (company && full) return `${company} (${full})`;
  return company || full || c.email;
}

export default function AdminFeedback() {
  const navigate = useNavigate();
  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [clients, setClients] = useState<AdminClientRow[]>([]);
  const [requests, setRequests] = useState<ClientFeedbackRequest[]>([]);
  const [submissions, setSubmissions] = useState<ClientFeedbackSubmission[]>([]);
  const [testimonials, setTestimonials] = useState<ClientTestimonial[]>([]);
  const [settings, setSettings] = useState<FeedbackAutomationSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [followUpFilter, setFollowUpFilter] = useState<string>("all");
  const [testimonialFilter, setTestimonialFilter] = useState<string>("all");

  // Inline editing state for feedback follow-up
  const [amDrafts, setAmDrafts] = useState<Record<string, string>>({});
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [savingSubmissionId, setSavingSubmissionId] = useState<string | null>(null);

  // Testimonial update state
  const [updatingTestimonialId, setUpdatingTestimonialId] = useState<string | null>(null);
  const [testimonialNotesDrafts, setTestimonialNotesDrafts] = useState<Record<string, string>>({});

  // Milestone trigger dialog
  const [milestoneTarget, setMilestoneTarget] = useState<AdminClientRow | null>(null);
  const [milestoneLabel, setMilestoneLabel] = useState("Project Accepted");
  const [triggeringMilestone, setTriggeringMilestone] = useState(false);

  // Per-client row save state
  const [savingClientId, setSavingClientId] = useState<string | null>(null);
  const [clientAmDrafts, setClientAmDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    async function verifyAdmin() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/admin");
        return;
      }
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (!roleData) {
        await supabase.auth.signOut();
        navigate("/admin");
        return;
      }
      setAuthChecking(false);
    }
    verifyAdmin();
  }, [navigate]);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [clientsRes, reqRes, subRes, testRes, setRes] = await Promise.all([
        (supabase.from as any)("client_profiles")
          .select(
            "id, email, first_name, last_name, account_status, subscription_status, contract_details, feedback_paused, feedback_cooldown_until, is_primary_feedback_contact, account_manager_name, account_manager_email, created_at"
          )
          .eq("role", "client")
          .order("created_at", { ascending: false }),
        (supabase.from as any)("client_feedback_requests")
          .select("*")
          .order("created_at", { ascending: false }),
        (supabase.from as any)("client_feedback_submissions")
          .select("*")
          .order("created_at", { ascending: false }),
        (supabase.from as any)("client_testimonials")
          .select("*")
          .order("created_at", { ascending: false }),
        (supabase.from as any)("feedback_automation_settings")
          .select("*")
          .eq("id", "default")
          .maybeSingle(),
      ]);

      if (clientsRes.error) throw clientsRes.error;
      if (reqRes.error) throw reqRes.error;
      if (subRes.error) throw subRes.error;
      if (testRes.error) throw testRes.error;
      if (setRes.error) throw setRes.error;

      const loadedClients: AdminClientRow[] = clientsRes.data || [];
      const loadedSubs: ClientFeedbackSubmission[] = subRes.data || [];
      const loadedTests: ClientTestimonial[] = testRes.data || [];

      setClients(loadedClients);
      setRequests(reqRes.data || []);
      setSubmissions(loadedSubs);
      setTestimonials(loadedTests);
      if (setRes.data) setSettings(setRes.data);

      const nextAm: Record<string, string> = {};
      const nextNotes: Record<string, string> = {};
      for (const s of loadedSubs) {
        nextAm[s.id] = s.assigned_account_manager || "";
        nextNotes[s.id] = s.follow_up_notes || "";
      }
      setAmDrafts(nextAm);
      setNotesDrafts(nextNotes);

      const nextTestNotes: Record<string, string> = {};
      for (const t of loadedTests) {
        nextTestNotes[t.id] = t.admin_notes || "";
      }
      setTestimonialNotesDrafts(nextTestNotes);

      const nextClientAm: Record<string, string> = {};
      for (const c of loadedClients) {
        nextClientAm[c.id] = c.account_manager_name || "";
      }
      setClientAmDrafts(nextClientAm);
    } catch (err: any) {
      console.error("Error loading feedback & testimonials:", err);
      toast.error(err?.message || "Failed to load feedback & testimonials data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authChecking) {
      loadAll();
    }
  }, [authChecking, loadAll]);

  const clientMap = useMemo(() => {
    const map = new Map<string, AdminClientRow>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  const openRequestByClient = useMemo(() => {
    const map = new Map<string, ClientFeedbackRequest>();
    for (const r of requests) {
      if (["pending", "shown", "snoozed"].includes(r.status) && !map.has(r.client_profile_id)) {
        map.set(r.client_profile_id, r);
      }
    }
    return map;
  }, [requests]);

  // Funnel reporting metrics (explicitly distinguishing shown, feedback, testimonials, approved)
  const metrics = useMemo(() => {
    const invitationsShown = requests.filter((r) => Boolean(r.first_shown_at)).length;
    const feedbackSubmitted = submissions.length;
    const testimonialsSubmitted = testimonials.length;
    const testimonialsApproved = testimonials.filter((t) =>
      ["approved_for_use", "published"].includes(t.status)
    ).length;
    const testimonialsPublished = testimonials.filter((t) => t.status === "published").length;
    const attentionOpen = submissions.filter(
      (s) => s.needs_attention && s.follow_up_status !== "resolved"
    ).length;

    return {
      invitationsShown,
      feedbackSubmitted,
      testimonialsSubmitted,
      testimonialsApproved,
      testimonialsPublished,
      attentionOpen,
    };
  }, [requests, submissions, testimonials]);

  const matchesSearchAndDate = useCallback(
    (clientProfileId: string, createdAt: string, extraText = "") => {
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const client = clientMap.get(clientProfileId);
        const hay = `${getClientDisplayName(client)} ${client?.email || ""} ${extraText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dateFrom) {
        const fromTs = new Date(`${dateFrom}T00:00:00`).getTime();
        if (new Date(createdAt).getTime() < fromTs) return false;
      }
      if (dateTo) {
        const toTs = new Date(`${dateTo}T23:59:59.999`).getTime();
        if (new Date(createdAt).getTime() > toTs) return false;
      }
      return true;
    },
    [searchQuery, dateFrom, dateTo, clientMap]
  );

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (flaggedOnly && !s.needs_attention) return false;
      if (followUpFilter !== "all" && s.follow_up_status !== followUpFilter) return false;
      return matchesSearchAndDate(
        s.client_profile_id,
        s.created_at,
        `${s.respondent_name || ""} ${s.respondent_email || ""} ${s.comment || ""} ${s.assigned_account_manager || ""}`
      );
    });
  }, [submissions, flaggedOnly, followUpFilter, matchesSearchAndDate]);

  const filteredTestimonials = useMemo(() => {
    return testimonials.filter((t) => {
      if (testimonialFilter !== "all" && t.status !== testimonialFilter) return false;
      return matchesSearchAndDate(
        t.client_profile_id,
        t.created_at,
        `${t.display_name} ${t.display_company || ""} ${t.display_role || ""} ${t.testimonial_text}`
      );
    });
  }, [testimonials, testimonialFilter, matchesSearchAndDate]);

  const handleUpdateSubmission = async (
    sub: ClientFeedbackSubmission,
    overrideStatus?: FollowUpStatus
  ) => {
    setSavingSubmissionId(sub.id);
    try {
      const nextStatus = overrideStatus ?? sub.follow_up_status;
      const { error } = await (supabase.from as any)("client_feedback_submissions")
        .update({
          assigned_account_manager: amDrafts[sub.id]?.trim() || null,
          follow_up_notes: notesDrafts[sub.id]?.trim() || null,
          follow_up_status: nextStatus,
          follow_up_completed_at: nextStatus === "resolved" ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", sub.id);

      if (error) throw error;
      toast.success("Follow-up details updated");
      await loadAll(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update follow-up");
    } finally {
      setSavingSubmissionId(null);
    }
  };

  const handleUpdateTestimonialStatus = async (
    item: ClientTestimonial,
    nextStatus: TestimonialStatus
  ) => {
    // Guard: Publishing or approving requires recorded permission
    if (
      ["approved_for_use", "published"].includes(nextStatus) &&
      (!item.publish_permission_granted || !item.permission_granted_at)
    ) {
      toast.error("Cannot approve or publish without recorded client publishing permission.");
      return;
    }

    setUpdatingTestimonialId(item.id);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const nowIso = new Date().toISOString();
      const payload: Record<string, any> = {
        status: nextStatus,
        admin_notes: testimonialNotesDrafts[item.id]?.trim() || null,
        reviewed_by: user?.id || null,
        reviewed_at: nowIso,
        updated_at: nowIso,
      };
      if (nextStatus === "published") {
        payload.published_at = item.published_at || nowIso;
      } else if (nextStatus === "permission_withdrawn" || nextStatus === "declined") {
        payload.published_at = null;
      }

      const { error } = await (supabase.from as any)("client_testimonials")
        .update(payload)
        .eq("id", item.id);

      if (error) throw error;
      toast.success(`Testimonial marked as ${TESTIMONIAL_STATUS_META[nextStatus].label}`);
      await loadAll(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update testimonial status");
    } finally {
      setUpdatingTestimonialId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await (supabase.from as any)("feedback_automation_settings")
        .update({
          automation_enabled: settings.automation_enabled,
          initial_trigger_days: Number(settings.initial_trigger_days) || 30,
          post_submit_cooldown_days: Number(settings.post_submit_cooldown_days) || 90,
          snooze_days: Number(settings.snooze_days) || 7,
          decline_cooldown_days: Number(settings.decline_cooldown_days) || 90,
          permission_text: settings.permission_text.trim(),
          permission_version: settings.permission_version.trim() || "v1.0",
          updated_by: user?.id || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", "default");

      if (error) throw error;
      toast.success("Feedback automation settings saved");
      await loadAll(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleClientPause = async (client: AdminClientRow) => {
    setSavingClientId(client.id);
    try {
      const nextPaused = !client.feedback_paused;
      const { error } = await (supabase.from as any)("client_profiles")
        .update({
          feedback_paused: nextPaused,
          feedback_paused_at: nextPaused ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", client.id);

      if (error) throw error;
      toast.success(
        nextPaused
          ? `Paused feedback requests for ${getClientDisplayName(client)}`
          : `Resumed feedback requests for ${getClientDisplayName(client)}`
      );
      await loadAll(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update pause state");
    } finally {
      setSavingClientId(null);
    }
  };

  const handleSaveClientFeedbackMeta = async (
    client: AdminClientRow,
    overridePrimary?: boolean
  ) => {
    setSavingClientId(client.id);
    try {
      const { error } = await (supabase.from as any)("client_profiles")
        .update({
          account_manager_name: clientAmDrafts[client.id]?.trim() || null,
          is_primary_feedback_contact:
            overridePrimary !== undefined ? overridePrimary : client.is_primary_feedback_contact,
          updated_at: new Date().toISOString(),
        })
        .eq("id", client.id);
      if (error) throw error;
      toast.success("Client feedback settings updated");
      await loadAll(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update client settings");
    } finally {
      setSavingClientId(null);
    }
  };

  const handleTriggerMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!milestoneTarget) return;
    setTriggeringMilestone(true);
    try {
      const { data, error } = await (supabase.rpc as any)("admin_trigger_milestone_feedback", {
        p_client_profile_id: milestoneTarget.id,
        p_milestone_label: milestoneLabel.trim() || "Project Milestone Completed",
      });
      if (error) throw error;
      if (data?.created) {
        toast.success(data.message || "Milestone feedback invitation queued");
        setMilestoneTarget(null);
        await loadAll(true);
      } else {
        toast.warning(data?.message || "Request was not created due to cooldown or existing request.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to trigger milestone request");
    } finally {
      setTriggeringMilestone(false);
    }
  };

  if (authChecking || loading) {
    return (
      <AdminShell
        title="Client Feedback & Testimonials"
        description="Private feedback queue, follow-up ownership, testimonial approvals, and automation controls"
      >
        <div className="flex flex-col items-center justify-center min-h-[45vh]">
          <Loader2 className="w-7 h-7 animate-spin text-primary mb-3" />
          <p className="text-sm text-muted-foreground">Loading feedback &amp; testimonials queue...</p>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Client Feedback & Testimonials"
      description="Private client feedback, account manager follow-ups, explicit-permission testimonial approvals, and trigger settings"
      breadcrumbs={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Feedback & Testimonials" },
      ]}
      actions={
        <div className="flex items-center gap-2">
          {settings && !settings.automation_enabled && (
            <Badge variant="outline" className="bg-amber-500/15 text-amber-700 border-amber-500/30 gap-1">
              <PauseCircle className="w-3.5 h-3.5" />
              Automation Globally Paused
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadAll(true)}
            disabled={refreshing}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      }
    >
      <div className="space-y-6 pb-12">
        {/* Reporting Funnel KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Invitations Shown</span>
                <Eye className="w-4 h-4 text-slate-400" />
              </div>
              <p className="text-2xl font-bold mt-1">{metrics.invitationsShown}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {requests.length} total requests created
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Feedback Submitted</span>
                <MessageSquareHeart className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-bold mt-1">{metrics.feedbackSubmitted}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {metrics.invitationsShown > 0
                  ? `${Math.round((metrics.feedbackSubmitted / metrics.invitationsShown) * 100)}% of shown`
                  : "Includes voluntary links"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Testimonials Submitted</span>
                <Quote className="w-4 h-4 text-blue-500" />
              </div>
              <p className="text-2xl font-bold mt-1">{metrics.testimonialsSubmitted}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Optional step completions
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Testimonials Approved</span>
                <Sparkles className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-bold mt-1">{metrics.testimonialsApproved}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {metrics.testimonialsPublished} published live
              </p>
            </CardContent>
          </Card>

          <Card className={metrics.attentionOpen > 0 ? "border-red-500/40 bg-red-500/5" : ""}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Needs Attention</span>
                <AlertTriangle
                  className={`w-4 h-4 ${metrics.attentionOpen > 0 ? "text-red-500" : "text-slate-400"}`}
                />
              </div>
              <p className="text-2xl font-bold mt-1">{metrics.attentionOpen}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Low ratings (≤3) or follow-ups
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Shared Filter Bar */}
        <Card>
          <CardContent className="p-4 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px] space-y-1">
              <Label className="text-xs text-muted-foreground">Search Client / Text</Label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Client name, company, email, keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-8 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">From Date</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-8 text-xs w-36"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">To Date</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-8 text-xs w-36"
              />
            </div>
            {(searchQuery || dateFrom || dateTo) && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  setSearchQuery("");
                  setDateFrom("");
                  setDateTo("");
                }}
              >
                Clear
              </Button>
            )}
          </CardContent>
        </Card>

        <Tabs defaultValue="feedback" className="space-y-4">
          <TabsList>
            <TabsTrigger value="feedback" className="gap-1.5">
              <MessageSquareHeart className="w-4 h-4" />
              Private Feedback ({submissions.length})
            </TabsTrigger>
            <TabsTrigger value="testimonials" className="gap-1.5">
              <Quote className="w-4 h-4" />
              Testimonials Queue ({testimonials.length})
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5">
              <Settings2 className="w-4 h-4" />
              Automation &amp; Accounts
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: PRIVATE FEEDBACK */}
          <TabsContent value="feedback" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Switch
                    id="flagged-only"
                    checked={flaggedOnly}
                    onCheckedChange={setFlaggedOnly}
                  />
                  <Label htmlFor="flagged-only" className="text-xs font-medium cursor-pointer">
                    Flagged for attention only (rating ≤ 3 or follow-up requested)
                  </Label>
                </div>
              </div>
              <Select value={followUpFilter} onValueChange={setFollowUpFilter}>
                <SelectTrigger className="w-44 h-8 text-xs">
                  <SelectValue placeholder="Filter follow-up" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Follow-Up Statuses</SelectItem>
                  {FOLLOW_UP_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filteredSubmissions.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  No private feedback submissions match the current filters.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredSubmissions.map((sub) => {
                  const client = clientMap.get(sub.client_profile_id);
                  const isLow = sub.rating <= 3;
                  return (
                    <Card
                      key={sub.id}
                      className={
                        sub.needs_attention && sub.follow_up_status !== "resolved"
                          ? "border-red-500/40"
                          : ""
                      }
                    >
                      <CardContent className="p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm">
                                {getClientDisplayName(client)}
                              </span>
                              <Badge
                                variant="outline"
                                className={
                                  isLow
                                    ? "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30"
                                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                }
                              >
                                {sub.rating}/5 · {sub.rating_label}
                              </Badge>
                              {sub.wants_follow_up && (
                                <Badge className="bg-amber-600 text-white text-[11px]">
                                  Follow-Up Requested
                                </Badge>
                              )}
                              {sub.needs_attention && sub.follow_up_status !== "resolved" && (
                                <Badge variant="destructive" className="text-[11px] gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  Needs Attention
                                </Badge>
                              )}
                              <Badge variant="secondary" className="text-[11px] capitalize">
                                {sub.source.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Respondent: {sub.respondent_name || "—"} ({sub.respondent_email || client?.email}) ·{" "}
                              {formatDateTime(sub.created_at)}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-lg bg-muted/40 border border-border p-3.5 text-sm leading-relaxed">
                          {sub.comment ? (
                            <p className="whitespace-pre-wrap">{sub.comment}</p>
                          ) : (
                            <span className="text-muted-foreground italic">
                              No additional private comments entered.
                            </span>
                          )}
                        </div>

                        {/* Account Manager Assignment & Follow-Up Controls */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-1">
                          <div className="md:col-span-3 space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              Assigned Account Manager
                            </Label>
                            <Input
                              placeholder="e.g., Lance / Scott / Iris"
                              value={amDrafts[sub.id] ?? ""}
                              onChange={(e) =>
                                setAmDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="md:col-span-3 space-y-1">
                            <Label className="text-xs text-muted-foreground">Follow-Up Status</Label>
                            <Select
                              value={sub.follow_up_status}
                              onValueChange={(val) =>
                                handleUpdateSubmission(sub, val as FollowUpStatus)
                              }
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {FOLLOW_UP_OPTIONS.map((o) => (
                                  <SelectItem key={o.value} value={o.value}>
                                    {o.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="md:col-span-4 space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              Internal Follow-Up Notes
                            </Label>
                            <Input
                              placeholder="Logged outreach or resolution notes..."
                              value={notesDrafts[sub.id] ?? ""}
                              onChange={(e) =>
                                setNotesDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="md:col-span-2 flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleUpdateSubmission(sub)}
                              disabled={savingSubmissionId === sub.id}
                              className="h-8 text-xs gap-1.5 w-full"
                            >
                              {savingSubmissionId === sub.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              Save
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: TESTIMONIALS REVIEW QUEUE */}
          <TabsContent value="testimonials" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Testimonials never auto-publish. Approval &amp; publishing require recorded client authorization. Substantive rewrites require client approval.
              </p>
              <Select value={testimonialFilter} onValueChange={setTestimonialFilter}>
                <SelectTrigger className="w-48 h-8 text-xs">
                  <SelectValue placeholder="Filter status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {(Object.keys(TESTIMONIAL_STATUS_META) as TestimonialStatus[]).map((st) => (
                    <SelectItem key={st} value={st}>
                      {TESTIMONIAL_STATUS_META[st].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filteredTestimonials.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  No testimonials match the current filters.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredTestimonials.map((item) => {
                  const client = clientMap.get(item.client_profile_id);
                  const meta = TESTIMONIAL_STATUS_META[item.status];
                  const canApproveOrPublish =
                    item.publish_permission_granted && Boolean(item.permission_granted_at);
                  const busy = updatingTestimonialId === item.id;

                  return (
                    <Card key={item.id}>
                      <CardContent className="p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm">
                                {item.display_name}
                                {item.display_role ? ` — ${item.display_role}` : ""}
                                {item.display_company ? `, ${item.display_company}` : ""}
                              </span>
                              <Badge variant="outline" className={meta.className}>
                                {meta.label}
                              </Badge>
                              {canApproveOrPublish ? (
                                <Badge
                                  variant="outline"
                                  className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[11px]"
                                >
                                  <ShieldCheck className="w-3 h-3" />
                                  Permission Granted ({item.permission_version})
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30 gap-1 text-[11px]"
                                >
                                  <ShieldAlert className="w-3 h-3" />
                                  No Publishing Permission
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Account: {getClientDisplayName(client)} · Respondent:{" "}
                              {item.respondent_name || "—"} ({item.respondent_email || client?.email}) ·{" "}
                              Submitted: {formatDateTime(item.created_at)}
                            </p>
                          </div>
                        </div>

                        {/* Verbatim submitted testimonial text */}
                        <blockquote className="rounded-lg bg-muted/40 border-l-4 border-primary/50 p-4 text-sm leading-relaxed whitespace-pre-wrap">
                          “{item.testimonial_text}”
                        </blockquote>

                        {/* Recorded permission wording & audit metadata */}
                        <div className="rounded-md bg-muted/25 border border-border px-3.5 py-2.5 text-[11px] text-muted-foreground space-y-1">
                          <div>
                            <strong className="text-foreground">Permission Wording ({item.permission_version}):</strong>{" "}
                            “{item.permission_wording}”
                          </div>
                          <div>
                            <strong className="text-foreground">Authorization Timestamp:</strong>{" "}
                            {item.permission_granted_at
                              ? formatDateTime(item.permission_granted_at)
                              : "Not authorized for publication"}
                            {item.published_at && (
                              <>
                                {" · "}
                                <strong className="text-foreground">Published:</strong>{" "}
                                {formatDateTime(item.published_at)}
                              </>
                            )}
                          </div>
                        </div>

                        {/* Admin notes & workflow status actions */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
                          <Input
                            placeholder="Internal review notes (e.g., approval context, rewrite sign-off)..."
                            value={testimonialNotesDrafts[item.id] ?? ""}
                            onChange={(e) =>
                              setTestimonialNotesDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="h-8 text-xs md:max-w-md"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="sm"
                              variant={item.status === "approved_for_use" ? "default" : "outline"}
                              disabled={busy || !canApproveOrPublish}
                              onClick={() => handleUpdateTestimonialStatus(item, "approved_for_use")}
                              className="h-8 text-xs"
                              title={
                                !canApproveOrPublish
                                  ? "Client did not grant publishing permission"
                                  : "Approve for marketing & website use"
                              }
                            >
                              Approve For Use
                            </Button>
                            <Button
                              size="sm"
                              variant={item.status === "published" ? "default" : "outline"}
                              disabled={busy || !canApproveOrPublish}
                              onClick={() => handleUpdateTestimonialStatus(item, "published")}
                              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                              title={
                                !canApproveOrPublish
                                  ? "Client did not grant publishing permission"
                                  : "Publish to SIENVI landing page"
                              }
                            >
                              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                              Publish Live
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => handleUpdateTestimonialStatus(item, "declined")}
                              className="h-8 text-xs"
                            >
                              Decline
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                handleUpdateTestimonialStatus(item, "permission_withdrawn")
                              }
                              className="h-8 text-xs text-destructive hover:text-destructive"
                            >
                              Permission Withdrawn
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: GLOBAL SETTINGS & PER-CLIENT CONTROLS */}
          <TabsContent value="settings" className="space-y-6">
            {settings && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Global Feedback Automation Settings</CardTitle>
                  <CardDescription className="text-xs">
                    Configure trigger timing, cooldown windows, and testimonial permission wording. Disabling automation globally pauses all new automatic and milestone invitations.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveSettings} className="space-y-5">
                    <div className="flex items-center justify-between rounded-lg border border-border p-3.5 bg-muted/30">
                      <div>
                        <p className="text-sm font-medium">Global Feedback Automation</p>
                        <p className="text-xs text-muted-foreground">
                          Turn off to disable automatic 30/90-day invitations and milestone triggers across all accounts.
                        </p>
                      </div>
                      <Switch
                        checked={settings.automation_enabled}
                        onCheckedChange={(checked) =>
                          setSettings({ ...settings, automation_enabled: checked })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs">First Invitation (Days Active)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={365}
                          value={settings.initial_trigger_days}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              initial_trigger_days: parseInt(e.target.value, 10) || 30,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Post-Submit Cooldown (Days)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={365}
                          value={settings.post_submit_cooldown_days}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              post_submit_cooldown_days: parseInt(e.target.value, 10) || 90,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">“Remind Me Later” Snooze (Days)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={60}
                          value={settings.snooze_days}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              snooze_days: parseInt(e.target.value, 10) || 7,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">“No Thanks” Cooldown (Days)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={365}
                          value={settings.decline_cooldown_days}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              decline_cooldown_days: parseInt(e.target.value, 10) || 90,
                            })
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-3 space-y-1.5">
                        <Label className="text-xs">Testimonial Authorization Checkbox Wording</Label>
                        <Textarea
                          rows={2}
                          value={settings.permission_text}
                          onChange={(e) =>
                            setSettings({ ...settings, permission_text: e.target.value })
                          }
                          className="text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Permission Version</Label>
                        <Input
                          value={settings.permission_version}
                          onChange={(e) =>
                            setSettings({ ...settings, permission_version: e.target.value })
                          }
                          placeholder="v1.0"
                          className="h-9 text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button type="submit" size="sm" disabled={savingSettings} className="gap-1.5">
                        {savingSettings ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save Automation Settings
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Per-Account Controls & Milestone Trigger Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Per-Account Feedback Controls &amp; Milestone Triggers</CardTitle>
                <CardDescription className="text-xs">
                  Pause requests per account, assign the primary feedback contact and account manager, or trigger a milestone request (subject to shared cooldowns).
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-y border-border text-muted-foreground">
                    <tr>
                      <th className="text-left font-medium px-4 py-2.5">Client</th>
                      <th className="text-left font-medium px-3 py-2.5">Primary Contact</th>
                      <th className="text-left font-medium px-3 py-2.5">Account Manager</th>
                      <th className="text-left font-medium px-3 py-2.5">Cooldown / Open Request</th>
                      <th className="text-right font-medium px-4 py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {clients
                      .filter((c) => matchesSearchAndDate(c.id, c.created_at))
                      .map((client) => {
                        const openReq = openRequestByClient.get(client.id);
                        const inCooldown =
                          client.feedback_cooldown_until &&
                          new Date(client.feedback_cooldown_until).getTime() > Date.now();
                        const busy = savingClientId === client.id;

                        return (
                          <tr key={client.id} className="hover:bg-muted/20">
                            <td className="px-4 py-3">
                              <div className="font-medium text-foreground">
                                {getClientDisplayName(client)}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {client.email}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Button
                                size="sm"
                                variant={client.is_primary_feedback_contact ? "secondary" : "ghost"}
                                disabled={busy}
                                onClick={() =>
                                  handleSaveClientFeedbackMeta(
                                    client,
                                    !client.is_primary_feedback_contact
                                  )
                                }
                                className="h-7 text-[11px] gap-1"
                              >
                                <UserCheck className="w-3 h-3" />
                                {client.is_primary_feedback_contact ? "Primary" : "Secondary"}
                              </Button>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-1.5">
                                <Input
                                  placeholder="Assign AM"
                                  value={clientAmDrafts[client.id] ?? ""}
                                  onChange={(e) =>
                                    setClientAmDrafts((prev) => ({
                                      ...prev,
                                      [client.id]: e.target.value,
                                    }))
                                  }
                                  className="h-7 text-xs w-32"
                                />
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  disabled={busy}
                                  onClick={() => handleSaveClientFeedbackMeta(client)}
                                  title="Save account manager"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </td>
                            <td className="px-3 py-3 space-y-1">
                              {client.feedback_paused && (
                                <Badge
                                  variant="outline"
                                  className="bg-amber-500/15 text-amber-700 border-amber-500/30 text-[10px]"
                                >
                                  Paused
                                </Badge>
                              )}
                              {openReq && (
                                <Badge
                                  variant="outline"
                                  className="bg-blue-500/10 text-blue-700 border-blue-500/30 text-[10px] ml-1"
                                >
                                  {openReq.status === "snoozed"
                                    ? `Snoozed until ${formatDateShort(openReq.remind_at)}`
                                    : `Open (${openReq.trigger_type})`}
                                </Badge>
                              )}
                              {inCooldown ? (
                                <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  Cooldown until {formatDateShort(client.feedback_cooldown_until)}
                                </div>
                              ) : (
                                !openReq &&
                                !client.feedback_paused && (
                                  <span className="text-[11px] text-emerald-600">Eligible</span>
                                )
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => handleToggleClientPause(client)}
                                  className="h-7 text-[11px] gap-1"
                                >
                                  {client.feedback_paused ? (
                                    <>
                                      <PlayCircle className="w-3 h-3" />
                                      Resume
                                    </>
                                  ) : (
                                    <>
                                      <PauseCircle className="w-3 h-3" />
                                      Pause
                                    </>
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="default"
                                  disabled={
                                    busy ||
                                    client.feedback_paused ||
                                    !client.is_primary_feedback_contact ||
                                    Boolean(inCooldown) ||
                                    Boolean(openReq) ||
                                    !settings?.automation_enabled
                                  }
                                  onClick={() => {
                                    setMilestoneTarget(client);
                                    setMilestoneLabel("Project Accepted / Results Review");
                                  }}
                                  className="h-7 text-[11px] gap-1"
                                >
                                  <Send className="w-3 h-3" />
                                  Milestone Ask
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Milestone Trigger Modal */}
      <Dialog open={Boolean(milestoneTarget)} onOpenChange={(o) => !o && setMilestoneTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Trigger Milestone Feedback Request</DialogTitle>
            <DialogDescription className="text-xs">
              Queue a non-blocking feedback invitation card on{" "}
              <strong>{milestoneTarget ? getClientDisplayName(milestoneTarget) : ""}</strong>’s
              dashboard. Shared cooldowns and duplicate protections apply automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTriggerMilestone} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="milestone-label" className="text-xs font-medium">
                Milestone Context (Internal Label)
              </Label>
              <Input
                id="milestone-label"
                value={milestoneLabel}
                onChange={(e) => setMilestoneLabel(e.target.value)}
                placeholder="e.g., Project Accepted, Q4 Results Review Completed"
                className="h-9 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMilestoneTarget(null)}
                disabled={triggeringMilestone}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={triggeringMilestone} className="gap-1.5">
                {triggeringMilestone ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Queue Invitation
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

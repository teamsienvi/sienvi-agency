import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { WebhookHealthPanel } from "@/components/admin/WebhookHealthPanel";
import { useExecutiveMetrics } from "@/hooks/use-executive-metrics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileSpreadsheet,
  History,
  Loader2,
  Mail,
  MessageSquareHeart,
  Printer,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

interface OpsClientRow {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  plan: string | null;
  account_status: string | null;
  subscription_status: string | null;
  contract_status: string | null;
  contract_signed_at: string | null;
  contract_signature: string | null;
  onboarding_status: string | null;
  onboarding_completed_at: string | null;
  custom_price: number | null;
  selected_services: string[] | null;
  contract_details: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

interface OpsSubscriptionRow {
  id: string;
  client_profile_id: string;
  label: string | null;
  plan: string | null;
  monthly_amount: number | null;
  billing_day: number | null;
  subscription_status: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  contract_status: string | null;
  created_at: string;
}

interface OpsOneTimePaymentRow {
  id: string;
  client_profile_id: string;
  service_id: string | null;
  description: string | null;
  amount: number | null;
  currency: string | null;
  status: string | null;
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
}

interface OpsAuditLogRow {
  id: string;
  admin_user_id: string;
  admin_email: string | null;
  action: string;
  target_client_id: string | null;
  metadata: Record<string, any> | null;
  details: string | null;
  created_at: string;
}

interface OpsFeedbackSettings {
  automation_enabled: boolean;
  initial_trigger_days: number;
  post_submit_cooldown_days: number;
  snooze_days: number;
  decline_cooldown_days: number;
}

const SERVICE_LABELS: Record<string, string> = {
  "social-media-suite": "Social Media Suite",
  "custom-website": "Custom Website Development",
  "seo-aeo": "SEO / AEO Package",
  "custom-lms": "Custom LMS Package",
  "custom-ai-assistant": "Custom AI Assistant",
  "amazon-design": "Amazon Design Package",
  "advertising-package": "Advertising Package",
  "ecommerce-operations": "E-Commerce Operations",
  "channel-amazon": "Amazon Ads",
  "channel-google": "Google Ads",
  "channel-meta": "Meta Ads",
  "channel-tiktok": "TikTok Ads",
  "channel-youtube": "YouTube Ads",
  "channel-reddit": "Reddit Ads",
  "channel-linkedin": "LinkedIn Ads",
};

function csvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getClientName(c?: OpsClientRow | null): string {
  if (!c) return "Unknown Client";
  const full = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
  return full || c.email;
}

export default function AdminOperations() {
  const navigate = useNavigate();
  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: execMetrics,
    refresh: refreshExecMetrics,
    refreshing: execRefreshing,
  } = useExecutiveMetrics();

  const [clients, setClients] = useState<OpsClientRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<OpsSubscriptionRow[]>([]);
  const [oneTimePayments, setOneTimePayments] = useState<OpsOneTimePaymentRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<OpsAuditLogRow[]>([]);
  const [feedbackSubmissions, setFeedbackSubmissions] = useState<any[]>([]);
  const [testimonials, setTestimonials] = useState<any[]>([]);
  const [openFeedbackRequests, setOpenFeedbackRequests] = useState<number>(0);
  const [feedbackSettings, setFeedbackSettings] = useState<OpsFeedbackSettings | null>(null);

  const [auditSearch, setAuditSearch] = useState("");
  const [pipelineSearch, setPipelineSearch] = useState("");

  const fetchOpsData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [
        clientsRes,
        subsRes,
        otpRes,
        auditRes,
        fbSubRes,
        tsRes,
        fbReqRes,
        fbSettingsRes,
      ] = await Promise.all([
        supabase
          .from("client_profiles")
          .select(
            "id, email, first_name, last_name, plan, account_status, subscription_status, contract_status, contract_signed_at, contract_signature, onboarding_status, onboarding_completed_at, custom_price, selected_services, contract_details, created_at, updated_at"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("client_subscriptions")
          .select(
            "id, client_profile_id, label, plan, monthly_amount, billing_day, subscription_status, stripe_subscription_id, stripe_customer_id, contract_status, created_at"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("client_one_time_payments")
          .select("id, client_profile_id, service_id, description, amount, currency, status, due_date, paid_at, created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("admin_audit_logs")
          .select("id, admin_user_id, admin_email, action, target_client_id, metadata, details, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        (supabase as any)
          .from("client_feedback_submissions")
          .select("id, client_profile_id, respondent_name, respondent_email, rating, rating_label, comment, wants_follow_up, follow_up_status, source, created_at")
          .order("created_at", { ascending: false }),
        (supabase as any)
          .from("client_testimonials")
          .select("id, client_profile_id, display_name, display_company, status, publish_permission_granted, testimonial_text, created_at")
          .order("created_at", { ascending: false }),
        (supabase as any)
          .from("client_feedback_requests")
          .select("id", { count: "exact", head: true })
          .in("status", ["pending", "shown", "snoozed"]),
        (supabase as any)
          .from("feedback_automation_settings")
          .select("automation_enabled, initial_trigger_days, post_submit_cooldown_days, snooze_days, decline_cooldown_days")
          .eq("id", "default")
          .maybeSingle(),
      ]);

      if (clientsRes.error) throw clientsRes.error;
      if (subsRes.error) throw subsRes.error;

      setClients((clientsRes.data as OpsClientRow[]) || []);
      setSubscriptions((subsRes.data as OpsSubscriptionRow[]) || []);
      setOneTimePayments((otpRes.data as OpsOneTimePaymentRow[]) || []);
      setAuditLogs((auditRes.data as OpsAuditLogRow[]) || []);
      setFeedbackSubmissions(fbSubRes.data || []);
      setTestimonials(tsRes.data || []);
      setOpenFeedbackRequests(fbReqRes.count || 0);
      setFeedbackSettings((fbSettingsRes.data as OpsFeedbackSettings) || null);
    } catch (err: any) {
      console.error("Failed to load operations & reports data:", err);
      toast.error(err?.message || "Failed to load operational reports");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    async function verifyAdmin() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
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
      fetchOpsData();
    }

    verifyAdmin();
  }, [navigate, fetchOpsData]);

  const handleRefreshAll = async () => {
    await Promise.all([fetchOpsData(true), refreshExecMetrics()]);
    toast.success("Operational reports synchronized");
  };

  const clientMap = useMemo(() => {
    const map = new Map<string, OpsClientRow>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  const stats = useMemo(() => {
    const totalClients = clients.length;
    const activeAccounts = clients.filter((c) => c.account_status === "active").length;
    const signedContracts = clients.filter((c) => c.contract_status === "signed").length;
    const completedOnboarding = clients.filter((c) => c.onboarding_status === "completed").length;
    const activeSubscriptions = subscriptions.filter((s) => s.subscription_status === "active").length;
    const stripeBackedSubs = subscriptions.filter((s) => Boolean(s.stripe_subscription_id)).length;
    const pastDueSubs = subscriptions.filter((s) => s.subscription_status === "past_due").length;

    const paidOneTimeTotal = oneTimePayments
      .filter((p) => p.status === "paid")
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);

    const avgRating =
      feedbackSubmissions.length > 0
        ? (
            feedbackSubmissions.reduce((acc, s) => acc + Number(s.rating || 0), 0) /
            feedbackSubmissions.length
          ).toFixed(1)
        : "—";

    const publishedTestimonials = testimonials.filter((t) => t.status === "published").length;

    const vaultedDocsSet = new Set<string>();
    for (const c of clients) {
      const cd = c.contract_details || {};
      if (cd.uploadedContractUrl) vaultedDocsSet.add(cd.uploadedContractUrl);
      if (cd.uploadedProposalUrl) vaultedDocsSet.add(cd.uploadedProposalUrl);
      if (cd.previousContractUrl) vaultedDocsSet.add(cd.previousContractUrl);
    }

    // Service distribution across active & pending clients
    const serviceCounts = new Map<string, number>();
    for (const c of clients) {
      if (c.account_status === "inactive" || c.account_status === "suspended") continue;
      for (const svc of c.selected_services || []) {
        serviceCounts.set(svc, (serviceCounts.get(svc) || 0) + 1);
      }
    }
    const serviceBreakdown = Array.from(serviceCounts.entries())
      .map(([id, count]) => ({
        id,
        label: SERVICE_LABELS[id] || id,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalClients,
      activeAccounts,
      signedContracts,
      completedOnboarding,
      activeSubscriptions,
      stripeBackedSubs,
      pastDueSubs,
      paidOneTimeTotal,
      avgRating,
      publishedTestimonials,
      vaultedDocsCount: vaultedDocsSet.size,
      serviceBreakdown,
      signedRate: totalClients > 0 ? Math.round((signedContracts / totalClients) * 100) : 0,
      onboardingRate: totalClients > 0 ? Math.round((completedOnboarding / totalClients) * 100) : 0,
    };
  }, [clients, subscriptions, oneTimePayments, feedbackSubmissions, testimonials]);

  const bottleneckClients = useMemo(() => {
    const q = pipelineSearch.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (c.account_status === "inactive" || c.account_status === "suspended") return false;
        const hasIssue =
          c.contract_status !== "signed" ||
          c.onboarding_status !== "completed" ||
          c.subscription_status === "past_due" ||
          c.subscription_status === "pending_payment";
        if (!hasIssue) return false;
        if (q) {
          const hay = `${getClientName(c)} ${c.email} ${c.plan || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const score = (row: OpsClientRow) =>
          (row.subscription_status === "past_due" ? 4 : 0) +
          (row.contract_status !== "signed" ? 2 : 0) +
          (row.onboarding_status !== "completed" ? 1 : 0);
        return score(b) - score(a);
      });
  }, [clients, pipelineSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((log) => {
      const targetClient = log.target_client_id ? clientMap.get(log.target_client_id) : null;
      const hay = [
        log.action,
        log.admin_email || "",
        log.details || "",
        JSON.stringify(log.metadata || {}),
        targetClient ? `${getClientName(targetClient)} ${targetClient.email}` : "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [auditLogs, auditSearch, clientMap]);

  const dateStamp = new Date().toISOString().slice(0, 10);

  // CSV Export Generators
  const exportClientRoster = () => {
    const headers = [
      "Client Name",
      "Email",
      "Plan",
      "Account Status",
      "Subscription Status",
      "Monthly Price",
      "Billing Day",
      "Contract Status",
      "Onboarding Status",
      "Selected Services",
      "Created At",
    ];
    const rows = clients.map((c) => {
      const clientSubs = subscriptions.filter((s) => s.client_profile_id === c.id);
      const billingDays = Array.from(
        new Set(clientSubs.map((s) => s.billing_day).filter((d): d is number => d !== null && d !== undefined))
      ).join("; ");
      return [
        getClientName(c),
        c.email,
        c.plan || "",
        c.account_status || "",
        c.subscription_status || "",
        c.custom_price ?? "",
        billingDays,
        c.contract_status || "",
        c.onboarding_status || "",
        (c.selected_services || []).map((s) => SERVICE_LABELS[s] || s).join("; "),
        c.created_at,
      ];
    });
    downloadCsv(`sienvi_client_roster_${dateStamp}.csv`, headers, rows);
    toast.success(`Exported ${rows.length} clients to CSV`);
  };

  const exportBillingSchedule = () => {
    const headers = [
      "Client Name",
      "Client Email",
      "Subscription Label",
      "Channel",
      "Monthly Amount (USD)",
      "Billing Day",
      "Status",
      "Contract Status",
      "Stripe Subscription ID",
      "Stripe Customer ID",
    ];
    const rows = subscriptions.map((s) => {
      const owner = clientMap.get(s.client_profile_id);
      return [
        getClientName(owner),
        owner?.email || "",
        s.label || s.plan || "",
        s.stripe_subscription_id ? "Stripe Automated" : "Manual / Offline",
        s.monthly_amount ?? 0,
        s.billing_day ?? "",
        s.subscription_status || "",
        s.contract_status || "",
        s.stripe_subscription_id || "",
        s.stripe_customer_id || "",
      ];
    });
    downloadCsv(`sienvi_billing_schedule_${dateStamp}.csv`, headers, rows);
    toast.success(`Exported ${rows.length} subscriptions to CSV`);
  };

  const exportOneTimeLedger = () => {
    const headers = [
      "Client Name",
      "Email",
      "Description",
      "Service ID",
      "Amount",
      "Currency",
      "Status",
      "Due Date",
      "Paid At",
    ];
    const rows = oneTimePayments.map((p) => {
      const owner = clientMap.get(p.client_profile_id);
      return [
        getClientName(owner),
        owner?.email || "",
        p.description || "",
        p.service_id || "",
        p.amount ?? 0,
        (p.currency || "usd").toUpperCase(),
        p.status || "",
        p.due_date || "",
        p.paid_at || "",
      ];
    });
    downloadCsv(`sienvi_one_time_payments_${dateStamp}.csv`, headers, rows);
    toast.success(`Exported ${rows.length} one-time payment records`);
  };

  const exportFeedbackReport = () => {
    const headers = [
      "Submitted At",
      "Respondent",
      "Email",
      "Rating",
      "Rating Label",
      "Follow-Up Requested",
      "Follow-Up Status",
      "Private Comment",
      "Source",
    ];
    const rows = feedbackSubmissions.map((s) => [
      s.created_at,
      s.respondent_name || "",
      s.respondent_email || "",
      s.rating,
      s.rating_label,
      s.wants_follow_up ? "Yes" : "No",
      s.follow_up_status || "",
      s.comment || "",
      s.source || "",
    ]);
    downloadCsv(`sienvi_feedback_report_${dateStamp}.csv`, headers, rows);
    toast.success(`Exported ${rows.length} feedback submissions`);
  };

  const exportExecutiveSummary = () => {
    const rev = execMetrics?.revenue;
    const headers = ["Metric", "Value"];
    const rows = [
      ["Report Date", new Date().toISOString()],
      ["Operating MRR (USD)", rev ? rev.operatingMrr : "Unavailable"],
      ["Stripe Automated MRR (USD)", rev ? rev.stripeMrr : "Unavailable"],
      ["Manual Retainer MRR (USD)", rev ? rev.manualMrr : "Unavailable"],
      ["Past Due MRR (USD)", rev ? rev.pastDueMrr : "Unavailable"],
      ["Paid One-Time Revenue (USD)", stats.paidOneTimeTotal],
      ["Total Client Profiles", stats.totalClients],
      ["Active Accounts", stats.activeAccounts],
      ["Active Subscriptions", stats.activeSubscriptions],
      ["Signed Contracts", `${stats.signedContracts} (${stats.signedRate}%)`],
      ["Completed Onboarding", `${stats.completedOnboarding} (${stats.onboardingRate}%)`],
      ["Vaulted Private Documents", stats.vaultedDocsCount],
      ["Feedback Submissions", feedbackSubmissions.length],
      ["Average Feedback Rating", stats.avgRating],
      ["Published Testimonials", stats.publishedTestimonials],
    ];
    downloadCsv(`sienvi_executive_summary_${dateStamp}.csv`, headers, rows);
    toast.success("Exported Executive Summary CSV");
  };

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap print:hidden">
      <Button
        variant="outline"
        size="sm"
        onClick={exportExecutiveSummary}
        className="h-8 text-xs gap-1.5"
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        Executive CSV
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => window.print()}
        className="h-8 text-xs gap-1.5"
      >
        <Printer className="w-3.5 h-3.5" />
        Print / PDF
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleRefreshAll}
        disabled={refreshing || execRefreshing}
        className="h-8 text-xs gap-1.5"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${refreshing || execRefreshing ? "animate-spin" : ""}`} />
        Refresh
      </Button>
    </div>
  );

  if (authChecking || loading) {
    return (
      <AdminShell
        title="Operations & Reports"
        description="Executive data exports, onboarding pipeline analytics, automation health, and audit logs"
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Operations & Reports" }]}
      >
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-8">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
          <p className="text-sm font-medium text-foreground">Loading Operations &amp; Reports...</p>
          <p className="text-xs text-muted-foreground mt-1">
            Compiling client portfolio, billing, automation, and audit records
          </p>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Operations & Reports"
      description="Executive exports, client lifecycle pipeline, automation health, and administrative audit logs"
      actions={headerActions}
      breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Operations & Reports" }]}
    >
      <div className="space-y-6 pb-12">
        {/* Top Live Executive KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Operating MRR</span>
                <BarChart3 className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-bold mt-1.5">
                {execMetrics
                  ? `$${execMetrics.revenue.operatingMrr.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
                  : "—"}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {execMetrics
                  ? `$${execMetrics.revenue.stripeMrr.toLocaleString()} Stripe · $${execMetrics.revenue.manualMrr.toLocaleString()} Manual`
                  : "Authoritative metrics loading"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Contract Execution</span>
                <FileCheck2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <p className="text-2xl font-bold">{stats.signedRate}%</p>
                <span className="text-xs text-muted-foreground">
                  ({stats.signedContracts}/{stats.totalClients})
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {stats.vaultedDocsCount} vaulted private documents
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Onboarding Completion</span>
                <ClipboardCheck className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <p className="text-2xl font-bold">{stats.onboardingRate}%</p>
                <span className="text-xs text-muted-foreground">
                  ({stats.completedOnboarding}/{stats.totalClients})
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {bottleneckClients.length} active accounts need follow-up
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>One-Time Revenue Paid</span>
                <CreditCard className="w-4 h-4 text-cyan-500" />
              </div>
              <p className="text-2xl font-bold mt-1.5">
                ${stats.paidOneTimeTotal.toLocaleString("en-US", { maximumFractionDigits: 0 })}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {oneTimePayments.filter((p) => p.status === "paid").length} settled pilot / project fees
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabbed Operations Hub */}
        <Tabs defaultValue="reports" className="space-y-5">
          <TabsList className="bg-muted/60 p-1 h-auto flex flex-wrap justify-start gap-1 print:hidden">
            <TabsTrigger value="reports" className="text-xs gap-1.5 py-2">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Reports &amp; Exports
            </TabsTrigger>
            <TabsTrigger value="pipeline" className="text-xs gap-1.5 py-2">
              <Users className="w-3.5 h-3.5" />
              Client Pipeline
              {bottleneckClients.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-0.5">
                  {bottleneckClients.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="automations" className="text-xs gap-1.5 py-2">
              <Settings2 className="w-3.5 h-3.5" />
              Automations &amp; Health
            </TabsTrigger>
            <TabsTrigger value="audit" className="text-xs gap-1.5 py-2">
              <History className="w-3.5 h-3.5" />
              Audit &amp; Activity
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: REPORTS & EXPORTS */}
          <TabsContent value="reports" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Report Downloads Grid */}
              <div className="lg:col-span-2 space-y-4">
                <Card className="border-border/80 shadow-xs">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Exportable Operational Reports (CSV)</CardTitle>
                    <CardDescription className="text-xs">
                      Generate live, audit-ready CSV exports directly from production Supabase records
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">
                            Master Client Roster
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {clients.length} rows
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                          Account status, plan, MRR, billing day, contract status, onboarding, and services.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 w-full"
                        onClick={exportClientRoster}
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Client Roster CSV
                      </Button>
                    </div>

                    <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">
                            Billing &amp; Subscription Schedule
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {subscriptions.length} rows
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                          Every recurring retainer, Stripe vs. manual channel, monthly rate, and billing day.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 w-full"
                        onClick={exportBillingSchedule}
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Billing Schedule CSV
                      </Button>
                    </div>

                    <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">
                            One-Time Payments Ledger
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {oneTimePayments.length} rows
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                          One-time pilots, setup fees, invoice statuses, due dates, and settlement timestamps.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 w-full"
                        onClick={exportOneTimeLedger}
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Payments CSV
                      </Button>
                    </div>

                    <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">
                            Client Feedback &amp; Ratings
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {feedbackSubmissions.length} rows
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                          Client ratings, private feedback notes, follow-up statuses, and submission sources.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 w-full"
                        onClick={exportFeedbackReport}
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Feedback CSV
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Quick Cross-Module Links */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
                  <Button asChild variant="outline" className="justify-between h-10 text-xs">
                    <Link to="/admin/agreements">
                      <span className="flex items-center gap-2">
                        <FileCheck2 className="w-4 h-4 text-primary" />
                        Agreements Archive
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="justify-between h-10 text-xs">
                    <Link to="/admin/billing">
                      <span className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-primary" />
                        Revenue &amp; Billing
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="justify-between h-10 text-xs">
                    <Link to="/admin/feedback">
                      <span className="flex items-center gap-2">
                        <MessageSquareHeart className="w-4 h-4 text-primary" />
                        Feedback &amp; Reviews
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Active Service Mix Breakdown */}
              <Card className="border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Active Service Portfolio</CardTitle>
                  <CardDescription className="text-xs">
                    Distribution of active service lines across current clients
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  {stats.serviceBreakdown.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center">
                      No active service assignments recorded.
                    </p>
                  ) : (
                    stats.serviceBreakdown.map((svc) => {
                      const pct =
                        stats.activeAccounts > 0
                          ? Math.min(100, Math.round((svc.count / Math.max(stats.activeAccounts, 1)) * 100))
                          : 0;
                      return (
                        <div key={svc.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground truncate pr-2">
                              {svc.label}
                            </span>
                            <span className="text-muted-foreground shrink-0">
                              {svc.count} {svc.count === 1 ? "client" : "clients"}
                            </span>
                          </div>
                          <Progress value={pct} className="h-1.5" />
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TAB 2: CLIENT PIPELINE & ONBOARDING HEALTH */}
          <TabsContent value="pipeline" className="space-y-6">
            <Card className="border-border/80 shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Client Lifecycle Funnel</CardTitle>
                <CardDescription className="text-xs">
                  Operational completion progress across all {stats.totalClients} client accounts
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  {
                    label: "Active Accounts",
                    count: stats.activeAccounts,
                    total: stats.totalClients,
                    color: "text-primary",
                  },
                  {
                    label: "Contracts Signed",
                    count: stats.signedContracts,
                    total: stats.totalClients,
                    color: "text-emerald-600 dark:text-emerald-400",
                  },
                  {
                    label: "Onboarding Complete",
                    count: stats.completedOnboarding,
                    total: stats.totalClients,
                    color: "text-indigo-600 dark:text-indigo-400",
                  },
                  {
                    label: "Feedback Submitted",
                    count: feedbackSubmissions.length,
                    total: Math.max(stats.activeAccounts, 1),
                    color: "text-amber-600 dark:text-amber-400",
                  },
                ].map((stage) => {
                  const pct = stage.total > 0 ? Math.min(100, Math.round((stage.count / stage.total) * 100)) : 0;
                  return (
                    <div key={stage.label} className="p-3.5 rounded-lg border border-border/70 bg-muted/20 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground font-medium">{stage.label}</span>
                        <span className={`font-bold ${stage.color}`}>{pct}%</span>
                      </div>
                      <p className="text-lg font-bold">
                        {stage.count}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          / {stage.total}
                        </span>
                      </p>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">Operational Bottlenecks &amp; Follow-Ups</CardTitle>
                    <CardDescription className="text-xs">
                      Active or pending clients with unsigned contracts, incomplete onboarding, or billing alerts
                    </CardDescription>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <Input
                      value={pipelineSearch}
                      onChange={(e) => setPipelineSearch(e.target.value)}
                      placeholder="Filter client..."
                      className="pl-8 h-8 text-xs"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead className="text-xs font-semibold">Client</TableHead>
                        <TableHead className="text-xs font-semibold">Billing</TableHead>
                        <TableHead className="text-xs font-semibold">Contract</TableHead>
                        <TableHead className="text-xs font-semibold">Onboarding</TableHead>
                        <TableHead className="text-xs font-semibold text-right">Workspace</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bottleneckClients.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                            No operational bottlenecks found — all active clients are signed, onboarded, and current.
                          </TableCell>
                        </TableRow>
                      ) : (
                        bottleneckClients.map((c) => (
                          <TableRow key={c.id} className="hover:bg-muted/30">
                            <TableCell className="py-3">
                              <span className="text-xs font-semibold block">{getClientName(c)}</span>
                              <span className="text-[11px] text-muted-foreground">{c.email}</span>
                            </TableCell>
                            <TableCell className="py-3">
                              <Badge
                                variant="outline"
                                className={
                                  c.subscription_status === "past_due"
                                    ? "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30 text-[11px]"
                                    : c.subscription_status === "active"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px]"
                                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[11px]"
                                }
                              >
                                {c.subscription_status || "pending"}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-3">
                              <Badge
                                variant="outline"
                                className={
                                  c.contract_status === "signed"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px]"
                                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[11px]"
                                }
                              >
                                {c.contract_status === "signed" ? "Signed" : c.contract_status || "Unsigned"}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-3">
                              <Badge
                                variant="outline"
                                className={
                                  c.onboarding_status === "completed"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px]"
                                    : "text-[11px]"
                                }
                              >
                                {c.onboarding_status || "not_started"}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-3 text-right">
                              <Button asChild size="sm" variant="outline" className="h-7 text-[11px] gap-1">
                                <Link to={`/admin/clients/${c.id}`}>
                                  Inspect
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: AUTOMATIONS & SYSTEM HEALTH */}
          <TabsContent value="automations" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-primary" />
                      <CardTitle className="text-sm">Invoice Reminder Engine</CardTitle>
                    </div>
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px]">
                      Active · Stripe Reconciled
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>
                    Automated reminders run daily for <strong>3 days before due</strong>,{" "}
                    <strong>due today</strong>, and <strong>3 / 7 / 15 days overdue</strong>, cross-checked
                    live against Stripe invoice &amp; subscription status before sending.
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-border/60">
                    <span>
                      Stripe-synced retainers: <strong className="text-foreground">{stats.stripeBackedSubs}</strong> · Past due:{" "}
                      <strong className={stats.pastDueSubs > 0 ? "text-red-600 dark:text-red-400" : "text-foreground"}>
                        {stats.pastDueSubs}
                      </strong>
                    </span>
                    <Button asChild size="sm" variant="ghost" className="h-7 text-[11px] px-2">
                      <Link to="/admin/billing">Open Billing</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquareHeart className="w-4 h-4 text-primary" />
                      <CardTitle className="text-sm">Feedback &amp; Testimonial Automation</CardTitle>
                    </div>
                    <Badge
                      className={
                        feedbackSettings?.automation_enabled !== false
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px]"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px]"
                      }
                    >
                      {feedbackSettings?.automation_enabled !== false ? "Enabled" : "Paused"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>
                    Auto-prompts eligible clients after{" "}
                    <strong className="text-foreground">
                      {feedbackSettings?.initial_trigger_days ?? 30} days
                    </strong>{" "}
                    on login (stops permanently once submitted) and notifies all 3 admin emails on every submission.
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-border/60">
                    <span>
                      Open prompts: <strong className="text-foreground">{openFeedbackRequests}</strong> · Submissions:{" "}
                      <strong className="text-foreground">{feedbackSubmissions.length}</strong> · Published:{" "}
                      <strong className="text-foreground">{stats.publishedTestimonials}</strong>
                    </span>
                    <Button asChild size="sm" variant="ghost" className="h-7 text-[11px] px-2">
                      <Link to="/admin/feedback">Configure</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      <CardTitle className="text-sm">Private Document Vault &amp; RLS</CardTitle>
                    </div>
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px]">
                      Hardened
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>
                    The <code className="text-[11px]">contracts</code> storage bucket is private with row-level
                    ownership checks. All contract, proposal, and archived document links resolve via authenticated
                    short-lived signed URLs.
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-border/60">
                    <span>
                      Protected documents: <strong className="text-foreground">{stats.vaultedDocsCount}</strong>
                    </span>
                    <Button asChild size="sm" variant="ghost" className="h-7 text-[11px] px-2">
                      <Link to="/admin/agreements">Open Archive</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <WebhookHealthPanel />
            </div>
          </TabsContent>

          {/* TAB 4: AUDIT & ACTIVITY */}
          <TabsContent value="audit" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Admin Audit Logs */}
              <Card className="lg:col-span-2 border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">Administrative Audit Log</CardTitle>
                      <CardDescription className="text-xs">
                        Immutable security &amp; operational change records from <code className="text-[11px]">admin_audit_logs</code>
                      </CardDescription>
                    </div>
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <Input
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Search action or client..."
                        className="pl-8 h-8 text-xs"
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead className="text-xs font-semibold">Timestamp</TableHead>
                          <TableHead className="text-xs font-semibold">Action</TableHead>
                          <TableHead className="text-xs font-semibold">Target Client</TableHead>
                          <TableHead className="text-xs font-semibold">Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAuditLogs.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground">
                              No audit log entries match your filter.
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredAuditLogs.map((log) => {
                            const target = log.target_client_id
                              ? clientMap.get(log.target_client_id)
                              : null;
                            const fields = Array.isArray(log.metadata?.updatedFields)
                              ? log.metadata.updatedFields.join(", ")
                              : log.details || log.metadata?.category || "—";

                            return (
                              <TableRow key={log.id} className="hover:bg-muted/30">
                                <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap py-3">
                                  {new Date(log.created_at).toLocaleString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </TableCell>
                                <TableCell className="py-3">
                                  <Badge variant="outline" className="text-[11px] font-mono">
                                    {log.action}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-xs py-3">
                                  {target ? (
                                    <Link
                                      to={`/admin/clients/${target.id}`}
                                      className="font-medium hover:text-primary"
                                    >
                                      {getClientName(target)}
                                    </Link>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-[11px] text-muted-foreground max-w-[240px] truncate py-3">
                                  {fields}
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Executive Activity Stream */}
              <Card className="border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <CardTitle className="text-base">Recent Platform Activity</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Latest billing, contract, and onboarding events
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {!execMetrics?.recentActivity || execMetrics.recentActivity.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-6">
                      No recent activity events available.
                    </p>
                  ) : (
                    execMetrics.recentActivity.slice(0, 12).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-2.5 pb-3 border-b border-border/50 last:border-0 last:pb-0"
                      >
                        <div className="mt-0.5 shrink-0">
                          {item.status === "success" ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          ) : item.status === "warning" ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-primary" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-foreground leading-snug">{item.description}</p>
                          <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-muted-foreground">
                            <span className="truncate">{item.actor}</span>
                            <span className="shrink-0">
                              {new Date(item.timestamp).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AdminShell>
  );
}

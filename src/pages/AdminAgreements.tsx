import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { openContractDocument, getContractFileType } from "@/lib/contractStorage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  Search,
  Shield,
} from "lucide-react";
import { toast } from "sonner";

interface AgreementClientRow {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  plan: string | null;
  account_status: string | null;
  subscription_status: string | null;
  custom_price: number | null;
  selected_services: string[] | null;
  contract_status: string | null;
  contract_signed_at: string | null;
  contract_signature: string | null;
  contract_details: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

interface AgreementSubscriptionRow {
  id: string;
  client_profile_id: string;
  label: string | null;
  plan: string | null;
  monthly_amount: number | null;
  subscription_status: string | null;
  contract_status: string | null;
  contract_signed_at: string | null;
  contract_signature: string | null;
  contract_details: Record<string, any> | null;
  created_at: string;
}

const PLAN_DEFAULT_PRICES: Record<string, number> = {
  single: 888,
  triple: 2398.2,
  full: 3996,
  amazon: 999,
  advertising: 999,
};

function getClientDisplayName(row: AgreementClientRow): string {
  const full = [row.first_name, row.last_name].filter(Boolean).join(" ").trim();
  return full || row.email;
}

function getCompanyName(row: AgreementClientRow): string {
  const cd = row.contract_details || {};
  return cd.clientTradeName || cd.clientLegalName || "";
}

function isPartnershipRow(row: AgreementClientRow): boolean {
  const cd = row.contract_details || {};
  const fileName = (cd.uploadedContractName || "").toLowerCase();
  return Boolean(
    row.plan === "partnership" ||
      row.plan === "nda" ||
      cd.isNda ||
      cd.relationshipType === "partnership" ||
      fileName.includes("confidentiality") ||
      fileName.includes("nda")
  );
}

function getAgreementTitle(row: AgreementClientRow): string {
  const cd = row.contract_details || {};
  if (cd.uploadedContractName) return cd.uploadedContractName;
  if (isPartnershipRow(row)) return "Confidentiality & Partnership NDA";
  if (
    row.plan === "amazon" ||
    (row.selected_services || []).includes("channel-amazon") ||
    (row.selected_services || []).includes("amazon-design")
  ) {
    return "Amazon Advertising Services Agreement";
  }
  return "Client Service Agreement";
}

function formatCompensation(row: AgreementClientRow): string {
  const cd = row.contract_details || {};
  if (isPartnershipRow(row)) return "Partnership / NDA";
  if (cd.monthlyFee) return String(cd.monthlyFee);
  if (cd.pricingModel === "commission" || (row.plan === "custom" && row.custom_price === 0)) {
    return "Commission-Based";
  }
  const amount = row.custom_price ?? (row.plan ? PLAN_DEFAULT_PRICES[row.plan] : undefined);
  if (amount && amount > 0) {
    return `$${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}/mo`;
  }
  return "Custom Terms";
}

function csvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminAgreements() {
  const navigate = useNavigate();
  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [clients, setClients] = useState<AgreementClientRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<AgreementSubscriptionRow[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [docFilter, setDocFilter] = useState<string>("all");

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [clientsRes, subsRes] = await Promise.all([
        supabase
          .from("client_profiles")
          .select(
            "id, email, first_name, last_name, plan, account_status, subscription_status, custom_price, selected_services, contract_status, contract_signed_at, contract_signature, contract_details, created_at, updated_at"
          )
          .order("contract_signed_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("client_subscriptions")
          .select(
            "id, client_profile_id, label, plan, monthly_amount, subscription_status, contract_status, contract_signed_at, contract_signature, contract_details, created_at"
          )
          .order("created_at", { ascending: false }),
      ]);

      if (clientsRes.error) throw clientsRes.error;
      if (subsRes.error) throw subsRes.error;

      setClients((clientsRes.data as AgreementClientRow[]) || []);
      setSubscriptions((subsRes.data as AgreementSubscriptionRow[]) || []);
    } catch (err: any) {
      console.error("Failed to load agreements archive:", err);
      toast.error(err?.message || "Failed to load agreements archive");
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
      fetchData();
    }

    verifyAdmin();
  }, [navigate, fetchData]);

  const clientMap = useMemo(() => {
    const map = new Map<string, AgreementClientRow>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  const metrics = useMemo(() => {
    const total = clients.length;
    const signed = clients.filter((c) => c.contract_status === "signed").length;
    const partial = clients.filter((c) => c.contract_status === "partially_signed").length;
    const unsigned = total - signed - partial;

    let documentCount = 0;
    const seenUrls = new Set<string>();
    const trackUrl = (u?: string | null) => {
      if (u && typeof u === "string" && !seenUrls.has(u)) {
        seenUrls.add(u);
        documentCount++;
      }
    };

    for (const c of clients) {
      const cd = c.contract_details || {};
      trackUrl(cd.uploadedContractUrl);
      trackUrl(cd.uploadedProposalUrl);
      trackUrl(cd.previousContractUrl);
    }
    for (const s of subscriptions) {
      const cd = s.contract_details || {};
      trackUrl(cd.uploadedContractUrl);
      trackUrl(cd.uploadedProposalUrl);
      trackUrl(cd.previousContractUrl);
    }

    const executionRate = total > 0 ? Math.round((signed / total) * 100) : 0;

    return { total, signed, partial, unsigned, documentCount, executionRate };
  }, [clients, subscriptions]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();

    return clients.filter((row) => {
      const cd = row.contract_details || {};
      const status = row.contract_status || "not_signed";

      if (statusFilter === "signed" && status !== "signed") return false;
      if (statusFilter === "partially_signed" && status !== "partially_signed") return false;
      if (statusFilter === "unsigned" && (status === "signed" || status === "partially_signed")) {
        return false;
      }

      if (docFilter === "custom_upload" && !cd.uploadedContractUrl) return false;
      if (docFilter === "web_standard" && cd.uploadedContractUrl) return false;
      if (docFilter === "has_proposal" && !cd.uploadedProposalUrl) return false;
      if (docFilter === "has_archive" && !cd.previousContractUrl) return false;
      if (docFilter === "partnership" && !isPartnershipRow(row)) return false;

      if (q) {
        const hay = [
          getClientDisplayName(row),
          row.email,
          getCompanyName(row),
          getAgreementTitle(row),
          row.contract_signature || "",
          cd.uploadedProposalName || "",
          cd.previousContractName || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [clients, search, statusFilter, docFilter]);

  const subscriptionAgreements = useMemo(() => {
    return subscriptions.filter((sub) => {
      const cd = sub.contract_details || {};
      return Boolean(
        cd.uploadedContractUrl ||
          cd.uploadedProposalUrl ||
          cd.previousContractUrl ||
          sub.contract_signature ||
          sub.contract_signed_at
      );
    });
  }, [subscriptions]);

  const handleCopySigningLink = (clientId: string, clientName: string) => {
    const url = `${window.location.origin}/contract?clientId=${clientId}`;
    navigator.clipboard.writeText(url);
    toast.success(`Signing link copied for ${clientName}`);
  };

  const handleExportCsv = () => {
    const headers = [
      "Client Name",
      "Company",
      "Email",
      "Agreement Title",
      "Contract Status",
      "Signed At",
      "Signature",
      "Compensation Terms",
      "Account Status",
      "Original File",
      "Proposal File",
      "Archived File",
    ];

    const rows = filteredClients.map((c) => {
      const cd = c.contract_details || {};
      return [
        getClientDisplayName(c),
        getCompanyName(c),
        c.email,
        getAgreementTitle(c),
        c.contract_status || "not_signed",
        c.contract_signed_at ? new Date(c.contract_signed_at).toISOString() : "",
        c.contract_signature || "",
        formatCompensation(c),
        c.account_status || "",
        cd.uploadedContractName || (cd.uploadedContractUrl ? "Uploaded Document" : ""),
        cd.uploadedProposalName || (cd.uploadedProposalUrl ? "Proposal Document" : ""),
        cd.previousContractName || (cd.previousContractUrl ? "Archived Document" : ""),
      ];
    });

    const csv = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sienvi_agreements_archive_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} agreements to CSV`);
  };

  const renderStatusBadge = (row: AgreementClientRow) => {
    const status = row.contract_status || "not_signed";
    const signers: any[] = row.contract_details?.signers || [];
    const signedCount = signers.filter((s) => s.status === "signed" || Boolean(s.signature)).length;

    if (status === "signed") {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-medium gap-1">
          <CheckCircle2 className="w-3 h-3" />
          Signed
        </Badge>
      );
    }
    if (status === "partially_signed") {
      return (
        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-medium gap-1">
          <Clock className="w-3 h-3" />
          Partial ({signedCount}/{signers.length || 2})
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[11px] font-medium text-muted-foreground gap-1">
        <Clock className="w-3 h-3" />
        Awaiting Signature
      </Badge>
    );
  };

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap">
      <Button
        variant="outline"
        size="sm"
        onClick={handleExportCsv}
        disabled={loading || filteredClients.length === 0}
        className="h-8 text-xs gap-1.5"
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        Export CSV
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => fetchData(true)}
        disabled={refreshing}
        className="h-8 text-xs gap-1.5"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
        Refresh
      </Button>
    </div>
  );

  if (authChecking || loading) {
    return (
      <AdminShell
        title="Agreements Archive"
        description="Centralized vault for signed client contracts, proposals, NDAs, and archived originals"
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Agreements Archive" }]}
      >
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-8">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
          <p className="text-sm font-medium text-foreground">Loading Agreements Archive...</p>
          <p className="text-xs text-muted-foreground mt-1">
            Indexing signed agreements and private storage records
          </p>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Agreements Archive"
      description="Centralized legal document vault for signed agreements, proposals, NDAs, and historical originals"
      actions={headerActions}
      breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Agreements Archive" }]}
    >
      <div className="space-y-6 pb-12">
        {/* KPI Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total Client Agreements</span>
                <FileText className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-bold mt-1.5">{metrics.total}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Across all active &amp; historical profiles
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Signed &amp; Executed</span>
                <FileCheck2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {metrics.signed}
                </p>
                <span className="text-xs text-muted-foreground">({metrics.executionRate}%)</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Digitally executed on file
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Awaiting Signature</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <p
                className={`text-2xl font-bold mt-1.5 ${
                  metrics.unsigned + metrics.partial > 0 ? "text-amber-600 dark:text-amber-400" : ""
                }`}
              >
                {metrics.unsigned + metrics.partial}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {metrics.partial > 0
                  ? `${metrics.partial} partially signed · ${metrics.unsigned} unsigned`
                  : "Pending client execution"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Vaulted Documents</span>
                <Shield className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-bold mt-1.5">{metrics.documentCount}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Private bucket · signed URL access
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filter Controls */}
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Master Agreements Ledger</CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  All contract downloads generate short-lived authenticated links from private storage
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search client, company, doc..."
                    className="pl-8 h-8 text-xs"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[150px] h-8 text-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="signed">Signed</SelectItem>
                    <SelectItem value="partially_signed">Partially Signed</SelectItem>
                    <SelectItem value="unsigned">Awaiting Signature</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={docFilter} onValueChange={setDocFilter}>
                  <SelectTrigger className="w-[165px] h-8 text-xs">
                    <SelectValue placeholder="Document Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Document Types</SelectItem>
                    <SelectItem value="custom_upload">Custom PDF / DOCX</SelectItem>
                    <SelectItem value="web_standard">Standard Web Contract</SelectItem>
                    <SelectItem value="has_proposal">Includes Proposal</SelectItem>
                    <SelectItem value="has_archive">Has Archived Original</SelectItem>
                    <SelectItem value="partnership">Partnership / NDA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="text-xs font-semibold">Client</TableHead>
                    <TableHead className="text-xs font-semibold">Agreement &amp; Attachments</TableHead>
                    <TableHead className="text-xs font-semibold">Status</TableHead>
                    <TableHead className="text-xs font-semibold">Signatory / Date</TableHead>
                    <TableHead className="text-xs font-semibold">Terms</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClients.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-10 text-xs text-muted-foreground">
                        No agreements match your current filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredClients.map((row) => {
                      const cd = row.contract_details || {};
                      const clientName = getClientDisplayName(row);
                      const company = getCompanyName(row);
                      const title = getAgreementTitle(row);
                      const fileType = cd.uploadedContractUrl
                        ? getContractFileType(cd.uploadedContractUrl, cd.uploadedContractName)
                        : null;
                      const isSigned = row.contract_status === "signed";

                      return (
                        <TableRow key={row.id} className="hover:bg-muted/30">
                          <TableCell className="align-top py-3.5">
                            <Link
                              to={`/admin/clients/${row.id}?tab=agreements`}
                              className="font-semibold text-xs text-foreground hover:text-primary transition-colors block"
                            >
                              {clientName}
                            </Link>
                            {company && (
                              <span className="text-[11px] text-muted-foreground block">
                                {company}
                              </span>
                            )}
                            <span className="text-[11px] text-muted-foreground block truncate max-w-[200px]">
                              {row.email}
                            </span>
                          </TableCell>

                          <TableCell className="align-top py-3.5 max-w-[260px]">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-medium text-foreground break-words">
                                {title}
                              </span>
                              {fileType && fileType !== "other" && (
                                <Badge variant="secondary" className="text-[10px] uppercase px-1.5 py-0">
                                  {fileType}
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              {cd.uploadedProposalUrl && (
                                <button
                                  type="button"
                                  onClick={() => openContractDocument(cd.uploadedProposalUrl, "proposal")}
                                  className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  Proposal
                                </button>
                              )}
                              {cd.previousContractUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openContractDocument(cd.previousContractUrl, "archived contract")
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                                >
                                  <FileArchive className="w-3 h-3" />
                                  Archived Original
                                </button>
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="align-top py-3.5">{renderStatusBadge(row)}</TableCell>

                          <TableCell className="align-top py-3.5 text-xs">
                            {row.contract_signature ? (
                              <span className="font-medium text-foreground block">
                                {row.contract_signature}
                              </span>
                            ) : (
                              <span className="text-muted-foreground block">—</span>
                            )}
                            {row.contract_signed_at && (
                              <span className="text-[11px] text-muted-foreground block mt-0.5">
                                {new Date(row.contract_signed_at).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="align-top py-3.5 text-xs">
                            <span className="font-medium text-foreground block">
                              {formatCompensation(row)}
                            </span>
                            {cd.initialTerm && (
                              <span className="text-[11px] text-muted-foreground block">
                                Term: {cd.initialTerm}
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="align-top py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {cd.uploadedContractUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px] gap-1"
                                  onClick={() =>
                                    openContractDocument(cd.uploadedContractUrl, "original contract")
                                  }
                                  title="Download Original Contract"
                                >
                                  <Download className="w-3 h-3" />
                                  Original
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-[11px] gap-1"
                                onClick={() =>
                                  window.open(`/contract?view=true&clientId=${row.id}`, "_blank")
                                }
                              >
                                <ExternalLink className="w-3 h-3" />
                                {isSigned ? "Signed Web" : "Preview"}
                              </Button>
                              {!isSigned && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-[11px] gap-1"
                                  onClick={() => handleCopySigningLink(row.id, clientName)}
                                  title="Copy Client Signing Link"
                                >
                                  <Copy className="w-3 h-3" />
                                  Sign Link
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-[11px]"
                                asChild
                                title="Open Client Agreements Tab"
                              >
                                <Link to={`/admin/clients/${row.id}?tab=agreements`}>
                                  <FolderOpen className="w-3.5 h-3.5" />
                                </Link>
                              </Button>
                            </div>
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

        {/* Per-Subscription / Multi-Retainer Agreements */}
        {subscriptionAgreements.length > 0 && (
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FileSignature className="w-4 h-4 text-primary" />
                <CardTitle className="text-base">Subscription-Level Agreements</CardTitle>
              </div>
              <CardDescription className="text-xs">
                Additional contracts &amp; proposals tied to individual service retainers
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="text-xs font-semibold">Client</TableHead>
                      <TableHead className="text-xs font-semibold">Subscription Scope</TableHead>
                      <TableHead className="text-xs font-semibold">Status</TableHead>
                      <TableHead className="text-xs font-semibold">Monthly Rate</TableHead>
                      <TableHead className="text-xs font-semibold text-right">Documents</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscriptionAgreements.map((sub) => {
                      const owner = clientMap.get(sub.client_profile_id);
                      const cd = sub.contract_details || {};
                      return (
                        <TableRow key={sub.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-medium">
                            {owner ? (
                              <Link
                                to={`/admin/clients/${owner.id}?tab=agreements`}
                                className="hover:text-primary"
                              >
                                {getClientDisplayName(owner)}
                              </Link>
                            ) : (
                              sub.client_profile_id
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-medium block">
                              {sub.label || sub.plan || "Subscription"}
                            </span>
                            {cd.uploadedContractName && (
                              <span className="text-[11px] text-muted-foreground">
                                {cd.uploadedContractName}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                sub.contract_status === "signed"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px]"
                                  : "text-[11px]"
                              }
                            >
                              {sub.contract_status === "signed" ? "Signed" : sub.contract_status || "Pending"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {sub.monthly_amount
                              ? `$${Number(sub.monthly_amount).toLocaleString()}/mo`
                              : "Custom"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {cd.uploadedContractUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px] gap-1"
                                  onClick={() =>
                                    openContractDocument(cd.uploadedContractUrl, "subscription contract")
                                  }
                                >
                                  <Download className="w-3 h-3" />
                                  Contract
                                </Button>
                              )}
                              {cd.uploadedProposalUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px] gap-1"
                                  onClick={() =>
                                    openContractDocument(cd.uploadedProposalUrl, "subscription proposal")
                                  }
                                >
                                  <FileText className="w-3 h-3" />
                                  Proposal
                                </Button>
                              )}
                              {cd.previousContractUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px] gap-1"
                                  onClick={() =>
                                    openContractDocument(cd.previousContractUrl, "archived contract")
                                  }
                                >
                                  <FileArchive className="w-3 h-3" />
                                  Archived
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminShell>
  );
}

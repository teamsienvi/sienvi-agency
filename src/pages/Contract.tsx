import { useState, useEffect, useCallback } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { getContractFileType, openContractDocument, resolveContractSignedUrl } from "@/lib/contractStorage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  ArrowLeft,
  FileSignature,
  Loader2,
  CheckCircle2,
  Shield,
  FileText,
  ExternalLink,
  Download,
  Copy,
  Check,
  Landmark,
  CalendarDays,
  Building2,
  Package,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Contract = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramClientId = searchParams.get("clientId");
  const isViewMode = searchParams.get("view") === "true";
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [alreadySigned, setAlreadySigned] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [signatureName, setSignatureName] = useState("");

  // Agreement Details Form Fields
  const [effectiveDate, setEffectiveDate] = useState("");
  const [clientLegalName, setClientLegalName] = useState("");
  const [clientTradeName, setClientTradeName] = useState("");
  const [clientEntityType, setClientEntityType] = useState("Corporation");
  const [clientJurisdiction, setClientJurisdiction] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientContactName, setClientContactName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [strategyPeriod, setStrategyPeriod] = useState("");
  const [confidentialityPeriod, setConfidentialityPeriod] = useState("5 years");
  const [approvedWebsites, setApprovedWebsites] = useState("");
  const [shopifySite, setShopifySite] = useState("");
  const [signerTitle, setSignerTitle] = useState("Authorized Signatory");
  const [pdfNumPages, setPdfNumPages] = useState<number>(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [resolvedContractUrl, setResolvedContractUrl] = useState<string | null>(null);
  const [resolvingContractUrl, setResolvingContractUrl] = useState<boolean>(false);
  const [contractUrlError, setContractUrlError] = useState<string | null>(null);

  const loadSignedContractUrl = useCallback(async (rawUrl: string) => {
    setResolvingContractUrl(true);
    setContractUrlError(null);
    setPdfNumPages(0);
    const signedUrl = await resolveContractSignedUrl(rawUrl, 3600);
    if (signedUrl) {
      setResolvedContractUrl(signedUrl);
    } else {
      setResolvedContractUrl(null);
      setContractUrlError("Unable to load the secure contract document. Please ensure you are signed in and try again.");
    }
    setResolvingContractUrl(false);
  }, []);

  useEffect(() => {
    const rawUrl = profile?.contractDetails?.uploadedContractUrl;
    if (!rawUrl) {
      setResolvedContractUrl(null);
      setResolvingContractUrl(false);
      setContractUrlError(null);
      return;
    }

    let cancelled = false;
    setResolvingContractUrl(true);
    setContractUrlError(null);
    setPdfNumPages(0);

    resolveContractSignedUrl(rawUrl, 3600).then((signedUrl) => {
      if (cancelled) return;
      if (signedUrl) {
        setResolvedContractUrl(signedUrl);
      } else {
        setResolvedContractUrl(null);
        setContractUrlError("Unable to load the secure contract document. Please ensure you are signed in and try again.");
      }
      setResolvingContractUrl(false);
    });

    return () => {
      cancelled = true;
    };
  }, [profile?.contractDetails?.uploadedContractUrl]);

  const copyToClipboard = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const onPdfLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setPdfNumPages(numPages);
  }, []);

  const [currentSignerEmail, setCurrentSignerEmail] = useState("");
  const [currentSignerName, setCurrentSignerName] = useState("");
  const [hasMySignature, setHasMySignature] = useState(false);
  const [coSigners, setCoSigners] = useState<any[]>([]);

  const isAmazonContract = profile?.plan === "amazon" || 
    (profile?.selectedServices || []).includes("channel-amazon") || 
    (profile?.selectedServices || []).includes("amazon-design");

  const isPartnership = Boolean(
    profile?.isPartnership ||
    profile?.plan === "partnership" ||
    profile?.plan === "nda" ||
    profile?.contractDetails?.isNda ||
    profile?.contractDetails?.relationshipType === "partnership"
  );

  const isNda = Boolean(
    isPartnership ||
    profile?.isNda ||
    profile?.contractDetails?.uploadedContractName?.toLowerCase()?.includes("confidentiality") ||
    profile?.contractDetails?.uploadedContractName?.toLowerCase()?.includes("nda") ||
    profile?.contractDetails?.uploadedContractName?.toLowerCase()?.includes("cheercpt") ||
    profile?.contractDetails?.uploadedContractName?.toLowerCase()?.includes("non-use")
  );

  const isCommissionBased = Boolean(
    (profile?.isCommissionBased || 
      profile?.contractDetails?.pricingModel === "commission" ||
      ((profile?.customPrice === 0 || profile?.custom_price === 0) && profile?.plan === "custom") || 
      profile?.plan === "prospect") && !isPartnership && !isNda && !profile?.contractDetails?.monthlyFee
  );

  // Resolve the monthly price from profile or plan defaults
  const planDefaultPrices: Record<string, number> = {
    single: 888, triple: 2398.20, full: 3996,
    amazon: 999, advertising: 999, custom: 0,
    partnership: 0, nda: 0,
  };
  const monthlyPrice = profile?.contractDetails?.monthlyFee 
    ? profile.contractDetails.monthlyFee 
    : profile?.customPrice ?? profile?.custom_price ?? planDefaultPrices[profile?.plan] ?? 0;
  const formattedPrice = isPartnership || isNda
    ? "Strategic Partnership (No Service / Subscription Fees)"
    : profile?.contractDetails?.monthlyFee
    ? profile.contractDetails.monthlyFee
    : isCommissionBased 
    ? "Commission-Based (Performance / Revenue Share)" 
    : `$${Number(monthlyPrice).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} USD/month`;

  // Contract terms — per-client values from contractDetails, with sensible defaults
  const cd = profile?.contractDetails || {};
  const initialTerm = cd.initialTerm || (isPartnership ? "Indefinite / Strategic" : "6 months");
  const noticePeriod = cd.noticePeriod || (isPartnership ? "30 days" : "30 days");
  const billingTerms = isPartnership || isNda
    ? (cd.billingTerms || "None. Mutual strategic collaboration; no subscription or recurring service fees.")
    : isCommissionBased 
    ? (cd.billingTerms || "Commission-based; invoiced according to agreed performance milestones and revenue share terms")
    : (cd.billingTerms || "Initial payment due upon full execution; recurring invoices monthly from Effective Date");
  const serviceDelivery = cd.serviceDelivery || (isPartnership ? "Collaborative & remote evaluation" : "Remote unless otherwise agreed in writing");

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      let fetchedProfile: any = null;

      const mapRecord = (prof: any) => ({
        id: prof.id,
        email: prof.email,
        firstName: prof.first_name,
        lastName: prof.last_name,
        role: prof.role || "client",
        accountStatus: prof.account_status,
        plan: prof.plan,
        subscriptionStatus: prof.subscription_status,
        stripeCustomerId: prof.stripe_customer_id,
        stripeSubscriptionId: prof.stripe_subscription_id,
        contractStatus: prof.contract_status,
        contractSignedAt: prof.contract_signed_at,
        contractSignature: prof.contract_signature,
        contractDetails: prof.contract_details,
        onboardingStatus: prof.onboarding_status,
        onboardingCompletedAt: prof.onboarding_completed_at,
        maxServices: prof.max_services || 0,
        selectedServices: prof.selected_services || [],
        customPrice: prof.custom_price,
        createdAt: prof.created_at,
        updatedAt: prof.updated_at,
        notes: prof.notes,
      });

      // 1. Direct DB lookup when clientId is in URL (works for public review and authenticated admins)
      if (paramClientId) {
        const { data: prof, error: profErr } = await supabase
          .from("client_profiles")
          .select("*")
          .eq("id", paramClientId)
          .maybeSingle();

        if (prof && !profErr) {
          fetchedProfile = mapRecord(prof);
        }
      }

      // 2. Fallback to edge function if authenticated and not yet fetched
      if (!fetchedProfile && session) {
        try {
          const response = await supabase.functions.invoke("get-client-profile", {
            body: paramClientId ? { clientId: paramClientId } : undefined,
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          });

          if (!response.error && response.data?.profile) {
            fetchedProfile = response.data.profile;
          }
        } catch (e) {
          console.warn("Edge function get-client-profile invocation failed:", e);
        }
      }

      // 3. Fallback to session user's own profile by email
      if (!fetchedProfile && session?.user?.email) {
        const { data: myProf } = await supabase
          .from("client_profiles")
          .select("*")
          .eq("email", session.user.email)
          .maybeSingle();

        if (myProf) {
          fetchedProfile = mapRecord(myProf);
        }
      }

      // 4. If still not found, redirect safely
      if (!fetchedProfile) {
        if (!session) {
          navigate("/login");
        } else if (paramClientId) {
          navigate(`/admin/clients/${paramClientId}`);
        } else {
          navigate("/dashboard");
        }
        return;
      }

      setProfile(fetchedProfile);
      
      const userEmail = (session?.user?.email || fetchedProfile?.currentSignerEmail || fetchedProfile?.email || "").toLowerCase();
      setCurrentSignerEmail(userEmail);

      const signers = fetchedProfile.signers || fetchedProfile.contractDetails?.signers || [];
      setCoSigners(signers);

      const mySigner = signers.find((s: any) => 
        s.email?.toLowerCase() === userEmail ||
        (userEmail.includes("jordan") && s.email?.toLowerCase().includes("jordan")) ||
        (userEmail.includes("michael") && s.email?.toLowerCase().includes("michael"))
      );

      const isMySignerSigned = mySigner?.status === "signed" || !!mySigner?.signature;
      setHasMySignature(isMySignerSigned);

      const allSigned = fetchedProfile.contractStatus === "signed" || (signers.length > 0 && signers.every((s: any) => s.status === "signed"));
      
      if (allSigned && !isViewMode) {
        setAlreadySigned(true);
      }

      const isPartnerAcc = fetchedProfile.isPartnership || 
        fetchedProfile.plan === "partnership" || 
        fetchedProfile.plan === "nda" || 
        fetchedProfile.contractDetails?.isNda || 
        fetchedProfile.contractDetails?.relationshipType === "partnership";

      // Pre-populate signature name
      if (mySigner?.signature) {
        setSignatureName(mySigner.signature);
      } else if (mySigner?.name) {
        setSignatureName(mySigner.name);
      } else if (fetchedProfile.currentSignerName) {
        setSignatureName(fetchedProfile.currentSignerName);
      } else if (isPartnerAcc) {
        setSignatureName(fetchedProfile.contractDetails?.clientContactName || `${fetchedProfile.firstName || ""} ${fetchedProfile.lastName || ""}`.trim() || "");
      } else if (fetchedProfile.firstName) {
        setSignatureName(`${fetchedProfile.firstName} ${fetchedProfile.lastName || ""}`.trim());
      } else if (userEmail.includes("michael")) {
        setSignatureName("Michael Wilson");
      } else if (userEmail.includes("jordan")) {
        setSignatureName("Jordan Ellams");
      }

      // Pre-populate Agreement Details fields
      const details = fetchedProfile.contractDetails || {};
      const clientFullName = `${fetchedProfile.firstName || ""} ${fetchedProfile.lastName || ""}`.trim();
      const fallbackEntity = isPartnerAcc 
        ? (details.clientTradeName || fetchedProfile.entityName || "") 
        : (details.clientTradeName || fetchedProfile.entityName || (clientFullName ? `${clientFullName} Business` : "ScopeShield"));
      const fallbackLegal = isPartnerAcc 
        ? (details.clientLegalName || clientFullName || "") 
        : (details.clientLegalName || fetchedProfile.entityName || clientFullName || "ScopeShield Inc.");
      const fallbackContact = isPartnerAcc 
        ? clientFullName 
        : (mySigner?.name || details.clientContactName || clientFullName || "Pamela Noel");

      setEffectiveDate(details.effectiveDate || new Date().toISOString().substring(0, 10));
      setClientLegalName(details.clientLegalName || fallbackLegal);
      setClientTradeName(details.clientTradeName || fallbackEntity);
      setClientEntityType(details.clientEntityType || "Corporation");
      setClientJurisdiction(details.clientJurisdiction || (isPartnerAcc ? "United States" : "United States"));
      setClientAddress(details.clientAddress || "");
      setClientContactName(details.clientContactName || fallbackContact);
      setClientEmail(details.clientEmail || userEmail || fetchedProfile.email || "");
      setSignerTitle(mySigner?.title || details.signerTitle || (isPartnerAcc ? "Authorized Representative" : "Authorized Representative"));
      setStrategyPeriod(details.strategyPeriod || (isPartnerAcc ? "Strategic Collaboration" : "Initial 6-Month Strategy"));
      setConfidentialityPeriod(details.confidentialityPeriod || "5 years");
      setApprovedWebsites(details.approvedWebsites || "");
      setShopifySite(details.shopifySite || "");

    } catch (error: any) {
      console.error("Error checking access:", error);
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const getPlanPrice = () => {
    if (isPartnership || isNda) {
      return "Strategic Partnership (No Service Fees)";
    }
    if (profile?.contractDetails?.monthlyFee) {
      return profile.contractDetails.monthlyFee;
    }
    if (isCommissionBased) {
      return "Commission-Based";
    }
    const price = profile?.customPrice ?? profile?.custom_price;
    if (price !== null && price !== undefined) {
      if (price === 0) {
        return "Commission-Based";
      }
      return `$${price} USD/month`;
    }
    switch (profile?.plan) {
      case "partnership":
      case "nda":
        return "Strategic Partnership (No Service Fees)";
      case "single":
        return "$888 USD/month";
      case "triple":
        return "$2,664 USD/month";
      case "full":
        return "$3,996 USD/month";
      case "amazon":
        return "$999 USD/month";
      case "advertising": {
        const channelsCount = (profile?.selectedServices || []).filter((s: string) => s.startsWith("channel-")).length;
        if (channelsCount === 1) return "$999 USD/month";
        if (channelsCount === 2) return "$1,498 USD/month";
        if (channelsCount === 3) return "$1,978 USD/month";
        if (channelsCount === 4) return "$2,356 USD/month";
        if (channelsCount === 5) return "$2,650 USD/month";
        if (channelsCount === 6) return "$2,957 USD/month";
        if (channelsCount === 7) return "$3,450 USD/month";
        return "$999 USD/month";
      }
      default:
        return isCommissionBased ? "Commission-Based" : "$888 USD/month";
    }
  };

  const handleSign = async () => {
    const resolvedJurisdiction = clientJurisdiction.trim() || (isPartnership || isNda ? "United States" : "California, USA");
    const resolvedAddress = clientAddress.trim() || "United States";
    const resolvedContactName = clientContactName.trim() || clientLegalName.trim() || signatureName.trim();

    if (!effectiveDate) {
      toast.error("Please select an Effective Date");
      return;
    }
    if (!clientLegalName.trim()) {
      toast.error("Please enter your Client Legal Name");
      return;
    }
    if (!agreed) {
      toast.error("Please agree to the terms first");
      return;
    }

    if (!signatureName.trim()) {
      toast.error("Please type your full name to sign the agreement");
      return;
    }

    setSigning(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const contractDetails = {
        ...(profile?.contractDetails || {}),
        effectiveDate,
        clientLegalName: clientLegalName.trim(),
        clientTradeName: clientTradeName.trim(),
        clientEntityType: clientEntityType.trim() || "Corporation",
        clientJurisdiction: resolvedJurisdiction,
        clientAddress: resolvedAddress,
        clientContactName: resolvedContactName,
        clientEmail: clientEmail.trim(),
        signerTitle: signerTitle.trim() || "Authorized Signatory",
        approvedWebsites: approvedWebsites.trim(),
        shopifySite: shopifySite.trim(),
        strategyPeriod: strategyPeriod.trim(),
        confidentialityPeriod: confidentialityPeriod.trim(),
      };

      // Only include clientId if explicitly in admin view mode with a param clientId
      const requestBody: Record<string, any> = {
        action: "sign_contract",
        signature: signatureName.trim(),
        signerName: signatureName.trim(),
        signerTitle: signerTitle.trim() || "Authorized Signatory",
        signerEmail: currentSignerEmail || session.user.email,
        contractDetails,
      };
      if (isViewMode && searchParams.get("clientId")) {
        requestBody.clientId = searchParams.get("clientId");
      }

      const response = await supabase.functions.invoke("update-client-status", {
        body: requestBody,
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.error) {
        let errorMsg = response.error.message || "Failed to sign contract";
        try {
          if (response.error.context && typeof response.error.context.json === "function") {
            const body = await response.error.context.json();
            if (body?.error) errorMsg = body.error;
          }
        } catch (_) {}
        throw new Error(errorMsg);
      }
      if (response.data?.error) throw new Error(response.data.error);

      toast.success("Agreement signed successfully!");

      await checkAccess();
      navigate("/dashboard");
    } catch (error: any) {
      console.error("Error signing contract:", error);
      toast.error(error.message || "Failed to sign contract");
    } finally {
      setSigning(false);
    }
  };

  const renderServicePackages = () => {
    const packages = profile?.contractDetails?.servicePackages;
    if (!packages || !Array.isArray(packages) || packages.length === 0) return null;

    return (
      <div className="mt-4 border border-border rounded-xl overflow-hidden bg-card text-card-foreground shadow-xs">
        <div className="bg-muted/50 border-b border-border px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" aria-hidden="true" />
            <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider">
              Exhibit A — Scope of Services & Deliverable Packages
            </h4>
          </div>
          <Badge variant="outline" className="bg-card text-primary border-primary/30 text-xs font-medium">
            4 Core Packages
          </Badge>
        </div>
        <div className="divide-y divide-border p-4 space-y-4">
          {packages.map((pkg: any, idx: number) => (
            <div key={idx} className={idx > 0 ? "pt-4" : ""}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-foreground text-sm">{pkg.package}</span>
                  <Badge variant="secondary" className="text-[10px] py-0 px-1.5">{pkg.type}</Badge>
                </div>
                <span className="font-bold text-xs text-primary dark:text-indigo-400 sm:text-sm">{pkg.pricing}</span>
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pl-2 text-xs text-muted-foreground">
                {pkg.deliverables?.map((d: string, dIdx: number) => (
                  <li key={dIdx} className="flex items-start gap-1.5">
                    <span className="text-emerald-500 font-bold leading-none mt-0.5">✓</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderPaymentSchedule = () => {
    const schedule = profile?.contractDetails?.paymentSchedule;
    if (!schedule || !Array.isArray(schedule) || schedule.length === 0) return null;

    return (
      <div className="mt-4 border border-border rounded-xl overflow-hidden bg-card text-card-foreground shadow-xs">
        <div className="bg-muted/50 border-b border-border px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-primary" aria-hidden="true" />
            <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider">
              Six-Month Payment Schedule & Milestone Breakdown
            </h4>
          </div>
          <Badge variant="outline" className="bg-card text-primary border-primary/30 text-xs font-medium">
            Total: {profile?.contractDetails?.totalContractValue || "$17,432 USD"}
          </Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm" aria-label="Payment Schedule Breakdown">
            <thead>
              <tr className="bg-muted/30 border-b border-border text-xs text-muted-foreground font-semibold uppercase">
                <th scope="col" className="px-4 py-2.5 text-left">Payment Period</th>
                <th scope="col" className="px-4 py-2.5 text-left">Amount (USD)</th>
                <th scope="col" className="px-4 py-2.5 text-left">Due Date / Terms</th>
                <th scope="col" className="px-4 py-2.5 text-left">Scope / Deliverable Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {schedule.map((item: any, idx: number) => (
                <tr key={idx} className={idx === 0 ? "bg-amber-500/10 font-medium" : "hover:bg-muted/30"}>
                  <td className="px-4 py-3 font-semibold text-foreground flex items-center gap-2">
                    {idx === 0 && <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />}
                    {item.period}
                  </td>
                  <td className="px-4 py-3 font-bold text-primary dark:text-indigo-400">{item.amount}</td>
                  <td className="px-4 py-3 text-foreground">
                    <span className={idx === 0 ? "inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-500/20 text-amber-700 dark:text-amber-300" : ""}>
                      {item.due}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{item.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderBankTransferDetails = () => {
    const bank = profile?.contractDetails?.bankTransferDetails;
    if (!bank) return null;

    return (
      <div className="mt-4 border border-emerald-500/30 rounded-xl overflow-hidden bg-gradient-to-br from-emerald-500/5 via-card to-teal-500/5 p-5 shadow-xs text-card-foreground">
        <div className="flex items-center justify-between pb-3 border-b border-emerald-500/20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Landmark className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-foreground text-sm">Domestic ACH / Wire Bank Transfer Instructions</h4>
                <Badge className="bg-emerald-600 text-white text-[10px] py-0 px-2 font-medium">Approved Method</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Send invoice payments via domestic ACH or Fedwire using the details below
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-xs">
          <div className="p-3 bg-muted/40 rounded-lg border border-border shadow-2xs space-y-1">
            <span className="text-muted-foreground font-medium block uppercase tracking-wider text-[10px]">Beneficiary Legal Name</span>
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground text-sm">{bank.name}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Copy Beneficiary Name"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                onClick={() => copyToClipboard(bank.name, "bank-name")}
              >
                {copiedField === "bank-name" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span className="sr-only">Copy Beneficiary Name</span>
              </Button>
            </div>
          </div>

          <div className="p-3 bg-muted/40 rounded-lg border border-border shadow-2xs space-y-1">
            <span className="text-muted-foreground font-medium block uppercase tracking-wider text-[10px]">Account Type</span>
            <span className="font-semibold text-foreground text-sm block">{bank.accountType}</span>
          </div>

          <div className="p-3 bg-muted/40 rounded-lg border border-border shadow-2xs space-y-1">
            <span className="text-muted-foreground font-medium block uppercase tracking-wider text-[10px]">Routing Number (Wire & ACH)</span>
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono font-bold text-foreground text-base">{bank.routingNumber}</span>
                <span className="block text-[11px] text-muted-foreground mt-0.5">{bank.routingBank}</span>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Copy Routing Number"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                onClick={() => copyToClipboard(bank.routingNumber, "bank-routing")}
              >
                {copiedField === "bank-routing" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span className="sr-only">Copy Routing Number</span>
              </Button>
            </div>
          </div>

          <div className="p-3 bg-muted/40 rounded-lg border border-border shadow-2xs space-y-1">
            <span className="text-muted-foreground font-medium block uppercase tracking-wider text-[10px]">Account Number</span>
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-foreground text-base">{bank.accountNumber}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Copy Account Number"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                onClick={() => copyToClipboard(bank.accountNumber, "bank-account")}
              >
                {copiedField === "bank-account" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span className="sr-only">Copy Account Number</span>
              </Button>
            </div>
          </div>

          <div className="p-3 bg-muted/40 rounded-lg border border-border shadow-2xs space-y-1 md:col-span-2">
            <span className="text-muted-foreground font-medium block uppercase tracking-wider text-[10px]">Beneficiary Institution Address</span>
            <div className="flex items-center justify-between">
              <span className="text-foreground">{bank.address}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Copy Beneficiary Address"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                onClick={() => copyToClipboard(bank.address, "bank-address")}
              >
                {copiedField === "bank-address" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span className="sr-only">Copy Beneficiary Address</span>
              </Button>
            </div>
          </div>

          {bank.swiftBic && (
            <div className="p-3 bg-muted/40 rounded-lg border border-border shadow-2xs space-y-1 md:col-span-2">
              <span className="text-muted-foreground font-medium block uppercase tracking-wider text-[10px]">Swift / BIC (For International Reference)</span>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-foreground">{bank.swiftBic}</span>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Copy Swift/BIC code"
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                  onClick={() => copyToClipboard(bank.swiftBic, "bank-swift")}
                >
                  {copiedField === "bank-swift" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span className="sr-only">Copy Swift/BIC code</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderAgreementDetailsTable = () => {
    if (isPartnership || isNda) {
      if (isViewMode) {
        return (
          <div className="mb-6 overflow-hidden border border-border rounded-xl bg-card text-card-foreground shadow-xs print:shadow-none print:border-slate-300 print:bg-white">
            <div className="bg-purple-500/10 border-b border-purple-500/20 px-4 py-3 print:bg-slate-100 print:border-slate-300 flex items-center justify-between">
              <h3 className="font-bold text-foreground text-sm tracking-wide uppercase print:text-slate-900">Partnership & NDA Details</h3>
              <Badge variant="outline" className="border-purple-500/40 text-purple-600 dark:text-purple-400 bg-purple-500/10 text-xs font-semibold">Mutual NDA</Badge>
            </div>
            <table className="w-full text-sm" aria-label="Partnership and NDA Details">
              <thead>
                <tr className="bg-muted/30 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider print:border-slate-300 print:bg-transparent">
                  <th scope="col" className="px-4 py-2.5 text-left w-1/2 print:text-slate-700">Field</th>
                  <th scope="col" className="px-4 py-2.5 text-left w-1/2 print:text-slate-700">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border print:divide-slate-200">
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800 w-1/2">Effective Date</td>
                  <td className="px-4 py-3 text-foreground w-1/2">{effectiveDate}</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Partner Legal Name</td>
                  <td className="px-4 py-3 text-foreground font-medium">{clientLegalName}</td>
                </tr>
                {clientTradeName && (
                  <tr>
                    <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Partner Trade Name / Brand</td>
                    <td className="px-4 py-3 text-foreground">{clientTradeName}</td>
                  </tr>
                )}
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Partner Jurisdiction</td>
                  <td className="px-4 py-3 text-foreground">{clientJurisdiction}</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Partner Address</td>
                  <td className="px-4 py-3 text-foreground">{clientAddress}</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Partner Contact Name</td>
                  <td className="px-4 py-3 text-foreground">{clientContactName}</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Partner Email</td>
                  <td className="px-4 py-3 text-foreground">{clientEmail}</td>
                </tr>
                <tr className="bg-muted/20 print:bg-transparent">
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Legal Name</td>
                  <td className="px-4 py-3 text-foreground">Sienvi Agency</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Description</td>
                  <td className="px-4 py-3 text-foreground">AI automation, software engineering, digital optimization, and business consulting</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Jurisdiction</td>
                  <td className="px-4 py-3 text-foreground">British Columbia, Canada</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Principal Office</td>
                  <td className="px-4 py-3 text-foreground">9194 Tronson Road, Vernon, BC, V1H1E2</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Email</td>
                  <td className="px-4 py-3 text-foreground">info@sienvi.com</td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agreement Purpose</td>
                  <td className="px-4 py-3 text-foreground font-medium text-purple-600 dark:text-purple-400 print:text-slate-800">
                    Confidentiality, Non-Use, Non-Build & Feedback Collaboration
                  </td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Financial Obligations</td>
                  <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-semibold print:text-slate-800">
                    None (Strategic Partnership — Zero Subscription or Monthly Service Fees)
                  </td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Confidentiality Survival Period</td>
                  <td className="px-4 py-3 text-foreground">{confidentialityPeriod}</td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      }

      return (
        <div className="mb-6 overflow-hidden border border-border rounded-xl bg-card text-card-foreground shadow-xs print:border-slate-300">
          <div className="bg-purple-500/10 border-b border-purple-500/20 px-4 py-3 flex items-center justify-between">
            <h3 className="font-bold text-foreground text-sm tracking-wide uppercase">Partnership & NDA Details</h3>
            <Badge variant="outline" className="border-purple-500/40 text-purple-600 dark:text-purple-400 bg-purple-500/10 text-xs font-semibold">Mutual NDA</Badge>
          </div>
          <table className="w-full text-sm" aria-label="Partnership and NDA Form Details">
            <thead>
              <tr className="bg-muted/30 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th scope="col" className="px-4 py-2.5 text-left w-1/2">Field</th>
                <th scope="col" className="px-4 py-2.5 text-left w-1/2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1 w-1/2">
                  Effective Date <span className="text-destructive">*</span>
                </td>
                <td className="px-4 py-2 w-1/2">
                  <Input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    required
                  />
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                  Partner Legal Name <span className="text-destructive">*</span>
                </td>
                <td className="px-4 py-2">
                  <Input
                    placeholder="e.g. Corey Robert Rickett"
                    value={clientLegalName}
                    onChange={(e) => setClientLegalName(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    required
                  />
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Partner Trade Name / Brand (if applicable)</td>
                <td className="px-4 py-2">
                  <Input
                    placeholder="e.g. Company Name"
                    value={clientTradeName}
                    onChange={(e) => setClientTradeName(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  />
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                  Partner Jurisdiction <span className="text-destructive">*</span>
                </td>
                <td className="px-4 py-2">
                  <Input
                    placeholder="e.g., California, USA or United States"
                    value={clientJurisdiction}
                    onChange={(e) => setClientJurisdiction(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    required
                  />
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                  Partner Address <span className="text-destructive">*</span>
                </td>
                <td className="px-4 py-2">
                  <Input
                    placeholder="Full address / City, State, ZIP"
                    value={clientAddress}
                    onChange={(e) => setClientAddress(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    required
                  />
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                  Partner Contact Name <span className="text-destructive">*</span>
                </td>
                <td className="px-4 py-2">
                  <Input
                    placeholder="Full Contact Name"
                    value={clientContactName}
                    onChange={(e) => setClientContactName(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    required
                  />
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Partner Email</td>
                <td className="px-4 py-2">
                  <Input
                    type="email"
                    value={clientEmail}
                    readOnly
                    disabled
                    className="max-w-md h-9 text-sm bg-muted/50 text-muted-foreground cursor-not-allowed border-border"
                  />
                </td>
              </tr>
              <tr className="bg-muted/20">
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Legal Name</td>
                <td className="px-4 py-3 text-foreground">Sienvi Agency</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Jurisdiction</td>
                <td className="px-4 py-3 text-foreground">British Columbia, Canada</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Email</td>
                <td className="px-4 py-3 text-foreground">info@sienvi.com</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agreement Purpose</td>
                <td className="px-4 py-3 font-medium text-purple-600 dark:text-purple-400">
                  Confidentiality, Non-Use, Non-Build & Feedback Collaboration
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Financial Terms</td>
                <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-semibold">
                  None (Strategic Partnership — Zero Subscription or Monthly Service Fees)
                </td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Confidentiality Survival Period</td>
                <td className="px-4 py-2">
                  <Input
                    placeholder="e.g., 5 years"
                    value={confidentialityPeriod}
                    onChange={(e) => setConfidentialityPeriod(e.target.value)}
                    className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      );
    }

    if (isViewMode) {
      return (
        <div className="mb-6 overflow-hidden border border-border rounded-xl bg-card text-card-foreground shadow-xs print:shadow-none print:border-slate-300 print:bg-white">
          <div className="bg-muted/50 border-b border-border px-4 py-3 print:bg-slate-100 print:border-slate-300 flex items-center justify-between">
            <h3 className="font-bold text-foreground text-sm tracking-wide uppercase print:text-slate-900">Agreement Details</h3>
            <Badge variant="outline" className="border-border text-foreground text-xs font-semibold bg-muted/60">Standard Service Agreement</Badge>
          </div>
          <table className="w-full text-sm" aria-label="Agreement Details">
            <thead>
              <tr className="bg-muted/30 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider print:border-slate-300 print:bg-transparent">
                <th scope="col" className="px-4 py-2.5 text-left w-1/2 print:text-slate-700">Field</th>
                <th scope="col" className="px-4 py-2.5 text-left w-1/2 print:text-slate-700">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border print:divide-slate-200">
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800 w-1/2">Effective Date</td>
                <td className="px-4 py-3 text-foreground w-1/2">{effectiveDate}</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Legal Name</td>
                <td className="px-4 py-3 text-foreground font-semibold">{clientLegalName}</td>
              </tr>
              {(clientEntityType || profile?.contractDetails?.clientEntityType) && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Entity Type</td>
                  <td className="px-4 py-3 text-foreground font-medium">{clientEntityType || profile?.contractDetails?.clientEntityType}</td>
                </tr>
              )}
              {clientTradeName && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Trade Name / DBA, if applicable</td>
                  <td className="px-4 py-3 text-foreground">{clientTradeName}</td>
                </tr>
              )}
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Jurisdiction</td>
                <td className="px-4 py-3 text-foreground">{clientJurisdiction}</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Address</td>
                <td className="px-4 py-3 text-foreground">{clientAddress}</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Contact Name</td>
                <td className="px-4 py-3 text-foreground">{clientContactName}</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Client Email</td>
                <td className="px-4 py-3 text-foreground">{clientEmail}</td>
              </tr>
              {approvedWebsites && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Approved Website(s)</td>
                  <td className="px-4 py-3 text-foreground">{approvedWebsites}</td>
                </tr>
              )}
              {shopifySite && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Shopify Site for AI Assistant</td>
                  <td className="px-4 py-3 text-foreground">{shopifySite}</td>
                </tr>
              )}
              <tr className="bg-muted/20 print:bg-transparent">
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Legal Name</td>
                <td className="px-4 py-3 text-foreground">Sienvi Agency</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Description</td>
                <td className="px-4 py-3 text-foreground">AI automation, search optimization, digital advertising, and business consulting</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Jurisdiction</td>
                <td className="px-4 py-3 text-foreground">British Columbia, Canada</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Principal Office</td>
                <td className="px-4 py-3 text-foreground">9194 Tronson Road, Vernon, BC, V1H1E2</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Agency Email</td>
                <td className="px-4 py-3 text-foreground">info@sienvi.com</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Initial Term</td>
                <td className="px-4 py-3 text-foreground">{initialTerm}</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Month-to-Month Renewal</td>
                <td className="px-4 py-3 text-foreground">Yes, after the Initial Term</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Notice Period</td>
                <td className="px-4 py-3 text-foreground">{noticePeriod} written notice</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Monthly Fee</td>
                <td className="px-4 py-3 text-primary dark:text-indigo-400 font-semibold print:text-slate-800">{getPlanPrice()}</td>
              </tr>
              {profile?.contractDetails?.setupFee && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">One-Time Setup Fee</td>
                  <td className="px-4 py-3 text-primary dark:text-indigo-400 font-semibold print:text-slate-800">{profile.contractDetails.setupFee}</td>
                </tr>
              )}
              {profile?.contractDetails?.initialPayment && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Initial Payment (Due Upon Signing)</td>
                  <td className="px-4 py-3 text-amber-600 dark:text-amber-400 font-bold print:text-slate-800">{profile.contractDetails.initialPayment}</td>
                </tr>
              )}
              {profile?.contractDetails?.totalContractValue && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Six-Month Base Contract Value</td>
                  <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-bold print:text-slate-800">{profile.contractDetails.totalContractValue}</td>
                </tr>
              )}
              {profile?.contractDetails?.commissionTerms && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Lead Generation Commissions</td>
                  <td className="px-4 py-3 text-primary dark:text-indigo-400 font-medium print:text-slate-800">{profile.contractDetails.commissionTerms}</td>
                </tr>
              )}
              {profile?.contractDetails?.compensationStructure && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Compensation Breakdown</td>
                  <td className="px-4 py-3 text-foreground print:text-slate-800 leading-relaxed">{profile.contractDetails.compensationStructure}</td>
                </tr>
              )}
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Billing and Due Date</td>
                <td className="px-4 py-3 text-foreground">{billingTerms}</td>
              </tr>
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Service Delivery</td>
                <td className="px-4 py-3 text-foreground">{serviceDelivery}</td>
              </tr>
              {strategyPeriod && (
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Strategy Discussion Date / Period</td>
                  <td className="px-4 py-3 text-foreground">{strategyPeriod}</td>
                </tr>
              )}
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground print:text-slate-800">Confidentiality Survival Period</td>
                <td className="px-4 py-3 text-foreground">{confidentialityPeriod}</td>
              </tr>
            </tbody>
          </table>
          {renderServicePackages()}
          {renderPaymentSchedule()}
          {renderBankTransferDetails()}
        </div>
      );
    }

    return (
      <div className="mb-6 overflow-hidden border border-border rounded-xl bg-card text-card-foreground shadow-xs print:border-slate-300">
        <div className="bg-muted/50 border-b border-border px-4 py-3">
          <h3 className="font-bold text-foreground text-sm tracking-wide uppercase">Agreement Details</h3>
        </div>
        <table className="w-full text-sm" aria-label="Agreement Configuration Details">
          <thead>
            <tr className="bg-muted/30 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <th scope="col" className="px-4 py-2.5 text-left w-1/2">Field</th>
              <th scope="col" className="px-4 py-2.5 text-left w-1/2">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1 w-1/2">
                Effective Date <span className="text-destructive">*</span>
              </td>
              <td className="px-4 py-2 w-1/2">
                <Input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  required
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                Client Legal Name <span className="text-destructive">*</span>
              </td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., Acme Corporation LLC"
                  value={clientLegalName}
                  onChange={(e) => setClientLegalName(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  required
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                Client Entity Type <span className="text-destructive">*</span>
              </td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., Corporation, LLC, Sole Proprietorship"
                  value={clientEntityType}
                  onChange={(e) => setClientEntityType(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  required
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Client Trade Name / DBA, if applicable</td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., Acme Labs"
                  value={clientTradeName}
                  onChange={(e) => setClientTradeName(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                Client Jurisdiction <span className="text-destructive">*</span>
              </td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., Delaware, USA or United States"
                  value={clientJurisdiction}
                  onChange={(e) => setClientJurisdiction(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  required
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                Client Address <span className="text-destructive">*</span>
              </td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., 123 Main St, Suite 100, New York, NY 10001"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  required
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-foreground flex items-center gap-1">
                Client Contact Name <span className="text-destructive">*</span>
              </td>
              <td className="px-4 py-2">
                <Input
                  placeholder="Full Name"
                  value={clientContactName}
                  onChange={(e) => setClientContactName(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                  required
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Client Email</td>
              <td className="px-4 py-2">
                <Input
                  type="email"
                  value={clientEmail}
                  readOnly
                  disabled
                  className="max-w-md h-9 text-sm bg-muted/50 text-muted-foreground cursor-not-allowed border-border"
                />
              </td>
            </tr>
            {profile?.contractDetails?.uploadedContractUrl && (
              <>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Approved Website(s)</td>
                  <td className="px-4 py-2">
                    <Input
                      placeholder="e.g., www.example.com"
                      value={approvedWebsites}
                      onChange={(e) => setApprovedWebsites(e.target.value)}
                      className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    />
                  </td>
                </tr>
                <tr>
                  <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Shopify Site for AI Assistant</td>
                  <td className="px-4 py-2">
                    <Input
                      placeholder="e.g., mystore.myshopify.com"
                      value={shopifySite}
                      onChange={(e) => setShopifySite(e.target.value)}
                      className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                    />
                  </td>
                </tr>
              </>
            )}
            <tr className="bg-muted/20">
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Legal Name</td>
              <td className="px-4 py-3 text-foreground">Sienvi Agency</td>
            </tr>
            <tr className="bg-muted/20">
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Description</td>
              <td className="px-4 py-3 text-foreground">AI automation, search optimization, digital advertising, and business consulting</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Jurisdiction</td>
              <td className="px-4 py-3 text-foreground">British Columbia, Canada</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Principal Office</td>
              <td className="px-4 py-3 text-foreground">9194 Tronson Road, Vernon, BC, V1H1E2</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Agency Email</td>
              <td className="px-4 py-3 text-foreground">info@sienvi.com</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Initial Term</td>
              <td className="px-4 py-3 text-foreground">{initialTerm}</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Month-to-Month Renewal</td>
              <td className="px-4 py-3 text-foreground">Yes, after the Initial Term</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Notice Period</td>
              <td className="px-4 py-3 text-foreground">{noticePeriod} written notice</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Monthly Fee</td>
              <td className="px-4 py-3 text-primary dark:text-indigo-400 font-semibold">{getPlanPrice()}</td>
            </tr>
            {profile?.contractDetails?.setupFee && (
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">One-Time Setup Fee</td>
                <td className="px-4 py-3 text-primary dark:text-indigo-400 font-semibold">{profile.contractDetails.setupFee}</td>
              </tr>
            )}
            {profile?.contractDetails?.initialPayment && (
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Initial Payment (Due Upon Signing)</td>
                <td className="px-4 py-3 text-amber-600 dark:text-amber-400 font-bold">{profile.contractDetails.initialPayment}</td>
              </tr>
            )}
            {profile?.contractDetails?.totalContractValue && (
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Six-Month Base Contract Value</td>
                <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-bold">{profile.contractDetails.totalContractValue}</td>
              </tr>
            )}
            {profile?.contractDetails?.commissionTerms && (
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Lead Generation Commissions</td>
                <td className="px-4 py-3 text-primary dark:text-indigo-400 font-medium">{profile.contractDetails.commissionTerms}</td>
              </tr>
            )}
            {profile?.contractDetails?.compensationStructure && (
              <tr>
                <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Compensation Breakdown</td>
                <td className="px-4 py-3 text-foreground leading-relaxed">{profile.contractDetails.compensationStructure}</td>
              </tr>
            )}
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Billing and Due Date</td>
              <td className="px-4 py-3 text-foreground">{billingTerms}</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Service Delivery</td>
              <td className="px-4 py-3 text-foreground">{serviceDelivery}</td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Strategy Discussion Date / Period</td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., June 2026 or leave blank"
                  value={strategyPeriod}
                  onChange={(e) => setStrategyPeriod(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                />
              </td>
            </tr>
            <tr>
              <td scope="row" className="px-4 py-3 font-semibold text-muted-foreground">Confidentiality Survival Period</td>
              <td className="px-4 py-2">
                <Input
                  placeholder="e.g., 5 years"
                  value={confidentialityPeriod}
                  onChange={(e) => setConfidentialityPeriod(e.target.value)}
                  className="max-w-md h-9 text-sm bg-background border-input text-foreground"
                />
              </td>
            </tr>
          </tbody>
        </table>
        {renderServicePackages()}
        {renderPaymentSchedule()}
        {renderBankTransferDetails()}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </main>
        <Footer />
      </div>
    );
  }

  if (alreadySigned) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground transition-colors">
        <Navbar />
        <main className="flex-1 container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto"
          >
            <Card>
              <CardHeader className="text-center">
                <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
                <CardTitle>Contract Already Signed</CardTitle>
                <CardDescription>
                  You have already signed the service agreement.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-center flex flex-col sm:flex-row justify-center gap-4">
                <Button variant="outline" onClick={() => window.open(paramClientId ? `/contract?view=true&clientId=${paramClientId}` : "/contract?view=true", "_blank")}>
                  View Signed Copy
                </Button>
                <Button onClick={() => paramClientId ? navigate(`/admin/clients/${paramClientId}`) : navigate("/dashboard")}>
                  {paramClientId ? "Return to Client Workspace" : "Go to Dashboard"}
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </main>
        <Footer />
      </div>
    );
  }

  const handleBackNavigation = () => {
    if (paramClientId) {
      navigate(`/admin/clients/${paramClientId}`);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-colors print:bg-white print:text-black print:min-h-0">
      <div className="print:hidden">
        <Navbar />
      </div>
      <main className="flex-1 container mx-auto px-4 py-8 print:py-0 print:px-0">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto space-y-6 print:space-y-0"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between gap-4 print:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBackNavigation}
              className="bg-card hover:bg-accent border-border shadow-2xs font-medium text-xs rounded-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              {paramClientId ? "Back to Client" : "Back"}
            </Button>

            {(isViewMode || alreadySigned) && (
              <Badge variant="outline" className="text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-xs px-2.5 py-1 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Executed & Archived
              </Badge>
            )}
          </div>

          <div className="text-center space-y-2 print:hidden">
            {isPartnership ? (
              <Badge className="bg-purple-600 hover:bg-purple-700 text-white font-semibold px-3 py-1">
                {isViewMode || alreadySigned ? "Executed Partnership NDA" : "Partnership NDA"}
              </Badge>
            ) : isViewMode || alreadySigned ? (
              <Badge variant="secondary" className="bg-muted text-foreground font-semibold px-3 py-1 border border-border">
                Executed Agreement Record
              </Badge>
            ) : (
              <Badge className="bg-primary text-primary-foreground font-semibold px-3 py-1">
                Step 2 of 4
              </Badge>
            )}
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              {isPartnership
                ? "Confidentiality & Non-Disclosure Agreement"
                : isAmazonContract
                ? "Business Agreement"
                : "Client Service Agreement"}
            </h1>
            <p className="text-muted-foreground max-w-lg mx-auto text-sm">
              {isPartnership
                ? (isViewMode || alreadySigned
                    ? "Executed copy of the Confidentiality, Non-Use, Non-Build & Feedback Agreement."
                    : "Please review and digitally sign the Confidentiality, Non-Use, Non-Build & Feedback Agreement to confirm our strategic partnership.")
                : (isViewMode || alreadySigned
                    ? "Legally executed copy of the Client Service Agreement and onboarding terms."
                    : "Please review and sign the agreement to continue.")}
            </p>
          </div>

          {/* Contract Content */}
          <Card className="print:border-none print:shadow-none print:bg-white">
            <CardHeader className="print:p-0 print:pb-4">
              <div className="flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-primary print:hidden" />
                <CardTitle className="print:text-xl print:font-bold">
                  {isPartnership
                    ? (profile?.contractDetails?.uploadedContractName || "CHEERCPT — Confidentiality, Non-Use, Non-Build & Feedback Agreement")
                    : isAmazonContract 
                    ? "Business Agreement for Amazon Advertising Services" 
                    : "Client Service Agreement"}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="prose prose-sm max-w-none print:p-0">
              {profile?.contractDetails?.uploadedContractUrl ? (() => {
                const rawContractUrl = profile.contractDetails.uploadedContractUrl;
                const fileName = profile.contractDetails.uploadedContractName || "Service Agreement";
                const fileType = getContractFileType(rawContractUrl, fileName);
                const isPdf = fileType === "pdf";
                const isDocx = fileType === "docx";

                return (
                  <>
                    {/* Show agreement details: static in view mode, editable in signing mode */}
                    {renderAgreementDetailsTable()}
                    
                    {profile?.contractDetails?.uploadedProposalUrl && (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 mb-4 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-r from-indigo-50/90 to-blue-50/60 dark:from-indigo-950/40 dark:to-blue-950/30 shadow-xs print:hidden">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge className="bg-indigo-600 text-white text-[10px] py-0 px-2 font-semibold">PROPOSAL</Badge>
                              <p className="font-semibold text-sm text-foreground">
                                {profile.contractDetails.uploadedProposalName || "B2B Revenue Pipeline & Wholesale Portal Proposal"}
                              </p>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Comprehensive proposal outlining project scope, revenue architecture, and delivery timeline
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openContractDocument(profile.contractDetails.uploadedProposalUrl, "proposal")}
                          className="bg-card hover:bg-accent text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 shrink-0 font-medium text-xs shadow-2xs"
                        >
                          <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                          View Proposal PDF
                        </Button>
                      </div>
                    )}

                    <h3 className="font-semibold text-base mt-4 mb-2">Contract Document</h3>

                    {resolvingContractUrl ? (
                      <div className="flex items-center justify-center p-12 rounded-lg border bg-muted/30 mb-6">
                        <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
                        <span className="text-sm text-muted-foreground">Loading secure contract document...</span>
                      </div>
                    ) : !resolvedContractUrl ? (
                      <div className="text-center p-8 rounded-lg border bg-muted/30 text-muted-foreground mb-6 space-y-3">
                        <p className="font-medium text-foreground">{contractUrlError || "Unable to load contract document"}</p>
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => loadSignedContractUrl(rawContractUrl)}
                          >
                            Retry
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            onClick={() => openContractDocument(rawContractUrl, fileName)}
                          >
                            <Download className="w-3.5 h-3.5 mr-1.5" />
                            Download Original Document
                          </Button>
                        </div>
                      </div>
                    ) : isPdf ? (
                      <div className="w-full rounded-lg border overflow-hidden bg-white mb-6 print:border-none print:rounded-none print:overflow-visible print:mb-0">
                        {/* Quick Jump & Document Toolbar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-100/90 border-b border-slate-200 text-xs print:hidden">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                              <FileText className="w-3.5 h-3.5 text-indigo-600" />
                              Quick Jump:
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs bg-white hover:bg-slate-50"
                                onClick={() => {
                                  document.getElementById("pdf-page-1")?.scrollIntoView({ behavior: "smooth" });
                                }}
                              >
                                Page 1 (Overview)
                              </Button>
                              {pdfNumPages >= 28 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs bg-white hover:bg-slate-50"
                                  onClick={() => {
                                    document.getElementById("pdf-page-28")?.scrollIntoView({ behavior: "smooth" });
                                  }}
                                >
                                  Page 28 (Signatures)
                                </Button>
                              )}
                              {pdfNumPages >= 33 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs bg-white hover:bg-slate-50"
                                  onClick={() => {
                                    document.getElementById("pdf-page-33")?.scrollIntoView({ behavior: "smooth" });
                                  }}
                                >
                                  Page 33 (Exhibit B)
                                </Button>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {pdfNumPages > 0 && (
                              <Badge variant="secondary" className="text-[11px] font-normal">
                                {pdfNumPages} Pages Total
                              </Badge>
                            )}
                            <button
                              type="button"
                              onClick={() => openContractDocument(rawContractUrl, fileName)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors shadow-2xs cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download Original PDF
                            </button>
                          </div>
                        </div>

                        <div className="max-h-[650px] overflow-y-auto print:max-h-none print:overflow-visible">
                          <Document
                            file={resolvedContractUrl}
                            onLoadSuccess={onPdfLoadSuccess}
                            loading={
                              <div className="flex items-center justify-center p-12">
                                <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
                                <span className="text-sm text-muted-foreground">Loading contract...</span>
                              </div>
                            }
                            error={
                              <div className="text-center p-8 text-muted-foreground">
                                <p className="font-medium">Unable to load PDF</p>
                                <button
                                  type="button"
                                  onClick={() => openContractDocument(rawContractUrl, fileName)}
                                  className="text-primary hover:underline text-sm mt-2 inline-block cursor-pointer"
                                >
                                  Download document instead →
                                </button>
                              </div>
                            }
                          >
                            {Array.from(new Array(pdfNumPages), (_, i) => (
                              <div key={`page_${i + 1}`} id={`pdf-page-${i + 1}`} className="border-b border-slate-100 last:border-b-0 print:border-b-0 print:break-after-page">
                                <Page
                                  pageNumber={i + 1}
                                  width={680}
                                  renderTextLayer={true}
                                  renderAnnotationLayer={true}
                                />
                              </div>
                            ))}
                          </Document>
                        </div>
                      </div>
                    ) : isDocx ? (() => {
                      const viewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(resolvedContractUrl)}`;
                      return (
                        <>
                          <div className="w-full rounded-lg border overflow-hidden bg-white mb-6 print:hidden">
                            <iframe
                              src={viewerUrl}
                              className="w-full h-[650px] border-none min-h-[600px]"
                              title="Service Agreement"
                            />
                            <div className="flex items-center justify-center gap-2 py-2 bg-muted/50 border-t">
                              <button
                                type="button"
                                onClick={() => openContractDocument(rawContractUrl, fileName)}
                                className="text-xs text-primary hover:underline cursor-pointer"
                              >
                                Download original document: {fileName}
                              </button>
                            </div>
                          </div>
                          <div className="hidden print:block text-center p-6 border-2 border-slate-300 rounded-lg bg-slate-50 mb-6">
                            <p className="font-semibold text-slate-700 text-sm">📎 Custom Agreement Document Attached</p>
                            <p className="text-xs text-slate-500 mt-1">{fileName}</p>
                            <p className="text-xs text-slate-400 mt-2 italic">The full contract document has been reviewed and agreed to by both parties as referenced above.</p>
                          </div>
                        </>
                      );
                    })() : (
                      <div className="bg-muted p-6 rounded-lg space-y-4 text-sm mb-6">
                        <p className="font-medium">Custom Agreement Uploaded</p>
                        <p className="text-muted-foreground">Document: {fileName}</p>
                        <button
                          type="button"
                          onClick={() => openContractDocument(rawContractUrl, fileName)}
                          className="inline-block text-primary hover:underline font-medium cursor-pointer"
                        >
                          Open / Download Agreement Document →
                        </button>
                        <p className="text-xs text-muted-foreground">Please review the agreement above and sign below.</p>
                      </div>
                    )}
                  </>
                );
              })() : isAmazonContract ? (
                <div 
                  tabIndex={0}
                  role="region"
                  aria-label="Amazon Advertising Services Business Agreement terms"
                  className={`bg-muted/40 border border-border p-6 rounded-lg space-y-4 text-sm print:bg-white print:border-none print:max-h-none print:p-0 print:overflow-visible focus:outline-hidden focus:ring-1 focus:ring-primary ${isViewMode || alreadySigned ? 'overflow-visible' : 'max-h-[420px] overflow-y-auto'}`}
                >
                  <h3 className="font-semibold text-center text-base border-b pb-2 mb-4 print:hidden">BUSINESS AGREEMENT FOR AMAZON ADVERTISING SERVICES</h3>
                  {renderAgreementDetailsTable()}
                  
                  <p>
                    This Business Agreement ("Agreement") is made effective as of the date of signing, 
                    between the undersigned client ("Client"), and Sienvi Agency, a company specialized in AI Automations & 
                    Advertising, organized and existing under the laws of British Columbia, Canada with its principal office 
                    located at 9194 Tronson Road, Vernon, BC, V1H1E2 ("Agency").
                  </p>

                  <p className="italic">
                    WHEREAS, the Agency agrees to provide Amazon PPC Advertising services to the Client according to the terms and conditions of this Agreement; and<br />
                    WHEREAS, the Client agrees to engage the Agency for such services and to pay the Agency for the services provided;<br />
                    NOW, THEREFORE, in consideration of the mutual covenants and agreements contained herein, the parties hereto agree as follows:
                  </p>

                  <h4 className="font-semibold mt-4">1. Services Provided</h4>
                  <p>
                    The Agency shall provide the Client with Amazon PPC Advertising ("Services") as described in Exhibit A attached hereto. 
                    The Agency agrees to use its best efforts to provide the Services in accordance with industry standards.
                  </p>

                  <h4 className="font-semibold mt-4">2. Payment</h4>
                  <p>
                    The Client agrees to pay the Agency as outlined in Exhibit B attached hereto for the provision of the Services.
                  </p>

                  <h4 className="font-semibold mt-4">3. Term and Termination</h4>
                  <p>
                    This Agreement shall commence on the date of signing and continue in effect for the Initial Term of {initialTerm} and on a 
                    month-to-month basis thereafter, unless terminated earlier by either party with {noticePeriod} written notice.
                  </p>

                  <h4 className="font-semibold mt-4">4. Confidentiality</h4>
                  <p>
                    Both parties agree to maintain the confidentiality of each other's proprietary information as per Exhibit C. 
                    The automations and content created by the Agency will be provided to the Client by the end of the contract.
                  </p>

                  <h4 className="font-semibold mt-4">5. Governing Law</h4>
                  <p>
                    This Agreement shall be governed by the laws of British Columbia, Canada.
                  </p>

                  <h4 className="font-semibold mt-4">6. Entire Agreement</h4>
                  <p>
                    This, together with any exhibits, constitutes the entire agreement between the parties on this subject.
                  </p>

                  <h4 className="font-semibold mt-4">7. Amendment</h4>
                  <p>
                    Any amendments must be in writing and signed by both parties.
                  </p>

                  <h4 className="font-semibold mt-4">8. Counterparts</h4>
                  <p>
                    This Agreement may be executed in counterparts, each of which shall be deemed an original.
                  </p>

                  <div className="border-t pt-4 mt-6">
                    <h3 className="font-semibold text-base mb-2">Exhibit A: Description of Services</h3>
                    <p className="font-medium">Amazon PPC Advertising:</p>
                    <p>
                      The Agency will develop a comprehensive strategy tailored to the Client's business goals and targets discussed 
                      during the Strategy Discussion. These include the following:
                    </p>
                    <ul className="list-disc pl-5 space-y-1 mt-2">
                      <li><strong>Discovery:</strong> A full discovery over a 1-2 week period to determine logins, gaps, errors and current business infrastructure.</li>
                      <li><strong>Prioritization:</strong> Post discovery, the Agency will prioritize what elements of advertising additions, improvements and automations are at the forefront of the work.</li>
                      <li><strong>Data Analysis:</strong> Monitoring and analysis of engagement metrics to assess the company's performance and processes.</li>
                      <li><strong>Content Optimization:</strong> Review and suggested optimization of content based on performance data and social media trends to maximize reach and engagement using AI Optimizations and Analysis. <em>NOTE: this does not include content creation by the Agency.</em></li>
                      <li><strong>Weekly Reporting:</strong> The Agency will provide weekly reporting via calls or Loom.com updates for the Client to understand data trends, progress and insights. The Agency will provide reporting from one Agency representative. The founder will oversee all processes by the Agency and report as required.</li>
                      <li><strong>PPC Amazon Advertising:</strong> The Agency will create, monitor, and modify PPC Advertising campaigns specifically in Amazon as requested by the Client.</li>
                    </ul>
                  </div>

                  <div className="border-t pt-4 mt-6">
                    <h3 className="font-semibold text-base mb-2">Exhibit B: Payment Terms</h3>
                    <ul className="list-disc pl-5 space-y-1">
                      <li><strong>Fee Structure:</strong> {formattedPrice} for {initialTerm}.</li>
                      <li><strong>Payment Schedule:</strong> Payments to be made on a monthly basis, within 7 days of invoice receipt on the 7th of each month.</li>
                      <li><strong>Late Payment:</strong> Late payments may incur a late fee of 2% per month on the overdue amount.</li>
                      <li><strong>Expenses:</strong> The Client is responsible for any additional costs agreed upon for all payments to be made directly to third-party vendors unless otherwise agreed. This includes PPC costs on all applicable advertising platforms such as Amazon and other related e-commerce and social channels.</li>
                      <li><strong>Adjustments and Reviews:</strong> The fee structure and scope of services may be reviewed and adjusted periodically upon mutual agreement with 30 days notice.</li>
                    </ul>
                  </div>

                  <div className="border-t pt-4 mt-6">
                    <h3 className="font-semibold text-base mb-2">Exhibit C: Confidentiality Agreement</h3>
                    <ul className="list-disc pl-5 space-y-1">
                      <li><strong>Confidential Information Protection:</strong> Obligation to both parties to protect and not disclose confidential information related to business strategies, content plans, analytics, and any proprietary tools or data.</li>
                      <li><strong>Exceptions:</strong> Standard exceptions to confidentiality obligations apply, as detailed in the main agreement.</li>
                      <li><strong>Duration:</strong> The confidentiality obligations shall continue for the Confidentiality Survival Period after the termination of this Agreement.</li>
                      <li><strong>Return or Destruction:</strong> Upon termination, confidential information shall be returned or destroyed as agreed upon.</li>
                    </ul>
                  </div>
                </div>
              ) : isNda ? (
                <div 
                  tabIndex={0}
                  role="region"
                  aria-label="Confidentiality, Non-Use, Non-Build & Feedback Agreement terms"
                  className={`bg-muted/40 border border-border p-6 rounded-lg space-y-4 text-sm print:bg-white print:border-none print:max-h-none print:p-0 print:overflow-visible focus:outline-hidden focus:ring-1 focus:ring-primary ${isViewMode || alreadySigned ? 'overflow-visible' : 'max-h-[420px] overflow-y-auto'}`}
                >
                  <h3 className="font-semibold print:hidden">Confidentiality, Non-Use, Non-Build & Feedback Agreement</h3>
                  {renderAgreementDetailsTable()}

                  <p>
                    This Confidentiality, Non-Use, Non-Build & Feedback Agreement ("Agreement") is entered into 
                    between SIENVI Agency ("Disclosing Party") and the undersigned strategic partner ("Receiving Party"), 
                    collectively referred to as the "Parties."
                  </p>

                  <h4 className="font-semibold mt-4">1. Purpose</h4>
                  <p>
                    The Parties wish to explore a potential strategic collaboration. In connection with this exploration, 
                    the Disclosing Party may share certain proprietary and confidential information with the Receiving Party. 
                    This Agreement sets forth the terms under which such information will be disclosed and protected.
                  </p>

                  <h4 className="font-semibold mt-4">2. Definition of Confidential Information</h4>
                  <p>
                    "Confidential Information" means any and all non-public, proprietary, or trade secret information 
                    disclosed by the Disclosing Party to the Receiving Party, whether orally, in writing, electronically, 
                    or by any other means, including but not limited to: business strategies, marketing plans, client lists, 
                    AI systems, automation workflows, software tools, processes, pricing models, financial data, analytics, 
                    product roadmaps, and any other information marked or reasonably understood to be confidential.
                  </p>

                  <h4 className="font-semibold mt-4">3. Non-Use Obligation</h4>
                  <p>
                    The Receiving Party agrees not to use any Confidential Information for any purpose other than 
                    evaluating and engaging in the proposed strategic collaboration with the Disclosing Party. 
                    The Receiving Party shall not exploit, commercialize, or otherwise benefit from the Confidential 
                    Information outside the scope of this Agreement.
                  </p>

                  <h4 className="font-semibold mt-4">4. Non-Build Obligation</h4>
                  <p>
                    The Receiving Party agrees not to design, develop, build, replicate, reverse-engineer, or create 
                    any product, service, tool, workflow, or system that is substantially similar to or derived from 
                    the Confidential Information disclosed under this Agreement.
                  </p>

                  <h4 className="font-semibold mt-4">5. Non-Disclosure Obligation</h4>
                  <p>
                    The Receiving Party agrees to hold all Confidential Information in strict confidence and not to 
                    disclose it to any third party without the prior written consent of the Disclosing Party, except 
                    to those employees, contractors, or advisors who have a need to know and are bound by obligations 
                    of confidentiality no less restrictive than those set forth herein.
                  </p>

                  <h4 className="font-semibold mt-4">6. Feedback</h4>
                  <p>
                    If the Receiving Party provides any feedback, suggestions, or recommendations ("Feedback") 
                    regarding the Confidential Information or the Disclosing Party's products, services, or strategies, 
                    the Disclosing Party shall be free to use, disclose, reproduce, and otherwise exploit such 
                    Feedback without restriction or obligation of any kind.
                  </p>

                  <h4 className="font-semibold mt-4">7. Term and Survival</h4>
                  <p>
                    This Agreement shall remain in effect for the duration of the strategic collaboration. 
                    The confidentiality, non-use, and non-build obligations shall survive for the Confidentiality 
                    Survival Period ({confidentialityPeriod}) following the termination or expiration of this Agreement. 
                    Either party may terminate this Agreement with {noticePeriod} written notice.
                  </p>

                  <h4 className="font-semibold mt-4">8. Return of Materials</h4>
                  <p>
                    Upon termination of this Agreement or upon request by the Disclosing Party, the Receiving Party 
                    shall promptly return or destroy all Confidential Information and any copies thereof.
                  </p>

                  <h4 className="font-semibold mt-4">9. Governing Law</h4>
                  <p>
                    This Agreement shall be governed by and construed in accordance with the laws of the 
                    applicable jurisdiction agreed upon by both parties.
                  </p>

                  <h4 className="font-semibold mt-4">10. Entire Agreement</h4>
                  <p>
                    This Agreement constitutes the entire understanding between the Parties with respect to the 
                    subject matter hereof and supersedes all prior negotiations, representations, or agreements 
                    relating thereto. Any amendments must be in writing and signed by both Parties.
                  </p>

                  <p className="mt-6 italic text-slate-700 dark:text-slate-300 font-medium">
                    By signing below, you acknowledge that you have read, understood, and 
                    agree to be bound by the terms of this Confidentiality, Non-Use, Non-Build & Feedback Agreement.
                  </p>
                </div>
              ) : (
                <div 
                  tabIndex={0}
                  role="region"
                  aria-label="Client Service Agreement Terms of Service"
                  className={`bg-muted/40 border border-border p-6 rounded-lg space-y-4 text-sm print:bg-white print:border-none print:max-h-none print:p-0 print:overflow-visible focus:outline-hidden focus:ring-1 focus:ring-primary ${isViewMode || alreadySigned ? 'overflow-visible' : 'max-h-[420px] overflow-y-auto'}`}
                >
                  <h3 className="font-semibold print:hidden">Terms of Service</h3>
                  {renderAgreementDetailsTable()}
                  
                  <p>
                    This Service Agreement ("Agreement") is entered into between SIENVI Agency 
                    ("Provider") and the undersigned client ("Client").
                  </p>

                  <h4 className="font-semibold mt-4">1. Services</h4>
                  <p>
                    Provider agrees to deliver the services as outlined in the selected plan, 
                    including but not limited to digital marketing, automation, and related 
                    consulting services.
                  </p>

                  <h4 className="font-semibold mt-4">2. Payment Terms</h4>
                  <p>
                    Client agrees to pay {formattedPrice} as the monthly subscription fee via the 
                    payment method on file. Payments are processed automatically on each 
                    billing cycle.
                  </p>

                  <h4 className="font-semibold mt-4">3. Term and Termination</h4>
                  <p>
                    This Agreement remains in effect for the duration of the subscription. 
                    Either party may terminate with 30 days written notice.
                  </p>

                  <h4 className="font-semibold mt-4">4. Confidentiality</h4>
                  <p>
                    Both parties agree to maintain confidentiality of proprietary information 
                    shared during the course of this engagement.
                  </p>

                  <h4 className="font-semibold mt-4">5. Limitation of Liability</h4>
                  <p>
                    Provider's liability shall be limited to the fees paid by Client in the 
                    12 months preceding any claim.
                  </p>

                  <h4 className="font-semibold mt-4">6. Governing Law</h4>
                  <p>
                    This Agreement shall be governed by the laws of the State of California.
                  </p>

                  <p className="mt-6 italic text-slate-700 dark:text-slate-300 font-medium">
                    By signing below, you acknowledge that you have read, understood, and 
                    agree to be bound by the terms of this Agreement.
                  </p>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex-col gap-4 print:p-0 print:pt-4">
              {(() => {
                const clientEntityName = clientLegalName || clientTradeName || profile?.contractDetails?.clientLegalName || profile?.contractDetails?.clientTradeName || profile?.entityName || `${profile?.firstName || ""} ${profile?.lastName || ""}`.trim() || "Partner";
                const displaySignDate = effectiveDate ? new Date(effectiveDate + 'T00:00:00').toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
                const isDual = coSigners && coSigners.length > 1;

                if (isViewMode || alreadySigned) {
                  return (
                    <div className="w-full space-y-6 pt-4 border-t border-border">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            {isDual 
                              ? `Authorized Co-Signatures (${profile?.entityName || "In the Dome"})` 
                              : isPartnership
                              ? "Authorized Strategic Partner Digital Signature"
                              : "Authorized Digital Signature"}
                          </h4>
                          <span className="text-xs text-muted-foreground font-medium">Entity: <strong className="text-foreground">{clientEntityName}</strong></span>
                        </div>

                        {isDual ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                            {coSigners.map((signer: any, idx: number) => {
                              const isSignerCompleted = signer.status === "signed" || !!signer.signature;
                              return (
                                <div key={idx} className="p-5 border border-border rounded-xl bg-card space-y-3">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Co-Signer {idx + 1}</span>
                                    {isSignerCompleted ? (
                                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs">✓ Signed</Badge>
                                    ) : (
                                      <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs">Awaiting Signature</Badge>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-xs text-muted-foreground">Signer Legal Name:</p>
                                    <p className="font-bold text-foreground">{signer.name || signer.email}</p>
                                  </div>
                                  <div className="pt-2 border-t border-border">
                                    <p className="text-xs text-muted-foreground">Digital Signature:</p>
                                    <p className="font-serif italic font-bold text-2xl text-indigo-600 dark:text-indigo-400 py-1">
                                      {signer.signature || "(Pending Execution)"}
                                    </p>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground pt-1 border-t border-border">
                                    <div>
                                      <span className="text-slate-500 dark:text-slate-400 font-medium block">Title:</span>
                                      <span className="font-semibold text-foreground">{signer.title || "Co-Founder / Principal"}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-500 dark:text-slate-400 font-medium block">Date Signed:</span>
                                      <span className="font-semibold text-foreground">
                                        {signer.signedAt ? new Date(signer.signedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "Pending"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="p-5 border border-border rounded-xl bg-card space-y-3 max-w-lg">
                            <div>
                              <p className="text-xs font-semibold text-muted-foreground uppercase">For and on behalf of:</p>
                              <p className="font-bold text-base text-foreground">{clientEntityName}</p>
                            </div>
                            <div className="pt-2 border-t border-border">
                              <p className="text-xs text-muted-foreground">Authorized Digital Signature:</p>
                              <p className="font-serif italic font-bold text-2xl text-indigo-600 dark:text-indigo-400 py-1">
                                {profile?.contractSignature || signatureName || "Jordan"}
                              </p>
                            </div>
                            <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground pt-1 border-t border-border">
                              <div>
                                <span className="text-slate-500 dark:text-slate-400 font-medium block">Title:</span>
                                <span className="font-semibold text-foreground">{signerTitle || (isPartnership ? "Partner / Principal" : "Authorized Signatory")}</span>
                              </div>
                              <div>
                                <span className="text-slate-500 dark:text-slate-400 font-medium block">Date Signed:</span>
                                <span className="font-semibold text-foreground">
                                  {profile?.contractSignedAt ? new Date(profile.contractSignedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : displaySignDate}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-muted/40 border border-border p-4 rounded-lg no-print print:hidden">
                        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                          This document is digitally signed and securely archived.
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button size="sm" variant="outline" onClick={handleBackNavigation}>
                            {paramClientId ? "Back to Client" : "Back to Dashboard"}
                          </Button>
                          <Button size="sm" variant="default" onClick={() => window.print()}>
                            Print / Save as PDF
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (hasMySignature) {
                  return (
                    <div className="w-full space-y-6 pt-4 border-t border-border">
                      <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          <span>You have submitted your signature as {signatureName || currentSignerName}</span>
                        </div>
                        <p className="text-xs text-emerald-700/90 dark:text-emerald-300/90 leading-relaxed">
                          {isDual 
                            ? "This agreement requires co-signatures from both co-founders before full execution. We are awaiting the second signature."
                            : "Your signature has been securely submitted and recorded."}
                        </p>
                      </div>

                      {isDual && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                          {coSigners.map((signer: any, idx: number) => {
                            const isSignerCompleted = signer.status === "signed" || !!signer.signature;
                            return (
                              <div key={idx} className="p-4 border border-border rounded-xl bg-card space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-muted-foreground">{signer.name || signer.email}</span>
                                  {isSignerCompleted ? (
                                    <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs">✓ Signed</Badge>
                                  ) : (
                                    <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs">Pending</Badge>
                                  )}
                                </div>
                                <p className="font-serif italic text-lg text-indigo-600 dark:text-indigo-400">{signer.signature || "Awaiting Signature"}</p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-muted/40 border border-border p-4 rounded-lg">
                        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                          Signature recorded securely. You will be notified once fully executed.
                        </span>
                        <Button size="sm" variant="default" onClick={handleBackNavigation}>
                          {paramClientId ? "Return to Client Workspace" : "Continue to Dashboard"}
                        </Button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="w-full space-y-4">
                    {isDual && (
                      <div className="p-3 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl text-xs text-blue-900 dark:text-blue-300 flex items-center justify-between">
                        <span>Co-Signers Review: <strong>Jordan Ellams & Michael Wilson (In the Dome)</strong></span>
                        <Badge variant="outline" className="bg-card text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800 text-xs">2 Signatures Required</Badge>
                      </div>
                    )}

                    <div className="border border-border rounded-xl p-5 bg-card space-y-4">
                      <div className="border-b border-border pb-3">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Signing Entity</p>
                        <p className="text-base font-bold text-foreground">
                          {clientEntityName}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="signatureName" className="text-xs font-semibold text-foreground">
                            Full Legal Name (Digital Signature) *
                          </Label>
                          <Input 
                            id="signatureName"
                            placeholder="Type your full name to sign"
                            value={signatureName}
                            onChange={(e) => setSignatureName(e.target.value)}
                            className="font-medium bg-background border-input text-foreground"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="signerTitle" className="text-xs font-semibold text-foreground">
                            Title / Role
                          </Label>
                          <Input 
                            id="signerTitle"
                            placeholder={isPartnership ? "e.g. Partner / Principal" : "e.g. Co-Founder / Principal"}
                            value={signerTitle}
                            onChange={(e) => setSignerTitle(e.target.value)}
                            className="font-medium bg-background border-input text-foreground"
                          />
                        </div>
                      </div>

                      <div className="text-xs text-muted-foreground pt-1">
                        <span>Date: </span>
                        <span className="font-semibold text-foreground">{displaySignDate}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 w-full p-4 bg-muted/40 border border-border rounded-lg">
                      <Checkbox 
                        id="agree" 
                        checked={agreed}
                        onCheckedChange={(checked) => setAgreed(checked as boolean)}
                      />
                      <label 
                        htmlFor="agree" 
                        className="text-sm font-medium leading-none cursor-pointer"
                      >
                        I have read and agree to the terms of this {isPartnership ? "Confidentiality & Non-Disclosure Agreement" : isAmazonContract ? "Business Agreement" : "Service Agreement"} on behalf of {clientEntityName}
                      </label>
                    </div>

                    <Button 
                      onClick={handleSign} 
                      disabled={!agreed || signing || !signatureName.trim()}
                      className={isPartnership ? "w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold" : "w-full"}
                      size="lg"
                    >
                      {signing ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <FileSignature className="w-4 h-4 mr-2" />
                      )}
                      {isPartnership ? "Sign & Accept NDA" : "Sign Agreement"}
                    </Button>

                    <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                      <Shield className="w-4 h-4 text-emerald-500" />
                      <span>Your signature is legally binding and securely stored</span>
                    </div>
                  </div>
                );
              })()}
            </CardFooter>
          </Card>
        </motion.div>
      </main>
      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
};

export default Contract;
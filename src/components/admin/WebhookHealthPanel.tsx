import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Wifi, WifiOff, AlertCircle, ChevronDown, ChevronUp } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface WebhookLog {
  id: string;
  event_type: string;
  event_id: string;
  customer_email: string | null;
  status: string;
  error_message: string | null;
  processed_at: string;
}

interface WebhookHealthPanelProps {
  className?: string;
}

export const WebhookHealthPanel = ({ className }: WebhookHealthPanelProps) => {
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const fetchLogs = async () => {
    try {
      const { data, error } = await supabase
        .from("webhook_logs")
        .select("*")
        .order("processed_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      setLogs((data as WebhookLog[]) || []);
    } catch (error) {
      console.error("Error fetching webhook logs:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRefreshing(true);
    fetchLogs();
  };

  const lastWebhook = logs[0];
  const lastError = logs.find(log => log.status === "error");
  const successCount = logs.filter(log => log.status === "success").length;
  const errorCount = logs.filter(log => log.status === "error").length;

  const getHealthStatus = () => {
    if (!lastWebhook) return { status: "listening", label: "Listening", color: "bg-slate-500" };

    const lastWebhookTime = new Date(lastWebhook.processed_at).getTime();
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;

    if (lastError && new Date(lastError.processed_at).getTime() > dayAgo) {
      return { status: "warning", label: "Recent Error", color: "bg-amber-500" };
    }

    if (lastWebhookTime > fourteenDaysAgo && lastWebhook.status === "success") {
      return { status: "healthy", label: "Healthy", color: "bg-emerald-600" };
    }

    return { status: "stale", label: "Idle", color: "bg-slate-500" };
  };

  const health = getHealthStatus();

  if (loading) {
    return null;
  }

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className={className}>
      <CollapsibleTrigger asChild>
        <div className="flex items-center justify-between p-3 bg-card border border-border/80 rounded-lg cursor-pointer hover:bg-muted/40 transition-colors shadow-2xs">
          <div className="flex items-center gap-3">
            {health.status === "healthy" ? (
              <Wifi className="w-4 h-4 text-emerald-500" />
            ) : health.status === "warning" ? (
              <AlertCircle className="w-4 h-4 text-amber-500" />
            ) : (
              <WifiOff className="w-4 h-4 text-muted-foreground" />
            )}
            <span className="text-xs sm:text-sm font-medium text-foreground">Stripe Webhooks</span>
            <Badge className={`${health.color} text-white text-[11px]`}>
              {health.label}
            </Badge>
            {lastWebhook && (
              <span className="text-xs text-muted-foreground hidden sm:inline">
                Last: {formatDistanceToNow(new Date(lastWebhook.processed_at), { addSuffix: true })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="text-emerald-500 font-medium">{successCount}✓</span>
              {errorCount > 0 && <span className="text-rose-500 font-medium">{errorCount}✗</span>}
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleRefresh}
              disabled={refreshing}
              className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 p-4 bg-card border border-border/80 rounded-lg space-y-3 shadow-xs">
          {/* Recent Events */}
          <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2 font-medium">Recent Events</div>
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              Webhook endpoint is active and listening. New Stripe payment, invoice, and subscription events will be logged here automatically.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {logs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className={`flex items-center justify-between p-2 rounded text-xs ${
                    log.status === "error"
                      ? "bg-red-500/10 border border-red-500/20"
                      : "bg-muted/40 border border-border/50"
                  }`}
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className={log.status === "error" ? "text-red-500" : "text-emerald-500"}>
                      {log.status === "error" ? "✗" : "✓"}
                    </span>
                    <span className="text-foreground font-mono truncate">{log.event_type}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {log.customer_email && (
                      <span className="text-muted-foreground truncate max-w-[120px]">{log.customer_email}</span>
                    )}
                    <span className="text-muted-foreground">
                      {formatDistanceToNow(new Date(log.processed_at), { addSuffix: true })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {lastError && (
            <div className="bg-red-500/10 border border-red-500/20 rounded p-3">
              <div className="text-xs text-red-400 mb-1">Last Error</div>
              <p className="text-sm text-red-300 truncate">{lastError.error_message || "Unknown error"}</p>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

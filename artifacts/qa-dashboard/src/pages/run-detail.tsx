import { useEffect, useState } from "react";
import { useRoute, Link } from "wouter";
import { useGetTestRun, getGetTestRunQueryKey, getGetRunTrendQueryKey, getListTestRunsQueryKey, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "@/lib/socket";
import { ArrowLeft, Clock, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TerminalViewer } from "@/components/terminal-viewer";
import { StatusBadge, TypeBadge, PriorityBadge } from "@/components/badges";

export default function RunDetail() {
  const [, params] = useRoute("/runs/:id");
  const id = parseInt(params?.id || "0", 10);
  const queryClient = useQueryClient();
  const [elapsed, setElapsed] = useState(0);

  const { data: run, isLoading } = useGetTestRun(id, {
    query: { enabled: !!id, queryKey: getGetTestRunQueryKey(id) }
  });

  // Track elapsed time if running
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (run?.status === "running" && run?.startedAt) {
      const start = new Date(run.startedAt).getTime();
      interval = setInterval(() => {
        setElapsed(Date.now() - start);
      }, 100);
    }
    return () => clearInterval(interval);
  }, [run?.status, run?.startedAt]);

  // Listen for completion to refetch
  useEffect(() => {
    const socket = getSocket();
    const handleComplete = (data: { runId: number, status: string, durationMs: number }) => {
      if (data.runId === id) {
        // Invalidate run details to get final state
        queryClient.invalidateQueries({ queryKey: getGetTestRunQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListTestRunsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRunTrendQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      }
    };
    socket.on("testRun:complete", handleComplete);
    return () => {
      socket.off("testRun:complete", handleComplete);
    };
  }, [id, queryClient]);

  if (isLoading) return <div className="p-8 text-center">Loading run details...</div>;
  if (!run) return <div className="p-8 text-center">Test run not found</div>;

  const displayDuration = run.status === "running" 
    ? elapsed 
    : run.durationMs || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <h1 className="text-2xl font-bold tracking-tight">Run #{run.id}</h1>
          <StatusBadge status={run.status} />
          {run.suiteRunId && (
            <span className="text-xs font-mono bg-muted px-2 py-1 rounded text-muted-foreground border">
              Suite: {run.suiteRunId}
            </span>
          )}
        </div>
        <div className="hidden sm:flex items-center gap-4 text-sm text-muted-foreground bg-card border px-4 py-2 rounded-md shadow-sm">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            {new Date(run.startedAt).toLocaleTimeString()}
          </div>
          <div className="w-px h-4 bg-border" />
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            <span className="font-mono w-12 text-right">{(displayDuration / 1000).toFixed(1)}s</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <TerminalViewer runId={run.id} initialLogs={run.logs} status={run.status} />
        </div>
        <div className="space-y-6">
          <Card>
            <CardContent className="p-4 space-y-4">
              <h3 className="font-semibold text-sm tracking-tight mb-2">Test Case</h3>
              {run.testCase ? (
                <>
                  <div className="font-medium">
                    <Link href={`/test-cases/${run.testCaseId}`} className="hover:underline hover:text-primary transition-colors">
                      {run.testCase.title}
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <TypeBadge type={run.testCase.type} />
                    <PriorityBadge priority={run.testCase.priority} />
                  </div>
                  <div className="text-xs text-muted-foreground bg-muted p-2 rounded break-all">
                    {run.testCase.targetUrl}
                  </div>
                </>
              ) : (
                <div className="text-sm text-muted-foreground">Test Case #{run.testCaseId}</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

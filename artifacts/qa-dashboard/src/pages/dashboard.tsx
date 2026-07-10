import { useEffect, useRef, useState, useCallback } from "react";
import { useGetDashboardStats, useGetRunTrend, useListTestRuns } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetDashboardStatsQueryKey, getGetRunTrendQueryKey, getListTestRunsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { CheckCircle, Activity, XCircle, Beaker } from "lucide-react";
import { StatusBadge, TypeBadge, TriggerBadge, LiveIndicator } from "@/components/badges";
import { Link } from "wouter";
import { getSocket } from "@/lib/socket";
import { cn } from "@/lib/utils";

type RunItem = {
  id: number;
  testCaseId: number;
  testCaseTitle?: string | null;
  testCaseType?: string | null;
  triggeredBy?: string | null;
  status: string;
  startedAt: string;
  durationMs?: number | null;
  isNew?: boolean;
};

function useAnimatedNumber(target: number, enabled = true) {
  const [display, setDisplay] = useState(target);
  const prev = useRef(target);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) { setDisplay(target); return; }
    const from = prev.current;
    const to = target;
    if (from === to) return;
    prev.current = to;
    const duration = 600;
    const start = performance.now();
    const animate = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (t < 1) raf.current = requestAnimationFrame(animate);
      else setDisplay(to);
    };
    raf.current = requestAnimationFrame(animate);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [target, enabled]);

  return display;
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: trends, isLoading: trendLoading } = useGetRunTrend({ limit: 14 });
  const { data: fetchedRuns, isLoading: runsLoading } = useListTestRuns({ limit: 5 });

  const [liveRuns, setLiveRuns] = useState<RunItem[]>([]);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (fetchedRuns && !initializedRef.current) {
      initializedRef.current = true;
      setLiveRuns(fetchedRuns as RunItem[]);
    }
  }, [fetchedRuns]);

  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetRunTrendQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListTestRunsQueryKey() });
  }, [queryClient]);

  useEffect(() => {
    const socket = getSocket();

    const handleNew = (run: RunItem) => {
      setLiveRuns((prev) => {
        const updated = [{ ...run, isNew: true }, ...prev].slice(0, 5);
        return updated;
      });
      setTimeout(() => {
        setLiveRuns((prev) => prev.map((r) => r.id === run.id ? { ...r, isNew: false } : r));
      }, 800);
    };

    const handleComplete = (data: { runId: number; status: string; durationMs: number }) => {
      setLiveRuns((prev) =>
        prev.map((r) =>
          r.id === data.runId
            ? { ...r, status: data.status, durationMs: data.durationMs }
            : r
        )
      );
      invalidateAll();
    };

    socket.on("testRun:new", handleNew);
    socket.on("testRun:complete", handleComplete);
    return () => {
      socket.off("testRun:new", handleNew);
      socket.off("testRun:complete", handleComplete);
    };
  }, [invalidateAll]);

  const passRate = useAnimatedNumber(stats?.passRate ? Math.round(stats.passRate * 10) / 10 : 0, !statsLoading);
  const testsToday = useAnimatedNumber(stats?.testsRunToday ?? 0, !statsLoading);
  const failedTests = useAnimatedNumber(stats?.failedTests ?? 0, !statsLoading);
  const activeTests = useAnimatedNumber(stats?.activeTestCases ?? 0, !statsLoading);

  const displayRuns = liveRuns.length > 0 ? liveRuns : (fetchedRuns as RunItem[] ?? []);

  if (statsLoading || trendLoading || runsLoading) {
    return <div className="p-8 flex items-center justify-center min-h-[400px]">Loading dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <LiveIndicator />
          </div>
          <p className="text-muted-foreground mt-1 text-sm">Overview of test automation metrics and recent activity</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{passRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">Overall success across all tests</p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tests Run Today</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{testsToday}</div>
            <p className="text-xs text-muted-foreground mt-1">Executions in last 24h</p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Tests</CardTitle>
            <XCircle className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{failedTests}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently failing test cases</p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Test Cases</CardTitle>
            <Beaker className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{activeTests}</div>
            <p className="text-xs text-muted-foreground mt-1">Out of {stats?.totalTestCases ?? 0} total cases</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Execution Trend</CardTitle>
            <CardDescription>Pass vs Fail ratio over the last 14 runs</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {trends && trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <RechartsTooltip
                    cursor={{ fill: "rgba(0,0,0,0.05)" }}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                    animationDuration={300}
                  />
                  <Bar dataKey="pass" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} isAnimationActive animationDuration={500} />
                  <Bar dataKey="fail" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={500} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">No trend data available</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Recent Runs
              <LiveIndicator className="ml-1" />
            </CardTitle>
            <CardDescription>Latest test executions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 overflow-hidden">
              {displayRuns.length > 0 ? (
                displayRuns.map((run) => (
                  <div
                    key={run.id}
                    className={cn(
                      "flex items-start justify-between border-b border-border pb-4 last:border-0 last:pb-0 transition-all duration-300",
                      run.isNew && "animate-slide-in"
                    )}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/runs/${run.id}`} className="font-medium hover:underline hover:text-primary transition-colors text-sm truncate">
                          {run.testCaseTitle || `Test Case #${run.testCaseId}`}
                        </Link>
                        {run.testCaseType && <TypeBadge type={run.testCaseType} />}
                        <TriggerBadge triggeredBy={run.triggeredBy} />
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{new Date(run.startedAt).toLocaleTimeString()}</span>
                        {run.durationMs && <span>{(run.durationMs / 1000).toFixed(1)}s</span>}
                      </div>
                    </div>
                    <StatusBadge status={run.status} />
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-muted-foreground text-sm">No recent runs</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

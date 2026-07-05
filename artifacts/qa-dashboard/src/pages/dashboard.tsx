import { useGetDashboardStats, useGetRunTrend, useListTestRuns } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { Activity, CheckCircle, Clock, XCircle, Beaker } from "lucide-react";
import { StatusBadge, TypeBadge } from "@/components/badges";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: trends, isLoading: trendLoading } = useGetRunTrend({ limit: 14 });
  const { data: recentRuns, isLoading: runsLoading } = useListTestRuns({ limit: 5 });

  if (statsLoading || trendLoading || runsLoading) {
    return <div className="p-8 flex items-center justify-center min-h-[400px]">Loading dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">Overview of test automation metrics and recent activity</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.passRate ? stats.passRate.toFixed(1) : 0}%</div>
            <p className="text-xs text-muted-foreground mt-1">Overall success across all tests</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tests Run Today</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.testsRunToday || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Executions in last 24h</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Tests</CardTitle>
            <XCircle className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.failedTests || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently failing test cases</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Test Cases</CardTitle>
            <Beaker className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.activeTestCases || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Out of {stats?.totalTestCases || 0} total cases</p>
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
                  <RechartsTooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                  <Bar dataKey="pass" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="fail" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">No trend data available</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Recent Runs</CardTitle>
            <CardDescription>Latest test executions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentRuns?.length ? (
                recentRuns.map((run) => (
                  <div key={run.id} className="flex items-start justify-between border-b border-border pb-4 last:border-0 last:pb-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Link href={`/runs/${run.id}`} className="font-medium hover:underline hover:text-primary transition-colors text-sm">
                          {run.testCaseTitle || `Test Case #${run.testCaseId}`}
                        </Link>
                        {run.testCaseType && <TypeBadge type={run.testCaseType} />}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(run.startedAt).toLocaleTimeString()}
                        </span>
                        {run.durationMs && (
                          <span>{(run.durationMs / 1000).toFixed(1)}s</span>
                        )}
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

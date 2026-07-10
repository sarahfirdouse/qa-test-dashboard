import { useEffect, useState, useCallback, useRef } from "react";
import { useListTestRuns } from "@workspace/api-client-react";
import { getListTestRunsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge, TypeBadge, TriggerBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Clock } from "lucide-react";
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

export default function Runs() {
  const queryClient = useQueryClient();
  const { data: fetchedRuns, isLoading } = useListTestRuns({ limit: 100 });
  const [liveRuns, setLiveRuns] = useState<RunItem[]>([]);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (fetchedRuns && !initializedRef.current) {
      initializedRef.current = true;
      setLiveRuns(fetchedRuns as RunItem[]);
    }
  }, [fetchedRuns]);

  const invalidateList = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getListTestRunsQueryKey() });
  }, [queryClient]);

  useEffect(() => {
    const socket = getSocket();

    const handleNew = (run: RunItem) => {
      setLiveRuns((prev) => {
        const updated = [{ ...run, isNew: true }, ...prev].slice(0, 100);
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
      invalidateList();
    };

    socket.on("testRun:new", handleNew);
    socket.on("testRun:complete", handleComplete);
    return () => {
      socket.off("testRun:new", handleNew);
      socket.off("testRun:complete", handleComplete);
    };
  }, [invalidateList]);

  const displayRuns = liveRuns.length > 0 ? liveRuns : (fetchedRuns as RunItem[] ?? []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Test Runs</h1>
        <p className="text-muted-foreground text-sm mt-1">History of all automated test executions</p>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg font-medium">Execution History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Test Case</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">Loading runs...</TableCell>
                </TableRow>
              ) : displayRuns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">No test runs found</TableCell>
                </TableRow>
              ) : (
                displayRuns.map((run) => (
                  <TableRow
                    key={run.id}
                    className={cn(
                      "transition-colors duration-200",
                      run.isNew && "animate-slide-in"
                    )}
                  >
                    <TableCell className="font-medium">
                      <Link href={`/test-cases/${run.testCaseId}`} className="hover:underline">
                        {run.testCaseTitle || `Test #${run.testCaseId}`}
                      </Link>
                    </TableCell>
                    <TableCell>{run.testCaseType && <TypeBadge type={run.testCaseType} />}</TableCell>
                    <TableCell>
                      {run.triggeredBy === "scheduled"
                        ? <TriggerBadge triggeredBy="scheduled" />
                        : <span className="text-xs text-muted-foreground">Manual</span>
                      }
                    </TableCell>
                    <TableCell><StatusBadge status={run.status} /></TableCell>
                    <TableCell className="text-muted-foreground text-sm">{new Date(run.startedAt).toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
                        <Clock className="w-3.5 h-3.5" />
                        {run.durationMs ? `${(run.durationMs / 1000).toFixed(1)}s` : '-'}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/runs/${run.id}`}>
                        <Button variant="secondary" size="sm">View Logs</Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

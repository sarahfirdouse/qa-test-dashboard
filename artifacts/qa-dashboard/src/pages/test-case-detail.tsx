import { useRoute, useLocation } from "wouter";
import { useGetTestCase, useListTestRuns, useCreateTestRun, getGetTestCaseQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, ArrowLeft, Clock } from "lucide-react";
import { StatusBadge, PriorityBadge, TypeBadge } from "@/components/badges";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

export default function TestCaseDetail() {
  const [, params] = useRoute("/test-cases/:id");
  const [, setLocation] = useLocation();
  const id = parseInt(params?.id || "0", 10);
  const { toast } = useToast();

  const { data: testCase, isLoading } = useGetTestCase(id, { 
    query: { enabled: !!id, queryKey: getGetTestCaseQueryKey(id) } 
  });
  
  const { data: runs, isLoading: runsLoading } = useListTestRuns({ testCaseId: id });
  
  const createRun = useCreateTestRun();

  const handleRun = () => {
    createRun.mutate({ data: { testCaseId: id } }, {
      onSuccess: (run) => {
        toast({ title: "Test run started" });
        setLocation(`/runs/${run.id}`);
      },
      onError: () => {
        toast({ title: "Failed to start test run", variant: "destructive" });
      }
    });
  };

  if (isLoading) return <div className="p-8 text-center">Loading...</div>;
  if (!testCase) return <div className="p-8 text-center">Test case not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
            {testCase.title}
            <StatusBadge status={testCase.status} />
          </h1>
        </div>
        <Button onClick={handleRun} disabled={createRun.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
          <Play className="w-4 h-4 mr-2" />
          Run Test
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <div className="text-muted-foreground font-medium mb-1">Description</div>
              <div>{testCase.description || <span className="text-muted-foreground italic">No description</span>}</div>
            </div>
            <div>
              <div className="text-muted-foreground font-medium mb-1">Expected Result</div>
              <div className="bg-muted/50 p-3 rounded-md">{testCase.expectedResult}</div>
            </div>
            <div>
              <div className="text-muted-foreground font-medium mb-1">Target URL</div>
              <code className="bg-muted p-1.5 rounded text-xs">{testCase.targetUrl}</code>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Properties</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Type</span>
              <TypeBadge type={testCase.type} />
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Priority</span>
              <PriorityBadge priority={testCase.priority} />
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Created</span>
              <span>{new Date(testCase.createdAt).toLocaleDateString()}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Run History</CardTitle>
          <CardDescription>Recent execution results for this test case</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runsLoading ? (
                <TableRow><TableCell colSpan={4} className="text-center h-24">Loading history...</TableCell></TableRow>
              ) : runs?.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center h-24 text-muted-foreground">No runs recorded</TableCell></TableRow>
              ) : (
                runs?.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell><StatusBadge status={run.status} /></TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Clock className="w-3.5 h-3.5" />
                        {run.durationMs ? `${(run.durationMs / 1000).toFixed(1)}s` : '-'}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{new Date(run.startedAt).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/runs/${run.id}`}>
                        <Button variant="ghost" size="sm">View Logs</Button>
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

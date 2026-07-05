import { useState } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { 
  useGetTestSuite, 
  useAddTestCaseToSuite, 
  useRemoveTestCaseFromSuite, 
  useRunTestSuite,
  useListTestCases,
  getGetTestSuiteQueryKey 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Play, Plus, Trash2, Search } from "lucide-react";
import { StatusBadge, TypeBadge, PriorityBadge } from "@/components/badges";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export default function TestSuiteDetail() {
  const [, params] = useRoute("/test-suites/:id");
  const [, setLocation] = useLocation();
  const id = parseInt(params?.id || "0", 10);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const { data: suite, isLoading } = useGetTestSuite(id, {
    query: { enabled: !!id, queryKey: getGetTestSuiteQueryKey(id) }
  });

  const { data: allTestCases } = useListTestCases();
  
  const addTestCase = useAddTestCaseToSuite();
  const removeTestCase = useRemoveTestCaseFromSuite();
  const runSuite = useRunTestSuite();

  const handleRunSuite = () => {
    runSuite.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Test suite execution started" });
        setLocation("/runs");
      },
      onError: () => {
        toast({ title: "Failed to start test suite", variant: "destructive" });
      }
    });
  };

  const handleRemove = (testCaseId: number) => {
    removeTestCase.mutate({ id, testCaseId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTestSuiteQueryKey(id) });
        toast({ title: "Test case removed from suite" });
      }
    });
  };

  const handleAdd = (testCaseId: number) => {
    addTestCase.mutate({ id, data: { testCaseId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTestSuiteQueryKey(id) });
        toast({ title: "Test case added to suite" });
      }
    });
  };

  if (isLoading) return <div className="p-8 text-center">Loading...</div>;
  if (!suite) return <div className="p-8 text-center">Test suite not found</div>;

  const suiteCaseIds = new Set(suite.testCases?.map(tc => tc.id));
  const availableTestCases = allTestCases?.filter(tc => !suiteCaseIds.has(tc.id) && 
    (tc.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
     tc.description?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{suite.name}</h1>
          <p className="text-muted-foreground text-sm">{suite.description}</p>
        </div>
        <Button onClick={handleRunSuite} disabled={runSuite.isPending || suite.testCases?.length === 0} className="bg-emerald-600 hover:bg-emerald-700 text-white">
          <Play className="w-4 h-4 mr-2" />
          Run Suite
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-4 border-b">
          <div>
            <CardTitle>Test Cases in Suite</CardTitle>
            <CardDescription>{suite.testCases?.length || 0} cases configured</CardDescription>
          </div>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="w-4 h-4 mr-1" />
                Add Test Case
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>Add Test Cases</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="Search available test cases..." 
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="max-h-[400px] overflow-y-auto border rounded-md">
                  <Table>
                    <TableHeader className="bg-muted/50 sticky top-0">
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {availableTestCases?.length === 0 ? (
                        <TableRow><TableCell colSpan={3} className="text-center py-8">No test cases available</TableCell></TableRow>
                      ) : (
                        availableTestCases?.map(tc => (
                          <TableRow key={tc.id}>
                            <TableCell className="font-medium">{tc.title}</TableCell>
                            <TableCell><TypeBadge type={tc.type} /></TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" variant="secondary" onClick={() => handleAdd(tc.id)} disabled={addTestCase.isPending}>Add</Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suite.testCases?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                    No test cases in this suite. Add some to get started.
                  </TableCell>
                </TableRow>
              ) : (
                suite.testCases?.map((tc) => (
                  <TableRow key={tc.id}>
                    <TableCell className="font-medium">
                      <Link href={`/test-cases/${tc.id}`} className="hover:underline hover:text-primary transition-colors">
                        {tc.title}
                      </Link>
                    </TableCell>
                    <TableCell><TypeBadge type={tc.type} /></TableCell>
                    <TableCell><PriorityBadge priority={tc.priority} /></TableCell>
                    <TableCell><StatusBadge status={tc.status} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleRemove(tc.id)} disabled={removeTestCase.isPending} className="text-red-500 hover:text-red-600 hover:bg-red-50">
                        <Trash2 className="h-4 w-4" />
                      </Button>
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

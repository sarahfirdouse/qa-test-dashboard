import { useState } from "react";
import { Link } from "wouter";
import { useListTestSuites, useCreateTestSuite, useDeleteTestSuite, getListTestSuitesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TestSuiteForm } from "@/components/test-suite-form";
import { useToast } from "@/hooks/use-toast";

export default function TestSuites() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: testSuites, isLoading } = useListTestSuites();
  const createTestSuite = useCreateTestSuite();
  const deleteTestSuite = useDeleteTestSuite();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleCreate = (data: any) => {
    createTestSuite.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTestSuitesQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Test suite created successfully" });
      },
      onError: () => {
        toast({ title: "Failed to create test suite", variant: "destructive" });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this test suite?")) {
      deleteTestSuite.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTestSuitesQueryKey() });
          toast({ title: "Test suite deleted" });
        }
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Test Suites</h1>
          <p className="text-muted-foreground text-sm mt-1">Group test cases for batch execution</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Suite
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Test Suite</DialogTitle>
            </DialogHeader>
            <TestSuiteForm onSubmit={handleCreate} isSubmitting={createTestSuite.isPending} />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-48">Loading...</div>
      ) : testSuites?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center h-64 text-center space-y-4">
            <Layers className="h-12 w-12 text-muted-foreground/50" />
            <div>
              <p className="text-lg font-medium">No test suites yet</p>
              <p className="text-sm text-muted-foreground">Create a suite to group related test cases.</p>
            </div>
            <Button variant="outline" onClick={() => setIsCreateOpen(true)}>Create First Suite</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {testSuites?.map((suite) => (
            <Card key={suite.id} className="hover:border-primary/50 transition-colors">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">
                    <Link href={`/test-suites/${suite.id}`} className="hover:underline hover:text-primary">
                      {suite.name}
                    </Link>
                  </CardTitle>
                  <Button variant="ghost" size="icon" className="h-8 w-8 -mt-2 -mr-2 text-muted-foreground hover:text-red-600 hover:bg-red-50" onClick={() => handleDelete(suite.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <CardDescription className="line-clamp-2 h-10">
                  {suite.description || <span className="italic text-muted-foreground/70">No description</span>}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mt-2 pt-4 border-t">
                  <div className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{suite.testCaseCount || 0}</span> test cases
                  </div>
                  <Link href={`/test-suites/${suite.id}`}>
                    <Button variant="secondary" size="sm">Manage</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

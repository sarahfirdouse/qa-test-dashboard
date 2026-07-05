import { useState } from "react";
import { Link } from "wouter";
import { useListTestCases, useCreateTestCase, useUpdateTestCase, useDeleteTestCase, getListTestCasesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Filter, Trash2, Edit } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge, PriorityBadge, TypeBadge } from "@/components/badges";
import { TestCaseForm } from "@/components/test-case-form";
import { useToast } from "@/hooks/use-toast";

export default function TestCases() {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { data: testCases, isLoading } = useListTestCases();
  const createTestCase = useCreateTestCase();
  const updateTestCase = useUpdateTestCase();
  const deleteTestCase = useDeleteTestCase();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const filteredCases = testCases?.filter(tc => {
    const matchesSearch = tc.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          tc.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "all" || tc.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const handleCreate = (data: any) => {
    createTestCase.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTestCasesQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Test case created successfully" });
      },
      onError: () => {
        toast({ title: "Failed to create test case", variant: "destructive" });
      }
    });
  };

  const handleUpdate = (data: any) => {
    if (!editingId) return;
    updateTestCase.mutate({ id: editingId, data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTestCasesQueryKey() });
        setEditingId(null);
        toast({ title: "Test case updated successfully" });
      },
      onError: () => {
        toast({ title: "Failed to update test case", variant: "destructive" });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this test case?")) {
      deleteTestCase.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTestCasesQueryKey() });
          toast({ title: "Test case deleted" });
        }
      });
    }
  };

  const editingCase = testCases?.find(tc => tc.id === editingId);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Test Cases</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage and organize automation test cases</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Test Case
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Test Case</DialogTitle>
            </DialogHeader>
            <TestCaseForm onSubmit={handleCreate} isSubmitting={createTestCase.isPending} />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <div className="flex flex-col sm:flex-row gap-4 justify-between">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search test cases..."
                className="pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="ui">UI Tests</SelectItem>
                  <SelectItem value="api">API Tests</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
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
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">Loading...</TableCell>
                </TableRow>
              ) : filteredCases?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No test cases found.</TableCell>
                </TableRow>
              ) : (
                filteredCases?.map((tc) => (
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
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => setEditingId(tc.id)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(tc.id)} className="text-red-500 hover:text-red-600 hover:bg-red-50">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editingId} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Test Case</DialogTitle>
          </DialogHeader>
          {editingCase && (
            <TestCaseForm 
              initialData={editingCase} 
              onSubmit={handleUpdate} 
              isSubmitting={updateTestCase.isPending} 
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

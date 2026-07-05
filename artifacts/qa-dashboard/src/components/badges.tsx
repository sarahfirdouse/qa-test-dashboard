import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, XCircle } from "lucide-react";

export function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "pass":
      return (
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800 gap-1 pr-2">
          <CheckCircle2 className="w-3 h-3" />
          Pass
        </Badge>
      );
    case "fail":
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800 gap-1 pr-2">
          <XCircle className="w-3 h-3" />
          Fail
        </Badge>
      );
    case "running":
      return (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-400 dark:border-amber-800 gap-1 pr-2">
          <Activity className="w-3 h-3 animate-pulse" />
          Running
        </Badge>
      );
    case "active":
      return <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50 dark:text-blue-400 dark:border-blue-800 dark:bg-blue-950">Active</Badge>;
    case "draft":
      return <Badge variant="outline" className="text-slate-600 border-slate-200 bg-slate-50 dark:text-slate-400 dark:border-slate-800 dark:bg-slate-900">Draft</Badge>;
    case "deprecated":
      return <Badge variant="outline" className="text-stone-500 border-stone-200 bg-stone-100 dark:text-stone-400 dark:border-stone-800 dark:bg-stone-900">Deprecated</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export function PriorityBadge({ priority }: { priority: string }) {
  switch (priority) {
    case "critical":
      return <Badge className="bg-rose-100 text-rose-800 hover:bg-rose-100 border-none dark:bg-rose-950 dark:text-rose-400">Critical</Badge>;
    case "high":
      return <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100 border-none dark:bg-orange-950 dark:text-orange-400">High</Badge>;
    case "medium":
      return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 border-none dark:bg-yellow-950 dark:text-yellow-400">Medium</Badge>;
    case "low":
      return <Badge className="bg-slate-100 text-slate-800 hover:bg-slate-100 border-none dark:bg-slate-800 dark:text-slate-400">Low</Badge>;
    default:
      return <Badge variant="secondary">{priority}</Badge>;
  }
}

export function TypeBadge({ type }: { type: string }) {
  switch (type) {
    case "ui":
      return <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-400 dark:border-indigo-800">UI</Badge>;
    case "api":
      return <Badge variant="outline" className="bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950 dark:text-cyan-400 dark:border-cyan-800">API</Badge>;
    default:
      return <Badge variant="outline">{type}</Badge>;
  }
}

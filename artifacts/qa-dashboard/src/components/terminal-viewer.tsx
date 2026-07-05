import { useEffect, useRef, useState } from "react";
import { getSocket } from "@/lib/socket";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Activity } from "lucide-react";

interface TerminalViewerProps {
  runId: number;
  initialLogs: string;
  status: string;
}

export function TerminalViewer({ runId, initialLogs, status }: TerminalViewerProps) {
  const [logs, setLogs] = useState<string>(initialLogs || "");
  const scrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    // Reset logs if runId changes or initialLogs changes and we are not running
    if (status !== 'running') {
       setLogs(initialLogs || "");
    }
  }, [runId, initialLogs, status]);

  useEffect(() => {
    if (status !== "running") return;

    const socket = getSocket();
    
    const handleLog = (data: { runId: number, line: string }) => {
      if (data.runId === runId) {
        setLogs(prev => prev + (prev && !prev.endsWith('\n') ? '\n' : '') + data.line);
      }
    };

    socket.on("testRun:log", handleLog);
    return () => {
      socket.off("testRun:log", handleLog);
    };
  }, [runId, status]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <Card className="bg-[#0D1117] border-slate-800 text-slate-300 font-mono text-sm overflow-hidden flex flex-col h-[500px]">
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-[#161B22]">
        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
            <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
            <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
          </div>
          <span className="ml-2">Execution Logs</span>
        </div>
        {status === "running" && (
          <div className="flex items-center gap-2 text-amber-500 text-xs font-sans">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            <span>Streaming</span>
          </div>
        )}
      </div>
      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="p-4 whitespace-pre-wrap break-all">
          {logs || <span className="text-slate-600 italic">Waiting for execution to start...</span>}
        </div>
      </ScrollArea>
    </Card>
  );
}

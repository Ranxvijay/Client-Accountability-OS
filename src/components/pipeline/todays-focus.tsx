"use client";

import type { Client } from "@/lib/types/database";
import { getStatusColor, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";

interface TodaysFocusProps {
  clients: Client[];
}

export function TodaysFocus({ clients }: TodaysFocusProps) {
  const needsAttention = clients.filter((client) => {
    const status = getStatusColor(client.last_contacted_at, client.follow_up_due_at);
    return status === "red" || status === "amber";
  });

  if (needsAttention.length === 0) {
    return (
      <div className="rounded-lg border bg-green-50 dark:bg-green-950/20 p-3">
        <p className="text-sm text-green-700 dark:text-green-400 font-medium">
          All caught up! No clients need attention today.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-amber-50 dark:bg-amber-950/20 p-3">
      <div className="flex items-center gap-2 mb-2">
        <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
        <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
          Today&apos;s Focus
        </h3>
        <Badge variant="secondary" className="text-xs">
          {needsAttention.length}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        {needsAttention.map((client) => {
          const status = getStatusColor(
            client.last_contacted_at,
            client.follow_up_due_at
          );
          return (
            <Badge
              key={client.id}
              variant={status === "red" ? "destructive" : "outline"}
              className={cn(
                "text-xs",
                status === "amber" &&
                  "border-amber-500 text-amber-700 dark:text-amber-400"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full mr-1.5",
                  status === "red" ? "bg-white" : "bg-amber-500"
                )}
              />
              {client.name}
            </Badge>
          );
        })}
      </div>
    </div>
  );
}

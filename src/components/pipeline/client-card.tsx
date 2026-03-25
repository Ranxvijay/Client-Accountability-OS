"use client";

import type { Client } from "@/lib/types/database";
import { formatCurrency, daysSince, getStatusColor, cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Clock } from "lucide-react";
import { Draggable } from "@hello-pangea/dnd";

interface ClientCardProps {
  client: Client;
  index: number;
}

const statusDotColors = {
  green: "bg-green-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
};

export function ClientCard({ client, index }: ClientCardProps) {
  const status = getStatusColor(client.last_contacted_at, client.follow_up_due_at);
  const days = client.last_contacted_at ? daysSince(client.last_contacted_at) : null;

  return (
    <Draggable draggableId={client.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
        >
          <Card
            className={cn(
              "p-3 mb-2 cursor-grab active:cursor-grabbing transition-shadow",
              snapshot.isDragging && "shadow-lg ring-2 ring-primary/20"
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full shrink-0",
                    statusDotColors[status]
                  )}
                  title={
                    status === "green"
                      ? "On track"
                      : status === "amber"
                      ? "Follow-up due within 24h"
                      : "Overdue"
                  }
                />
                <h4 className="font-medium text-sm truncate">{client.name}</h4>
              </div>
            </div>

            {client.company && (
              <p className="text-xs text-muted-foreground mt-1 ml-[18px] truncate">
                {client.company}
              </p>
            )}

            <div className="flex items-center justify-between mt-2 ml-[18px]">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <DollarSign className="h-3 w-3" />
                <span className="font-medium">{formatCurrency(client.deal_value)}</span>
              </div>

              {days !== null && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>{days}d ago</span>
                </div>
              )}
            </div>

            {status !== "green" && (
              <div className="mt-2 ml-[18px]">
                <Badge
                  variant={status === "red" ? "destructive" : "secondary"}
                  className="text-[10px] px-1.5 py-0"
                >
                  {status === "red" ? "Overdue" : "Follow-up soon"}
                </Badge>
              </div>
            )}
          </Card>
        </div>
      )}
    </Draggable>
  );
}

"use client";

import { useCallback } from "react";
import {
  DragDropContext,
  Droppable,
  type DropResult,
} from "@hello-pangea/dnd";
import type { Client } from "@/lib/types/database";
import type { PipelineStage } from "@/lib/types/database";
import { KANBAN_STAGES, PIPELINE_STAGES, formatCurrency, cn } from "@/lib/utils";
import { ClientCard } from "@/components/pipeline/client-card";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface KanbanBoardProps {
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  loading: boolean;
}

const stageLabels: Record<string, string> = Object.fromEntries(
  PIPELINE_STAGES.map((s) => [s.key, s.label])
);

const stageColors: Record<string, string> = {
  lead: "border-t-blue-500",
  proposal_sent: "border-t-purple-500",
  negotiating: "border-t-amber-500",
  closed_won: "border-t-green-500",
  ghosted: "border-t-gray-400",
};

export function KanbanBoard({ clients, setClients, loading }: KanbanBoardProps) {
  const { toast } = useToast();

  const getClientsForStage = useCallback(
    (stage: PipelineStage) =>
      clients.filter((c) => c.pipeline_stage === stage),
    [clients]
  );

  const getStageValue = useCallback(
    (stage: PipelineStage) =>
      clients
        .filter((c) => c.pipeline_stage === stage)
        .reduce((sum, c) => sum + c.deal_value, 0),
    [clients]
  );

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    )
      return;

    const newStage = destination.droppableId as PipelineStage;

    // Optimistic update
    setClients((prev) =>
      prev.map((c) =>
        c.id === draggableId ? { ...c, pipeline_stage: newStage } : c
      )
    );

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("clients")
        .update({ pipeline_stage: newStage })
        .eq("id", draggableId);

      if (error) throw error;

      toast({
        title: "Stage updated",
        description: `Client moved to ${stageLabels[newStage] || newStage}.`,
      });
    } catch (err) {
      console.error("Error updating pipeline stage:", err);
      // Revert optimistic update
      setClients((prev) =>
        prev.map((c) =>
          c.id === draggableId
            ? { ...c, pipeline_stage: source.droppableId as PipelineStage }
            : c
        )
      );
      toast({
        title: "Failed to update stage",
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <>
        {/* Desktop skeleton */}
        <div className="hidden md:grid md:grid-cols-5 gap-4">
          {KANBAN_STAGES.map((stage) => (
            <div key={stage} className="space-y-3">
              <Skeleton className="h-8 w-full rounded" />
              <Skeleton className="h-24 w-full rounded" />
              <Skeleton className="h-24 w-full rounded" />
            </div>
          ))}
        </div>
        {/* Mobile skeleton */}
        <div className="md:hidden space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded" />
          ))}
        </div>
      </>
    );
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      {/* Desktop: Kanban columns */}
      <div className="hidden md:grid md:grid-cols-5 gap-4">
        {KANBAN_STAGES.map((stage) => {
          const stageClients = getClientsForStage(stage);
          const stageValue = getStageValue(stage);

          return (
            <Droppable droppableId={stage} key={stage}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={cn(
                    "rounded-lg border border-t-4 bg-muted/30 p-3 min-h-[300px] transition-colors",
                    stageColors[stage] || "border-t-gray-400",
                    snapshot.isDraggingOver && "bg-muted/60"
                  )}
                >
                  <div className="mb-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-sm">
                        {stageLabels[stage] || stage}
                      </h3>
                      <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                        {stageClients.length}
                      </span>
                    </div>
                    {stageValue > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatCurrency(stageValue)}
                      </p>
                    )}
                  </div>

                  {stageClients.map((client, index) => (
                    <ClientCard
                      key={client.id}
                      client={client}
                      index={index}
                    />
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          );
        })}
      </div>

      {/* Mobile: List view */}
      <div className="md:hidden space-y-4">
        {KANBAN_STAGES.map((stage) => {
          const stageClients = getClientsForStage(stage);

          return (
            <Droppable droppableId={stage} key={`mobile-${stage}`}>
              {(provided) => (
                <div ref={provided.innerRef} {...provided.droppableProps}>
                  <div
                    className={cn(
                      "rounded-lg border border-t-4 bg-muted/30 p-3",
                      stageColors[stage] || "border-t-gray-400"
                    )}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-sm">
                        {stageLabels[stage] || stage}
                      </h3>
                      <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                        {stageClients.length}
                      </span>
                    </div>

                    {stageClients.length === 0 && (
                      <p className="text-xs text-muted-foreground py-2">
                        No clients
                      </p>
                    )}

                    {stageClients.map((client, index) => (
                      <ClientCard
                        key={client.id}
                        client={client}
                        index={index}
                      />
                    ))}
                    {provided.placeholder}
                  </div>
                </div>
              )}
            </Droppable>
          );
        })}
      </div>
    </DragDropContext>
  );
}

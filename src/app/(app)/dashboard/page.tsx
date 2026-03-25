"use client";

import { useEffect, useState } from "react";
import type { Client } from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { KanbanBoard } from "@/components/pipeline/kanban-board";
import { TodaysFocus } from "@/components/pipeline/todays-focus";
import { AddClientSheet } from "@/components/pipeline/add-client-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, DollarSign } from "lucide-react";

export default function DashboardPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    async function fetchClients() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        const { data, error } = await supabase
          .from("clients")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;
        setClients(data || []);
      } catch (err) {
        console.error("Error fetching clients:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchClients();
  }, []);

  const totalPipelineValue = clients.reduce(
    (sum, client) => sum + client.deal_value,
    0
  );

  const handleClientAdded = (client: Client) => {
    setClients((prev) => [client, ...prev]);
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            Manage your client pipeline and track deal progress.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Total pipeline value */}
          <div className="flex items-center gap-2 rounded-lg border bg-card px-4 py-2">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            {loading ? (
              <Skeleton className="h-5 w-20" />
            ) : (
              <span className="font-semibold text-sm">
                {formatCurrency(totalPipelineValue)}
              </span>
            )}
            <span className="text-xs text-muted-foreground hidden sm:inline">
              total pipeline
            </span>
          </div>
        </div>
      </div>

      {/* Today's Focus Strip */}
      {loading ? (
        <Skeleton className="h-14 w-full rounded-lg" />
      ) : (
        <TodaysFocus clients={clients} />
      )}

      {/* Kanban Board */}
      <KanbanBoard clients={clients} setClients={setClients} loading={loading} />

      {/* Floating Add Button */}
      <Button
        size="lg"
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50 p-0"
        onClick={() => setSheetOpen(true)}
      >
        <Plus className="h-6 w-6" />
        <span className="sr-only">Add new client</span>
      </Button>

      {/* Add Client Sheet */}
      <AddClientSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onClientAdded={handleClientAdded}
      />
    </div>
  );
}

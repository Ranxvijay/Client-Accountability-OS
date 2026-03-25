"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Client } from "@/lib/types/database";
import { formatCurrency, PIPELINE_STAGES } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const CHART_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#a78bfa",
  "#c4b5fd",
  "#818cf8",
  "#7c3aed",
];

const SOURCE_COLORS: Record<string, string> = {
  referral: "#22c55e",
  cold: "#3b82f6",
  inbound: "#f59e0b",
  social: "#ec4899",
  other: "#94a3b8",
};

export default function AnalyticsPage() {
  const supabase = createClient();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFreeUser, setIsFreeUser] = useState(false);

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("users")
        .select("subscription_status")
        .eq("id", user.id)
        .single();

      if (profile?.subscription_status === "free") {
        setIsFreeUser(true);
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("clients")
        .select("*")
        .eq("user_id", user.id);

      setClients(data ?? []);
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 p-6">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="h-64 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (isFreeUser) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="max-w-md text-muted-foreground">
          Upgrade to a paid plan to unlock pipeline analytics, close rate
          tracking, lead source breakdowns, and monthly trend reports.
        </p>
        <Button asChild>
          <a href="/settings?tab=billing">Upgrade Now</a>
        </Button>
      </div>
    );
  }

  // --- Compute stats ---
  const totalClients = clients.length;

  const closedWon = clients.filter((c) => c.pipeline_stage === "closed_won");
  const closedLost = clients.filter((c) => c.pipeline_stage === "closed_lost");
  const ghosted = clients.filter((c) => c.pipeline_stage === "ghosted");
  const totalClosed = closedWon.length + closedLost.length;
  const closeRate =
    totalClosed > 0 ? (closedWon.length / totalClosed) * 100 : 0;

  const ghostingRate =
    totalClients > 0 ? (ghosted.length / totalClients) * 100 : 0;

  // Average days to close (closed_won only, from created_at to now as approximation)
  const avgDaysToClose =
    closedWon.length > 0
      ? closedWon.reduce((sum, c) => {
          const created = new Date(c.created_at).getTime();
          const now = Date.now();
          return sum + (now - created) / (1000 * 60 * 60 * 24);
        }, 0) / closedWon.length
      : 0;

  // Pipeline value by stage
  const pipelineValueData = PIPELINE_STAGES.map((stage) => {
    const stageClients = clients.filter(
      (c) => c.pipeline_stage === stage.key
    );
    const value = stageClients.reduce((s, c) => s + c.deal_value, 0);
    return { name: stage.label, value, count: stageClients.length };
  });

  // Open pipeline value (active stages only)
  const openPipelineValue = clients
    .filter(
      (c) =>
        c.pipeline_stage !== "closed_won" &&
        c.pipeline_stage !== "closed_lost" &&
        c.pipeline_stage !== "ghosted"
    )
    .reduce((s, c) => s + c.deal_value, 0);

  // Lead sources
  const sourceMap: Record<string, number> = {};
  clients.forEach((c) => {
    sourceMap[c.source] = (sourceMap[c.source] || 0) + 1;
  });
  const sourceData = Object.entries(sourceMap).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
    key: name,
  }));

  // Monthly trend: deals added vs closed (last 12 months)
  const now = new Date();
  const monthlyData: { month: string; Added: number; Closed: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const label = d.toLocaleString("default", {
      month: "short",
      year: "2-digit",
    });

    const added = clients.filter((c) => {
      const cd = new Date(c.created_at);
      return cd.getFullYear() === year && cd.getMonth() === month;
    }).length;

    const closed = clients.filter((c) => {
      if (
        c.pipeline_stage !== "closed_won" &&
        c.pipeline_stage !== "closed_lost"
      )
        return false;
      const cd = new Date(c.created_at);
      return cd.getFullYear() === year && cd.getMonth() === month;
    }).length;

    monthlyData.push({ month: label, Added: added, Closed: closed });
  }

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-bold">Analytics</h1>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Close Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{closeRate.toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">
              {closedWon.length} won / {totalClosed} closed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg Days to Close
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {avgDaysToClose > 0 ? Math.round(avgDaysToClose) : "--"}
            </p>
            <p className="text-xs text-muted-foreground">
              Based on {closedWon.length} won deal
              {closedWon.length !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Open Pipeline Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatCurrency(openPipelineValue)}
            </p>
            <p className="text-xs text-muted-foreground">
              {totalClients} total deal{totalClients !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ghosting Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{ghostingRate.toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">
              {ghosted.length} ghosted / {totalClients} total
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pipeline Value by Stage */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pipeline Value by Stage</CardTitle>
          </CardHeader>
          <CardContent>
            {pipelineValueData.some((d) => d.value > 0) ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={pipelineValueData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(Number(v))}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                  <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No data yet
              </p>
            )}
          </CardContent>
        </Card>

        {/* Best Lead Sources */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lead Sources</CardTitle>
          </CardHeader>
          <CardContent>
            {sourceData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={sourceData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={4}
                    dataKey="value"
                    nameKey="name"
                    label={({ name, percent }) =>
                      `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                  >
                    {sourceData.map((entry, i) => (
                      <Cell
                        key={entry.key}
                        fill={
                          SOURCE_COLORS[entry.key] ||
                          CHART_COLORS[i % CHART_COLORS.length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No data yet
              </p>
            )}
          </CardContent>
        </Card>

        {/* Monthly Trend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Monthly Deals: Added vs Closed
            </CardTitle>
          </CardHeader>
          <CardContent>
            {monthlyData.some((d) => d.Added > 0 || d.Closed > 0) ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12 }} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Added"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Closed"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No data yet
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

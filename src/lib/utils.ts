import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function daysSince(date: string | Date): number {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function getStatusColor(
  lastContactedAt: string | null,
  followUpDueAt: string | null
): "green" | "amber" | "red" {
  if (!followUpDueAt) return "green";
  const now = new Date();
  const due = new Date(followUpDueAt);
  const hoursUntilDue = (due.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (hoursUntilDue < 0) return "red";
  if (hoursUntilDue < 24) return "amber";
  return "green";
}

export type PipelineStage =
  | "lead"
  | "proposal_sent"
  | "negotiating"
  | "closed_won"
  | "closed_lost"
  | "ghosted";

export const PIPELINE_STAGES: { key: PipelineStage; label: string }[] = [
  { key: "lead", label: "Lead" },
  { key: "proposal_sent", label: "Proposal Sent" },
  { key: "negotiating", label: "Negotiating" },
  { key: "closed_won", label: "Closed Won" },
  { key: "closed_lost", label: "Closed Lost" },
  { key: "ghosted", label: "Ghosted" },
];

export const KANBAN_STAGES: PipelineStage[] = [
  "lead",
  "proposal_sent",
  "negotiating",
  "closed_won",
  "ghosted",
];

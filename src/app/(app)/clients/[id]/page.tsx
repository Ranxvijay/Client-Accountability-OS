"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Client, Interaction } from "@/lib/types/database";
import type { PipelineStage, InteractionType } from "@/lib/types/database";
import { formatCurrency, daysSince, PIPELINE_STAGES, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  Phone,
  FileText,
  Send,
  Sparkles,
  Calendar,
  Clock,
  Mail,
  MessageSquare,
  Video,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const INTERACTION_META: Record<
  InteractionType,
  { icon: typeof Phone; label: string; color: string }
> = {
  call_logged: {
    icon: Phone,
    label: "Call Logged",
    color: "text-blue-500",
  },
  email_sent: {
    icon: Mail,
    label: "Email Sent",
    color: "text-green-500",
  },
  note_added: {
    icon: FileText,
    label: "Note Added",
    color: "text-amber-500",
  },
  meeting_logged: {
    icon: Video,
    label: "Meeting Logged",
    color: "text-purple-500",
  },
};

function formatTimestamp(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ClientDetailPage() {
  const router = useRouter();
  const params = useParams();
  const clientId = params.id as string;
  const supabase = createClient();
  const { toast } = useToast();

  const [client, setClient] = useState<Client | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  // Dialog states
  const [logCallOpen, setLogCallOpen] = useState(false);
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [dialogContent, setDialogContent] = useState("");
  const [dialogLoading, setDialogLoading] = useState(false);

  // Generate follow-up states
  const [generatedDraft, setGeneratedDraft] = useState("");
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setUserId(user.id);

      const { data: clientData, error: clientError } = await supabase
        .from("clients")
        .select("*")
        .eq("id", clientId)
        .single();

      if (clientError) throw clientError;
      setClient(clientData);

      const { data: interactionData, error: interactionError } = await supabase
        .from("interactions")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (interactionError) throw interactionError;
      setInteractions(interactionData ?? []);
    } catch {
      toast({
        title: "Error",
        description: "Failed to load client details.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [clientId, supabase, toast]);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const updatePipelineStage = async (stage: PipelineStage) => {
    if (!client) return;
    const { error } = await supabase
      .from("clients")
      .update({ pipeline_stage: stage })
      .eq("id", client.id);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update pipeline stage.",
        variant: "destructive",
      });
      return;
    }

    setClient((prev) => (prev ? { ...prev, pipeline_stage: stage } : prev));
    toast({ title: "Pipeline stage updated" });
  };

  const updateFollowUpDue = async (dateStr: string) => {
    if (!client) return;
    const isoDate = dateStr ? new Date(dateStr).toISOString() : null;
    const { error } = await supabase
      .from("clients")
      .update({ follow_up_due_at: isoDate })
      .eq("id", client.id);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update follow-up date.",
        variant: "destructive",
      });
      return;
    }

    setClient((prev) =>
      prev ? { ...prev, follow_up_due_at: isoDate } : prev
    );
    toast({ title: "Follow-up date updated" });
  };

  const saveInteraction = async (
    type: InteractionType,
    content: string,
    aiGenerated = false
  ) => {
    if (!userId || !client) return;

    const { data, error } = await supabase
      .from("interactions")
      .insert({
        client_id: client.id,
        user_id: userId,
        type,
        content,
        ai_generated: aiGenerated,
      })
      .select()
      .single();

    if (error) {
      toast({
        title: "Error",
        description: "Failed to save interaction.",
        variant: "destructive",
      });
      return null;
    }

    // Update last_contacted_at
    await supabase
      .from("clients")
      .update({ last_contacted_at: new Date().toISOString() })
      .eq("id", client.id);

    setClient((prev) =>
      prev ? { ...prev, last_contacted_at: new Date().toISOString() } : prev
    );
    setInteractions((prev) => [data, ...prev]);
    return data;
  };

  const handleLogCall = async () => {
    if (!dialogContent.trim()) return;
    setDialogLoading(true);
    await saveInteraction("call_logged", dialogContent.trim());
    setDialogLoading(false);
    setDialogContent("");
    setLogCallOpen(false);
    toast({ title: "Call logged successfully" });
  };

  const handleAddNote = async () => {
    if (!dialogContent.trim()) return;
    setDialogLoading(true);
    await saveInteraction("note_added", dialogContent.trim());
    setDialogLoading(false);
    setDialogContent("");
    setAddNoteOpen(false);
    toast({ title: "Note added successfully" });
  };

  const handleGenerateFollowUp = async () => {
    setGenerating(true);
    setGenerateOpen(true);
    setGeneratedDraft("");
    try {
      const res = await fetch("/api/generate-followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId }),
      });

      if (!res.ok) throw new Error("Failed to generate follow-up");

      const data = await res.json();
      setGeneratedDraft(data.content ?? data.draft ?? "");
    } catch {
      toast({
        title: "Error",
        description: "Failed to generate follow-up.",
        variant: "destructive",
      });
      setGenerateOpen(false);
    } finally {
      setGenerating(false);
    }
  };

  const handleSendFollowUp = async () => {
    if (!generatedDraft.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          content: generatedDraft.trim(),
        }),
      });

      if (!res.ok) throw new Error("Failed to send follow-up");

      await saveInteraction("email_sent", generatedDraft.trim(), true);
      setGenerateOpen(false);
      setGeneratedDraft("");
      toast({ title: "Follow-up sent successfully" });
    } catch {
      toast({
        title: "Error",
        description: "Failed to send follow-up email.",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendFollowUpManual = async () => {
    if (!dialogContent.trim()) return;
    setDialogLoading(true);
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          content: dialogContent.trim(),
        }),
      });

      if (!res.ok) throw new Error("Failed to send follow-up");

      await saveInteraction("email_sent", dialogContent.trim());
      setFollowUpOpen(false);
      setDialogContent("");
      toast({ title: "Follow-up sent successfully" });
    } catch {
      toast({
        title: "Error",
        description: "Failed to send follow-up email.",
        variant: "destructive",
      });
    } finally {
      setDialogLoading(false);
    }
  };

  // Convert follow_up_due_at ISO to datetime-local value
  const followUpLocalValue = client?.follow_up_due_at
    ? new Date(client.follow_up_due_at).toISOString().slice(0, 16)
    : "";

  if (loading) {
    return (
      <div className="container mx-auto max-w-4xl py-8 px-4 space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-12 w-3/4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="container mx-auto max-w-4xl py-8 px-4">
        <Button variant="ghost" onClick={() => router.push("/dashboard")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>
        <p className="mt-8 text-center text-muted-foreground">
          Client not found.
        </p>
      </div>
    );
  }

  const stageInfo = PIPELINE_STAGES.find(
    (s) => s.key === client.pipeline_stage
  );

  return (
    <div className="container mx-auto max-w-4xl py-8 px-4 space-y-6">
      {/* Back button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => router.push("/dashboard")}
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Dashboard
      </Button>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">{client.name}</h1>
          {client.company && (
            <p className="text-muted-foreground">{client.company}</p>
          )}
          <div className="flex items-center gap-3 flex-wrap">
            <Badge variant="secondary" className="text-sm">
              {formatCurrency(client.deal_value)}
            </Badge>
            {client.last_contacted_at && (
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Last contacted {daysSince(client.last_contacted_at)}d ago
              </span>
            )}
          </div>
        </div>

        {/* Pipeline Stage Select */}
        <div className="flex flex-col gap-1.5 min-w-[180px]">
          <Label className="text-xs text-muted-foreground">
            Pipeline Stage
          </Label>
          <Select
            value={client.pipeline_stage}
            onValueChange={(v) => updatePipelineStage(v as PipelineStage)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select stage">
                {stageInfo?.label ?? client.pipeline_stage}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PIPELINE_STAGES.map((stage) => (
                <SelectItem key={stage.key} value={stage.key}>
                  {stage.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Separator />

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          onClick={() => {
            setDialogContent("");
            setLogCallOpen(true);
          }}
        >
          <Phone className="mr-2 h-4 w-4" />
          Log a Call
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setDialogContent("");
            setAddNoteOpen(true);
          }}
        >
          <FileText className="mr-2 h-4 w-4" />
          Add Note
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setDialogContent("");
            setFollowUpOpen(true);
          }}
        >
          <Send className="mr-2 h-4 w-4" />
          Send Follow-up
        </Button>
        <Button onClick={handleGenerateFollowUp} disabled={generating}>
          <Sparkles className="mr-2 h-4 w-4" />
          {generating ? "Generating..." : "Generate Follow-up"}
        </Button>
      </div>

      {/* Follow-up due date */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Follow-up Due Date
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Input
            type="datetime-local"
            value={followUpLocalValue}
            onChange={(e) => updateFollowUpDue(e.target.value)}
            className="max-w-xs"
          />
        </CardContent>
      </Card>

      {/* Activity Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Activity Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          {interactions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No interactions yet. Log a call or add a note to get started.
            </p>
          ) : (
            <div className="space-y-4">
              {interactions.map((interaction) => {
                const meta = INTERACTION_META[interaction.type];
                const Icon = meta.icon;
                return (
                  <div
                    key={interaction.id}
                    className="flex gap-3 items-start group"
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                        meta.color
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">
                          {meta.label}
                        </span>
                        {interaction.ai_generated && (
                          <Badge
                            variant="outline"
                            className="text-xs gap-1 border-purple-300 text-purple-600"
                          >
                            <Sparkles className="h-3 w-3" />
                            AI Generated
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground ml-auto">
                          {formatTimestamp(interaction.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {interaction.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Log a Call Dialog */}
      <Dialog open={logCallOpen} onOpenChange={setLogCallOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log a Call</DialogTitle>
            <DialogDescription>
              Record the details of your call with {client.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="call-notes">Call Notes</Label>
            <Textarea
              id="call-notes"
              placeholder="What did you discuss?"
              value={dialogContent}
              onChange={(e) => setDialogContent(e.target.value)}
              rows={5}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setLogCallOpen(false)}
              disabled={dialogLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleLogCall}
              disabled={dialogLoading || !dialogContent.trim()}
            >
              {dialogLoading ? "Saving..." : "Save Call Log"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Note Dialog */}
      <Dialog open={addNoteOpen} onOpenChange={setAddNoteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Note</DialogTitle>
            <DialogDescription>
              Add a note about {client.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="note-content">Note</Label>
            <Textarea
              id="note-content"
              placeholder="Write your note..."
              value={dialogContent}
              onChange={(e) => setDialogContent(e.target.value)}
              rows={5}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddNoteOpen(false)}
              disabled={dialogLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddNote}
              disabled={dialogLoading || !dialogContent.trim()}
            >
              {dialogLoading ? "Saving..." : "Save Note"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Follow-up Dialog */}
      <Dialog open={followUpOpen} onOpenChange={setFollowUpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Follow-up</DialogTitle>
            <DialogDescription>
              Compose a follow-up message for {client.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="followup-content">Message</Label>
            <Textarea
              id="followup-content"
              placeholder="Write your follow-up message..."
              value={dialogContent}
              onChange={(e) => setDialogContent(e.target.value)}
              rows={6}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFollowUpOpen(false)}
              disabled={dialogLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendFollowUpManual}
              disabled={dialogLoading || !dialogContent.trim()}
            >
              <Send className="mr-2 h-4 w-4" />
              {dialogLoading ? "Sending..." : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generate Follow-up Dialog */}
      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-500" />
              AI-Generated Follow-up
            </DialogTitle>
            <DialogDescription>
              Review and edit the generated follow-up before sending.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {generating ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : (
              <>
                <Label htmlFor="generated-content">Message</Label>
                <Textarea
                  id="generated-content"
                  value={generatedDraft}
                  onChange={(e) => setGeneratedDraft(e.target.value)}
                  rows={8}
                />
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setGenerateOpen(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendFollowUp}
              disabled={generating || sending || !generatedDraft.trim()}
            >
              <Send className="mr-2 h-4 w-4" />
              {sending ? "Sending..." : "Send Follow-up"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

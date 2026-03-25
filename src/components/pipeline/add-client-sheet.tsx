"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PIPELINE_STAGES } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { Client, ClientSource, PipelineStage } from "@/lib/types/database";
import { Loader2 } from "lucide-react";

interface AddClientSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClientAdded: (client: Client) => void;
}

const CLIENT_SOURCES: { key: ClientSource; label: string }[] = [
  { key: "referral", label: "Referral" },
  { key: "cold", label: "Cold Outreach" },
  { key: "inbound", label: "Inbound" },
  { key: "social", label: "Social Media" },
  { key: "other", label: "Other" },
];

export function AddClientSheet({
  open,
  onOpenChange,
  onClientAdded,
}: AddClientSheetProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [source, setSource] = useState<ClientSource>("inbound");
  const [pipelineStage, setPipelineStage] = useState<PipelineStage>("lead");
  const [dealValue, setDealValue] = useState("");
  const [notes, setNotes] = useState("");

  const resetForm = () => {
    setName("");
    setEmail("");
    setCompany("");
    setSource("inbound");
    setPipelineStage("lead");
    setDealValue("");
    setNotes("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast({ title: "Not authenticated", variant: "destructive" });
        return;
      }

      const { data, error } = await supabase
        .from("clients")
        .insert({
          user_id: user.id,
          name: name.trim(),
          email: email.trim() || null,
          company: company.trim() || null,
          source,
          pipeline_stage: pipelineStage,
          deal_value: parseFloat(dealValue) || 0,
          notes: notes.trim() || null,
        })
        .select()
        .single();

      if (error) throw error;

      toast({ title: "Client added", description: `${name} has been added to your pipeline.` });
      onClientAdded(data);
      resetForm();
      onOpenChange(false);
    } catch (err) {
      console.error("Error adding client:", err);
      toast({
        title: "Failed to add client",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Add New Client</SheetTitle>
          <SheetDescription>
            Add a new client to your pipeline. Fill in the details below.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              placeholder="Client name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="client@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company">Company</Label>
            <Input
              id="company"
              placeholder="Company name"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="source">Source</Label>
            <Select value={source} onValueChange={(v) => setSource(v as ClientSource)}>
              <SelectTrigger>
                <SelectValue placeholder="Select source" />
              </SelectTrigger>
              <SelectContent>
                {CLIENT_SOURCES.map((s) => (
                  <SelectItem key={s.key} value={s.key}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pipeline_stage">Pipeline Stage</Label>
            <Select
              value={pipelineStage}
              onValueChange={(v) => setPipelineStage(v as PipelineStage)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select stage" />
              </SelectTrigger>
              <SelectContent>
                {PIPELINE_STAGES.map((s) => (
                  <SelectItem key={s.key} value={s.key}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="deal_value">Deal Value ($)</Label>
            <Input
              id="deal_value"
              type="number"
              placeholder="0"
              min="0"
              step="1"
              value={dealValue}
              onChange={(e) => setDealValue(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input
              id="notes"
              placeholder="Any notes about this client..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <SheetFooter className="pt-4">
            <SheetClose asChild>
              <Button type="button" variant="outline" disabled={loading}>
                Cancel
              </Button>
            </SheetClose>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add Client
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

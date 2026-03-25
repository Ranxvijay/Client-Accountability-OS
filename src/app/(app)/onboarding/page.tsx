"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import type { ClientSource, PipelineStage } from "@/lib/types/database";

const SERVICE_TYPES = [
  "Consulting",
  "Design",
  "Development",
  "Marketing",
  "Coaching",
  "Photography",
  "Writing",
  "Other",
];

const SOURCE_OPTIONS: { value: ClientSource; label: string }[] = [
  { value: "referral", label: "Referral" },
  { value: "cold", label: "Cold Outreach" },
  { value: "inbound", label: "Inbound" },
  { value: "social", label: "Social Media" },
  { value: "other", label: "Other" },
];

const PIPELINE_STAGE_OPTIONS: { value: PipelineStage; label: string }[] = [
  { value: "lead", label: "Lead" },
  { value: "proposal_sent", label: "Proposal Sent" },
  { value: "negotiating", label: "Negotiating" },
  { value: "closed_won", label: "Closed Won" },
  { value: "closed_lost", label: "Closed Lost" },
  { value: "ghosted", label: "Ghosted" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 fields
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("");
  const [serviceType, setServiceType] = useState("");

  // Step 2 fields
  const [brandVoice, setBrandVoice] = useState("");

  // Step 3 fields
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [clientSource, setClientSource] = useState<ClientSource>("referral");
  const [clientStage, setClientStage] = useState<PipelineStage>("lead");

  const totalSteps = 3;
  const progressValue = (step / totalSteps) * 100;

  function canProceed(): boolean {
    if (step === 1) return fullName.trim() !== "" && role.trim() !== "" && serviceType !== "";
    if (step === 2) return brandVoice.trim().length >= 10;
    return true;
  }

  async function handleComplete(skipClient: boolean) {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("You must be logged in to complete onboarding.");
        setLoading(false);
        return;
      }

      const { error: profileError } = await supabase
        .from("users")
        .update({
          full_name: fullName.trim(),
          role: role.trim(),
          service_type: serviceType,
          brand_voice: brandVoice.trim(),
          onboarding_completed: true,
        })
        .eq("id", user.id);

      if (profileError) {
        setError(profileError.message);
        setLoading(false);
        return;
      }

      if (!skipClient && clientName.trim() !== "") {
        const { error: clientError } = await supabase.from("clients").insert({
          user_id: user.id,
          name: clientName.trim(),
          email: clientEmail.trim() || null,
          company: clientCompany.trim() || null,
          source: clientSource,
          pipeline_stage: clientStage,
        });

        if (clientError) {
          setError(clientError.message);
          setLoading(false);
          return;
        }
      }

      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg space-y-6">
        {/* Progress indicator */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Step {step} of {totalSteps}</span>
            <span>{Math.round(progressValue)}%</span>
          </div>
          <Progress value={progressValue} className="h-2" />
        </div>

        {/* Step 1: Profile basics */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Welcome! Let&apos;s get you set up</CardTitle>
              <CardDescription>
                Tell us a bit about yourself and your business.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  placeholder="Jane Smith"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Your Role</Label>
                <Input
                  id="role"
                  placeholder="e.g. Freelance Designer, Agency Owner"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="serviceType">Primary Service Type</Label>
                <Select value={serviceType} onValueChange={setServiceType}>
                  <SelectTrigger id="serviceType">
                    <SelectValue placeholder="Select a service type" />
                  </SelectTrigger>
                  <SelectContent>
                    {SERVICE_TYPES.map((type) => (
                      <SelectItem key={type} value={type.toLowerCase()}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter className="justify-end">
              <Button onClick={() => setStep(2)} disabled={!canProceed()}>
                Continue
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Step 2: Brand voice */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Define Your Brand Voice</CardTitle>
              <CardDescription>
                Write 2-3 sentences the way you&apos;d naturally talk to a client. We&apos;ll
                use this to match your tone when generating messages.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="brandVoice">Your Communication Style</Label>
                <Textarea
                  id="brandVoice"
                  placeholder="e.g. Hey! Just wanted to check in on the project. Let me know if you need anything from my end — happy to hop on a quick call this week."
                  rows={5}
                  value={brandVoice}
                  onChange={(e) => setBrandVoice(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  This helps us generate follow-ups that sound like you, not a robot.
                </p>
              </div>
            </CardContent>
            <CardFooter className="justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={() => setStep(3)} disabled={!canProceed()}>
                Continue
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Step 3: First client (optional) */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>Add Your First Client</CardTitle>
              <CardDescription>
                Get started by adding a client, or skip this and do it later.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="clientName">Client Name</Label>
                <Input
                  id="clientName"
                  placeholder="Acme Corp"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientEmail">Email</Label>
                <Input
                  id="clientEmail"
                  type="email"
                  placeholder="contact@acme.com"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientCompany">Company</Label>
                <Input
                  id="clientCompany"
                  placeholder="Acme Corp"
                  value={clientCompany}
                  onChange={(e) => setClientCompany(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="clientSource">Source</Label>
                  <Select
                    value={clientSource}
                    onValueChange={(v) => setClientSource(v as ClientSource)}
                  >
                    <SelectTrigger id="clientSource">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SOURCE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="clientStage">Pipeline Stage</Label>
                  <Select
                    value={clientStage}
                    onValueChange={(v) => setClientStage(v as PipelineStage)}
                  >
                    <SelectTrigger id="clientStage">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PIPELINE_STAGE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}
            </CardContent>
            <CardFooter className="justify-between">
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setStep(2)} disabled={loading}>
                  Back
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleComplete(true)}
                  disabled={loading}
                >
                  Skip for now
                </Button>
              </div>
              <Button
                onClick={() => handleComplete(false)}
                disabled={loading || clientName.trim() === ""}
              >
                {loading ? "Saving..." : "Finish Setup"}
              </Button>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}

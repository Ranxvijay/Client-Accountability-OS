"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User, FollowUpRule, PipelineStage } from "@/lib/types/database";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/components/theme-provider";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const FOLLOW_UP_STAGES: { key: PipelineStage; label: string }[] = [
  { key: "lead", label: "Lead" },
  { key: "proposal_sent", label: "Proposal Sent" },
  { key: "negotiating", label: "Negotiating" },
];

export default function SettingsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [brandVoice, setBrandVoice] = useState("");
  const [role, setRole] = useState("");
  const [serviceType, setServiceType] = useState("");

  // Follow-up rules
  const [rules, setRules] = useState<
    Record<string, { id?: string; days: number }>
  >({
    lead: { days: 3 },
    proposal_sent: { days: 5 },
    negotiating: { days: 7 },
  });
  const [savingRules, setSavingRules] = useState(false);

  // Billing
  const [managingBilling, setManagingBilling] = useState(false);

  // Danger
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function load() {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (!authUser) return;

      const { data: profile } = await supabase
        .from("users")
        .select("*")
        .eq("id", authUser.id)
        .single();

      if (profile) {
        setUser(profile);
        setFullName(profile.full_name ?? "");
        setEmail(profile.email);
        setBrandVoice(profile.brand_voice ?? "");
        setRole(profile.role ?? "");
        setServiceType(profile.service_type ?? "");
      }

      // Load follow-up rules
      const { data: rulesData } = await supabase
        .from("follow_up_rules")
        .select("*")
        .eq("user_id", authUser.id);

      if (rulesData && rulesData.length > 0) {
        const mapped: Record<string, { id?: string; days: number }> = {
          lead: { days: 3 },
          proposal_sent: { days: 5 },
          negotiating: { days: 7 },
        };
        rulesData.forEach((r: FollowUpRule) => {
          if (mapped[r.pipeline_stage] !== undefined) {
            mapped[r.pipeline_stage] = { id: r.id, days: r.days_until_nudge };
          }
        });
        setRules(mapped);
      }

      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveProfile() {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("users")
      .update({
        full_name: fullName || null,
        brand_voice: brandVoice || null,
        role: role || null,
        service_type: serviceType || null,
      })
      .eq("id", user.id);

    setSaving(false);
    if (error) {
      toast({ title: "Error", description: "Failed to save profile.", variant: "destructive" });
    } else {
      toast({ title: "Saved", description: "Profile updated successfully." });
    }
  }

  async function saveFollowUpRules() {
    if (!user) return;
    setSavingRules(true);

    for (const stage of FOLLOW_UP_STAGES) {
      const rule = rules[stage.key];
      if (rule?.id) {
        await supabase
          .from("follow_up_rules")
          .update({ days_until_nudge: rule.days })
          .eq("id", rule.id);
      } else {
        await supabase.from("follow_up_rules").insert({
          user_id: user.id,
          pipeline_stage: stage.key,
          days_until_nudge: rule?.days ?? 3,
        });
      }
    }

    setSavingRules(false);
    toast({ title: "Saved", description: "Follow-up rules updated." });
  }

  async function handleManageBilling() {
    setManagingBilling(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast({ title: "Error", description: "Could not open billing portal.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Could not open billing portal.", variant: "destructive" });
    }
    setManagingBilling(false);
  }

  async function handleDeleteAccount() {
    if (!user) return;
    setDeleting(true);
    try {
      await supabase.from("clients").delete().eq("user_id", user.id);
      await supabase.from("follow_up_rules").delete().eq("user_id", user.id);
      await supabase.from("interactions").delete().eq("user_id", user.id);
      await supabase.from("users").delete().eq("id", user.id);
      await supabase.auth.signOut();
      router.push("/");
    } catch {
      toast({ title: "Error", description: "Failed to delete account.", variant: "destructive" });
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-4 text-muted-foreground">Loading...</p>
      </div>
    );
  }

  const isFree = user?.subscription_status === "free";

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="follow-up">Follow-up Rules</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="danger">Danger Zone</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={email} readOnly disabled />
              </div>

              <div className="space-y-2">
                <Label htmlFor="brandVoice">Brand Voice</Label>
                <Textarea
                  id="brandVoice"
                  value={brandVoice}
                  onChange={(e) => setBrandVoice(e.target.value)}
                  placeholder="Describe your communication style and tone..."
                  rows={3}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Input
                    id="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Freelance Designer"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="serviceType">Service Type</Label>
                  <Input
                    id="serviceType"
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    placeholder="e.g. Web Development"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Theme</Label>
                <div className="flex gap-2">
                  {(["light", "dark", "system"] as const).map((t) => (
                    <Button
                      key={t}
                      variant={theme === t ? "default" : "outline"}
                      size="sm"
                      onClick={() => setTheme(t)}
                    >
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={saveProfile} disabled={saving}>
                  {saving ? "Saving..." : "Save Profile"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Follow-up Rules Tab */}
        <TabsContent value="follow-up" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Follow-up Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Set how many days after last contact a follow-up reminder should
                trigger for each pipeline stage.
              </p>

              {FOLLOW_UP_STAGES.map((stage) => (
                <div
                  key={stage.key}
                  className="flex items-center justify-between gap-4"
                >
                  <Label className="min-w-[140px]">{stage.label}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={90}
                      className="w-20"
                      value={rules[stage.key]?.days ?? 3}
                      onChange={(e) =>
                        setRules((prev) => ({
                          ...prev,
                          [stage.key]: {
                            ...prev[stage.key],
                            days: parseInt(e.target.value) || 1,
                          },
                        }))
                      }
                    />
                    <span className="text-sm text-muted-foreground">days</span>
                  </div>
                </div>
              ))}

              <Separator />

              <div className="flex justify-end">
                <Button onClick={saveFollowUpRules} disabled={savingRules}>
                  {savingRules ? "Saving..." : "Save Rules"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Billing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Current Plan</p>
                  <p className="text-sm capitalize text-muted-foreground">
                    {user?.subscription_status ?? "free"}
                  </p>
                </div>
              </div>

              <Separator />

              {isFree ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Upgrade to unlock analytics, AI follow-up messages, and
                    more.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Card className="border-primary">
                      <CardContent className="pt-6">
                        <h3 className="font-semibold">Solo</h3>
                        <p className="mt-1 text-2xl font-bold">
                          $19<span className="text-sm font-normal">/mo</span>
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          Up to 50 clients, analytics, AI nudges
                        </p>
                        <Button className="mt-4 w-full" asChild>
                          <a href="/api/stripe/checkout?plan=solo">
                            Upgrade to Solo
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-6">
                        <h3 className="font-semibold">Agency</h3>
                        <p className="mt-1 text-2xl font-bold">
                          $49<span className="text-sm font-normal">/mo</span>
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          Unlimited clients, team features, priority support
                        </p>
                        <Button className="mt-4 w-full" variant="outline" asChild>
                          <a href="/api/stripe/checkout?plan=agency">
                            Upgrade to Agency
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Manage your subscription, update payment method, or cancel.
                  </p>
                  <Button
                    onClick={handleManageBilling}
                    disabled={managingBilling}
                  >
                    {managingBilling ? "Redirecting..." : "Manage Billing"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger Zone Tab */}
        <TabsContent value="danger" className="mt-6 space-y-6">
          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="text-destructive">Danger Zone</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Permanently delete your account and all associated data. This
                action cannot be undone.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive">Delete Account</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Are you absolutely sure?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete your account, all clients,
                      interactions, and settings. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      disabled={deleting}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {deleting ? "Deleting..." : "Yes, delete my account"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

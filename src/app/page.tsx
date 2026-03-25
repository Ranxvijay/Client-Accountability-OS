import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, BarChart3, Brain, Clock, Users } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <h1 className="text-xl font-bold">Client Accountability OS</h1>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link href="/signup">
              <Button>Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="container mx-auto px-4 py-24 text-center">
          <h2 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
            Stop losing clients to{" "}
            <span className="text-muted-foreground">forgotten follow-ups</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            A lightweight CRM built for freelancers and solo agencies. Track your pipeline,
            get AI-powered follow-up drafts, and never let a deal go cold.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/signup">
              <Button size="lg">
                Start for Free <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>

        <section className="border-t bg-muted/50 py-24">
          <div className="container mx-auto grid gap-8 px-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Users,
                title: "Visual Pipeline",
                desc: "Drag-and-drop Kanban board to manage every deal at a glance.",
              },
              {
                icon: Brain,
                title: "AI Follow-ups",
                desc: "One-click AI drafts written in your voice. Edit and send instantly.",
              },
              {
                icon: Clock,
                title: "Smart Reminders",
                desc: "Automatic follow-up scheduling based on deal stage. Never miss a beat.",
              },
              {
                icon: BarChart3,
                title: "Deal Analytics",
                desc: "Close rates, pipeline value, lead sources — all in one dashboard.",
              },
            ].map((feature) => (
              <div key={feature.title} className="rounded-lg border bg-card p-6">
                <feature.icon className="h-10 w-10 text-primary" />
                <h3 className="mt-4 font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{feature.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="container mx-auto px-4 py-24 text-center">
          <h2 className="text-3xl font-bold">Simple pricing</h2>
          <p className="mt-2 text-muted-foreground">Start free, upgrade when you need more.</p>
          <div className="mx-auto mt-12 grid max-w-4xl gap-8 md:grid-cols-3">
            {[
              { name: "Free", price: "$0", features: ["Up to 5 clients", "Pipeline board", "Manual follow-ups"] },
              { name: "Solo", price: "$19/mo", features: ["Unlimited clients", "AI follow-up drafts", "Analytics dashboard", "Daily digest emails"], highlight: true },
              { name: "Agency", price: "$49/mo", features: ["Everything in Solo", "Up to 5 team seats", "Shared workspace"] },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-lg border p-6 text-left ${plan.highlight ? "border-primary ring-1 ring-primary" : ""}`}
              >
                <h3 className="font-semibold">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold">{plan.price}</p>
                <ul className="mt-6 space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="text-sm text-muted-foreground">
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className="mt-6 block">
                  <Button variant={plan.highlight ? "default" : "outline"} className="w-full">
                    Get Started
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          Client Accountability OS
        </div>
      </footer>
    </div>
  );
}

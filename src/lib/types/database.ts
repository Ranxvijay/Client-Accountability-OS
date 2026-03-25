export type PipelineStage =
  | "lead"
  | "proposal_sent"
  | "negotiating"
  | "closed_won"
  | "closed_lost"
  | "ghosted";

export type InteractionType =
  | "email_sent"
  | "call_logged"
  | "note_added"
  | "meeting_logged";

export type SubscriptionStatus =
  | "free"
  | "solo"
  | "agency"
  | "canceled"
  | "past_due";

export type ClientSource =
  | "referral"
  | "cold"
  | "inbound"
  | "social"
  | "other";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          brand_voice: string | null;
          role: string | null;
          service_type: string | null;
          onboarding_completed: boolean;
          stripe_customer_id: string | null;
          subscription_status: SubscriptionStatus;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          brand_voice?: string | null;
          role?: string | null;
          service_type?: string | null;
          onboarding_completed?: boolean;
          stripe_customer_id?: string | null;
          subscription_status?: SubscriptionStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          brand_voice?: string | null;
          role?: string | null;
          service_type?: string | null;
          onboarding_completed?: boolean;
          stripe_customer_id?: string | null;
          subscription_status?: SubscriptionStatus;
          created_at?: string;
        };
      };
      clients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          email: string | null;
          company: string | null;
          source: ClientSource;
          pipeline_stage: PipelineStage;
          deal_value: number;
          created_at: string;
          last_contacted_at: string | null;
          follow_up_due_at: string | null;
          notes: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          email?: string | null;
          company?: string | null;
          source?: ClientSource;
          pipeline_stage?: PipelineStage;
          deal_value?: number;
          created_at?: string;
          last_contacted_at?: string | null;
          follow_up_due_at?: string | null;
          notes?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          email?: string | null;
          company?: string | null;
          source?: ClientSource;
          pipeline_stage?: PipelineStage;
          deal_value?: number;
          created_at?: string;
          last_contacted_at?: string | null;
          follow_up_due_at?: string | null;
          notes?: string | null;
        };
      };
      interactions: {
        Row: {
          id: string;
          client_id: string;
          user_id: string;
          type: InteractionType;
          content: string;
          ai_generated: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          user_id: string;
          type: InteractionType;
          content: string;
          ai_generated?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          user_id?: string;
          type?: InteractionType;
          content?: string;
          ai_generated?: boolean;
          created_at?: string;
        };
      };
      follow_up_rules: {
        Row: {
          id: string;
          user_id: string;
          pipeline_stage: PipelineStage;
          days_until_nudge: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          pipeline_stage: PipelineStage;
          days_until_nudge: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          pipeline_stage?: PipelineStage;
          days_until_nudge?: number;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      pipeline_stage: PipelineStage;
      interaction_type: InteractionType;
      subscription_status: SubscriptionStatus;
      client_source: ClientSource;
    };
  };
}

export type User = Database["public"]["Tables"]["users"]["Row"];
export type Client = Database["public"]["Tables"]["clients"]["Row"];
export type Interaction = Database["public"]["Tables"]["interactions"]["Row"];
export type FollowUpRule = Database["public"]["Tables"]["follow_up_rules"]["Row"];

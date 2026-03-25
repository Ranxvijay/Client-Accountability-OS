-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Enums
create type pipeline_stage as enum (
  'lead', 'proposal_sent', 'negotiating', 'closed_won', 'closed_lost', 'ghosted'
);

create type interaction_type as enum (
  'email_sent', 'call_logged', 'note_added', 'meeting_logged'
);

create type subscription_status as enum (
  'free', 'solo', 'agency', 'canceled', 'past_due'
);

create type client_source as enum (
  'referral', 'cold', 'inbound', 'social', 'other'
);

-- Users table
create table public.users (
  id uuid references auth.users on delete cascade primary key,
  email text not null unique,
  full_name text,
  brand_voice text,
  role text,
  service_type text,
  onboarding_completed boolean default false,
  stripe_customer_id text unique,
  subscription_status subscription_status default 'free',
  created_at timestamptz default now()
);

-- Clients table
create table public.clients (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.users(id) on delete cascade not null,
  name text not null,
  email text,
  company text,
  source client_source default 'other',
  pipeline_stage pipeline_stage default 'lead',
  deal_value numeric default 0,
  created_at timestamptz default now(),
  last_contacted_at timestamptz,
  follow_up_due_at timestamptz,
  notes text
);

-- Interactions table
create table public.interactions (
  id uuid default uuid_generate_v4() primary key,
  client_id uuid references public.clients(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  type interaction_type not null,
  content text not null,
  ai_generated boolean default false,
  created_at timestamptz default now()
);

-- Follow-up rules table
create table public.follow_up_rules (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.users(id) on delete cascade not null,
  pipeline_stage pipeline_stage not null,
  days_until_nudge integer not null default 3,
  unique(user_id, pipeline_stage)
);

-- Indexes
create index idx_clients_user_id on public.clients(user_id);
create index idx_clients_pipeline_stage on public.clients(pipeline_stage);
create index idx_clients_follow_up_due on public.clients(follow_up_due_at);
create index idx_interactions_client_id on public.interactions(client_id);
create index idx_interactions_created_at on public.interactions(created_at desc);

-- Row Level Security
alter table public.users enable row level security;
alter table public.clients enable row level security;
alter table public.interactions enable row level security;
alter table public.follow_up_rules enable row level security;

-- Users policies
create policy "Users can read own profile"
  on public.users for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.users for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.users for insert with check (auth.uid() = id);

-- Clients policies
create policy "Users can CRUD own clients"
  on public.clients for all using (auth.uid() = user_id);

-- Interactions policies
create policy "Users can CRUD own interactions"
  on public.interactions for all using (auth.uid() = user_id);

-- Follow-up rules policies
create policy "Users can CRUD own follow-up rules"
  on public.follow_up_rules for all using (auth.uid() = user_id);

-- Function to create default follow-up rules for new users
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email);

  insert into public.follow_up_rules (user_id, pipeline_stage, days_until_nudge)
  values
    (new.id, 'lead', 2),
    (new.id, 'proposal_sent', 3),
    (new.id, 'negotiating', 5);

  return new;
end;
$$ language plpgsql security definer;

-- Trigger to create user profile on signup
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Function to automatically set follow_up_due_at based on rules
create or replace function public.update_follow_up_due()
returns trigger as $$
declare
  days integer;
begin
  select days_until_nudge into days
  from public.follow_up_rules
  where user_id = new.user_id and pipeline_stage = new.pipeline_stage;

  if days is not null and new.last_contacted_at is not null then
    new.follow_up_due_at := new.last_contacted_at + (days || ' days')::interval;
  end if;

  return new;
end;
$$ language plpgsql security definer;

create trigger on_client_update_follow_up
  before insert or update of last_contacted_at, pipeline_stage on public.clients
  for each row execute procedure public.update_follow_up_due();

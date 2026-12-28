-- VISION 2027 database. Paste this whole file into Supabase > SQL Editor and press Run (once).
-- Every table is locked so a signed-in person can only ever see their own rows.

create table profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '',
  step_goal int not null default 9000 check (step_goal > 0),
  weights jsonb not null default '{"work":25,"business":15,"fitness":20,"discipline":15,"personal":10,"financial":5,"faith":5,"relationships":5}',
  onboarded boolean not null default false
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  unit text not null default '',
  start_value numeric,
  current_value numeric,
  target_value numeric not null,
  start_date date not null default '2027-01-01',
  deadline date not null default '2027-12-31',
  lead_ind text not null default '',
  lag_ind text not null default '',
  dependencies text not null default '',
  obstacles text not null default '',
  weekly text not null default '',
  daily text not null default '',
  next_step text not null default '',
  sort int not null default 0,
  updated_on date,
  unique (id, user_id),
  check (deadline > start_date)
);

create table goal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null,
  value numeric not null,
  date date not null,
  unique (goal_id, date),
  foreign key (goal_id, user_id) references goals (id, user_id) on delete cascade
);

create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  cadence text not null default 'daily' check (cadence in ('daily','weekly')),
  section text not null default 'daily' check (section in ('morning','daily','weekly')),
  category text not null default 'discipline',
  days int[] not null default '{0,1,2,3,4,5,6}',
  weekly_target int not null default 1 check (weekly_target between 1 and 14),
  start_date date not null default current_date,
  paused_from date,
  paused_until date,
  sort int not null default 0,
  unique (id, user_id)
);

create table habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null,
  date date not null,
  status text not null default 'done' check (status in ('done','excused')),
  count int not null default 1 check (count > 0),
  unique (habit_id, date),
  foreign key (habit_id, user_id) references habits (id, user_id) on delete cascade
);

create table priorities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  title text not null,
  category text not null default 'work',
  done boolean not null default false,
  sort int not null default 0
);

do $$
declare t text;
begin
  foreach t in array array['profiles','goals','goal_entries','habits','habit_logs','priorities'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_rows on %I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

-- Creates your starting goals and habits the first time you sign in (and never twice).
create or replace function seed_vision(today date) returns void
language plpgsql security invoker set search_path = public as $$
begin
  insert into profiles (user_id) values (auth.uid()) on conflict do nothing;
  if not found then return; end if;

  insert into goals (sort,title,unit,start_value,current_value,target_value,lead_ind,lag_ind,dependencies,obstacles,weekly,daily,next_step) values
  (1,'Closing commissions per month (Reece)','$/mo',null,null,20000,'Calls attended, offers presented, follow-ups completed','Commission earned and received','Call volume, show rate, offer value','Follow-up is the biggest known weakness','Work every open follow-up at least once','Finish due follow-ups before new tasks','Enter last month''s commission'),
  (2,'Business personal income per month','$/mo',null,null,20000,'Hours on the business, outreach, sales conversations','Personal take-home (not revenue)','A defined offer and verified client results','Closing work crowds out build time','Protect 2 to 4 hours for the business','Do one business action in any open block','Write who the first pilot client is'),
  (3,'Car debt','$',30000,null,0,'Extra payments made','Balance remaining','Income and tax reserve','Interest; add any other debts as separate goals','Check balance and spending','Spend on plan','Enter your exact payoff balance'),
  (4,'Savings and investments','$',null,null,30000,'Automatic transfers','Account balances','Income above expenses and taxes','Variable commission income','Transfer to savings','Spend on plan','Enter your current total (stretch target $50,000)'),
  (5,'Body weight','lb',null,null,185,'Workouts, protein, sleep','Weekly average weight','Nutrition plan and recovery','Shoulder injury limits overhead work','Complete planned workouts','Weigh in and hit protein','Enter today''s weight'),
  (6,'Body fat (estimate)','%',null,null,12,'Workouts, steps, nutrition','Estimated body fat','Consistent measuring method','Home estimates can be several points off','Same-method check-in every few weeks','Hit step goal','Enter your current estimate'),
  (7,'Books finished in 2027','books',0,0,24,'Pages read','Books completed','Phone-free time','Scrolling','Read about half a book','Read instead of scrolling','Pick the first book'),
  (8,'Half Ironman completed','race',0,0,1,'Swim, bike and run sessions','Race finish','Medical readiness and shoulder clearance for swimming','No swim or run baseline yet','Train only at a level your shoulder allows','Follow the day''s training','Book a shoulder evaluation');

  insert into habits (sort,title,cadence,section,category,days,weekly_target,start_date) values
  (1,'Wake up between 6 and 7 AM','daily','morning','discipline','{0,1,2,3,4,5,6}',1,today),
  (2,'Morning shower','daily','morning','discipline','{0,1,2,3,4,5,6}',1,today),
  (3,'Hydrate','daily','morning','fitness','{0,1,2,3,4,5,6}',1,today),
  (4,'Read the Bible or a book','daily','morning','personal','{0,1,2,3,4,5,6}',1,today),
  (5,'Review today''s priorities','daily','morning','discipline','{0,1,2,3,4,5,6}',1,today),
  (6,'Sales follow-ups and key activity','daily','daily','work','{1,2,3,4,5,6}',1,today),
  (7,'Complete scheduled workout','daily','daily','fitness','{1,2,3,4,5,6}',1,today),
  (8,'Hit step goal','daily','daily','fitness','{0,1,2,3,4,5,6}',1,today),
  (9,'No unplanned scrolling','daily','daily','discipline','{0,1,2,3,4,5,6}',1,today),
  (10,'In bed around 9 PM','daily','daily','fitness','{0,1,2,3,4,5,6}',1,today),
  (11,'Business development block','weekly','weekly','business','{0,1,2,3,4,5,6}',2,today),
  (12,'Stick to the spending plan check','weekly','weekly','financial','{0,1,2,3,4,5,6}',1,today),
  (13,'Meaningful contact: parents and brother','weekly','weekly','relationships','{0,1,2,3,4,5,6}',3,today),
  (14,'Reach out to extended family','weekly','weekly','relationships','{0,1,2,3,4,5,6}',1,today),
  (15,'Church or online service','weekly','weekly','faith','{0,1,2,3,4,5,6}',1,today);
end $$;
revoke execute on function seed_vision(date) from public, anon;
grant execute on function seed_vision(date) to authenticated;

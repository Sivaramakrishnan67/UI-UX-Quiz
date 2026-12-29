# UI/UX Questions

A 10-question quiz for students with a teacher dashboard. HTML, CSS, vanilla JavaScript and Supabase.

**Until you connect Supabase, nothing is saved online.** The quiz works, but Submit reports that it was not submitted and offers a text download. Teacher login is disabled.

## Run locally

Open a terminal in the `uiux-quiz` folder and run `python -m http.server 8000`, then visit http://localhost:8000.

## Connect Supabase

1. Create a project at https://supabase.com.
2. Open **SQL Editor**, paste this and click **Run**:

```sql
create function public.valid_answers(a jsonb) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(a) = 'array' then
    jsonb_array_length(a) = 10 and not exists (
      select 1 from jsonb_array_elements(a) e
      where jsonb_typeof(e) <> 'string'
         or (e #>> '{}') !~ '\S'
         or length(e #>> '{}') > 3000)
  else false end
$$;

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  student_name text not null check (length(trim(student_name)) between 1 and 80),
  batch text not null check (length(trim(batch)) between 1 and 40),
  answers jsonb not null check (public.valid_answers(answers)),
  submitted_at timestamptz not null default now()
);

create table public.teachers (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.submissions enable row level security;
alter table public.teachers enable row level security;

revoke all on public.submissions, public.teachers from anon, authenticated;
grant insert (student_name, batch, answers) on public.submissions to anon, authenticated;
grant select on public.submissions, public.teachers to authenticated;

create policy "Anyone can submit" on public.submissions
  for insert to anon, authenticated with check (true);

create policy "Teachers can check own access" on public.teachers
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Only teachers can read" on public.submissions
  for select to authenticated using (
    exists (select 1 from public.teachers t where t.user_id = (select auth.uid())));
```

3. Create the teacher: **Authentication > Users > Add user** (tick auto-confirm). Then run, with that email:

```sql
insert into public.teachers (user_id)
select id from auth.users where email = 'teacher@example.com';
```

4. In the Authentication settings, turn off new user sign-ups.
5. Copy the **Project URL** and the **publishable** (or legacy **anon**) key from the project's API settings into the top of `js/script.js`.

The publishable/anon key is meant to be public; Row Level Security protects the data. Never use the secret or `service_role` key.

## Test before sharing

- Submit a quiz and check that it appears in the teacher dashboard.
- Try the dashboard search, batch filter and CSV export.
- Try logging in with a non-teacher account: it must be refused.

## Deploy with GitHub Pages

1. Create a GitHub repository.
2. Upload the **contents** of `uiux-quiz`, so `index.html` is at the top level.
3. Go to **Settings > Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save.
4. After a minute or two, your site is at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

## Limitations

- Anyone with the link can submit, including more than once or under another name. For graded work, add student logins.
- Unsubmitted answers are lost if the page is reloaded (the browser warns first).

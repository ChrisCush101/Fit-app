-- Time4Gains: fills the App Review demo account with 8 weeks of sample workouts and 3 templates.
-- Steps: 1) In the app, sign up with the email below. 2) Paste this whole file into the Supabase SQL Editor and run it.
-- Safe to run again: it clears that account's workouts and templates first, then refills them with fresh dates.

do $$
declare
  demo_email text := 'time4gains.support+review@gmail.com';  -- change here if you use another email
  uid uuid;
begin
  select id into uid from auth.users where email = demo_email;
  if uid is null then raise exception 'Sign up in the app with % first, then run this again.', demo_email; end if;

  delete from public.workout_sets where user_id = uid;
  delete from public.workout_templates where user_id = uid;

  insert into public.workout_sets (user_id, performed_at, workout_name, duration_min, exercise, set_order, weight, reps, set_type)
  select uid,
         (date_trunc('day', now()) - ((7 - wk) * 7 + (6 - day_off)) * interval '1 day') + interval '17 hours 30 minutes' + (e.ord * interval '9 minutes'),
         d.title, 55, e.exercise, st, round(e.base + wk * e.step), e.reps, 'normal'
  from generate_series(0, 7) wk
  cross join (values (1, 0, 'Push Day'), (2, 2, 'Pull Day'), (3, 4, 'Leg Day')) as d(slot, day_off, title)
  join (values
    (1, 1, 'Bench Press (Barbell)', 135, 5, 8), (1, 2, 'Overhead Press (Barbell)', 85, 2.5, 8), (1, 3, 'Triceps Pushdown (Cable)', 50, 2.5, 12),
    (2, 1, 'Bent Over Row (Barbell)', 115, 5, 8), (2, 2, 'Lat Pulldown (Cable)', 100, 5, 10), (2, 3, 'Bicep Curl (Dumbbell)', 25, 1.25, 12),
    (3, 1, 'Squat (Barbell)', 185, 10, 6), (3, 2, 'Romanian Deadlift (Barbell)', 155, 5, 8), (3, 3, 'Leg Press', 270, 10, 12)
  ) as e(slot, ord, exercise, base, step, reps) on e.slot = d.slot
  cross join generate_series(1, 3) st
  where (date_trunc('day', now()) - ((7 - wk) * 7 + (6 - day_off)) * interval '1 day') <= now();

  insert into public.workout_templates (user_id, name, sort_order, exercises) values
    (uid, 'Push Day', 1, '[{"name":"Bench Press (Barbell)","mode":"wr","sets":3,"rest":120},{"name":"Overhead Press (Barbell)","mode":"wr","sets":3,"rest":90},{"name":"Triceps Pushdown (Cable)","mode":"wr","sets":3,"rest":60}]'::jsonb),
    (uid, 'Pull Day', 2, '[{"name":"Bent Over Row (Barbell)","mode":"wr","sets":3,"rest":120},{"name":"Lat Pulldown (Cable)","mode":"wr","sets":3,"rest":90},{"name":"Bicep Curl (Dumbbell)","mode":"wr","sets":3,"rest":60}]'::jsonb),
    (uid, 'Leg Day', 3, '[{"name":"Squat (Barbell)","mode":"wr","sets":3,"rest":150},{"name":"Romanian Deadlift (Barbell)","mode":"wr","sets":3,"rest":120},{"name":"Leg Press","mode":"wr","sets":3,"rest":90}]'::jsonb);
end $$;

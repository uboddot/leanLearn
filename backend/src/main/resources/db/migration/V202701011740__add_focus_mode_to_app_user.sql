-- Practicing by swiping in a view without distractions, on phones; on until the user switches it off.
alter table app_user
   add column focus_mode boolean not null default true;

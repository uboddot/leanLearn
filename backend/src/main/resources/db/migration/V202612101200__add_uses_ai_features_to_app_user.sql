-- Existing users get AI features; new users have to be enabled explicitly.
alter table app_user
   add column uses_ai_features boolean not null default true;

alter table app_user
   alter column uses_ai_features set default false;

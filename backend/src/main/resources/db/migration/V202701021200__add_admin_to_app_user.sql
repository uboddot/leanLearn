-- The admin account; created and updated on startup from app.admin.* (see AdminAccountInitializer).
alter table app_user
   add column admin boolean not null default false;

-- Words now belong to a user. The existing words (the V2 seed) have no owner, so they are dropped.
delete from voci;

alter table voci
   add column user_id          varchar(255) not null references app_user (id) on delete cascade,
   add column level            integer      not null default 1 check (level between 1 and 4),
   add column level_changed_at timestamptz  not null default now();

create index voci_user_id_idx on voci (user_id);

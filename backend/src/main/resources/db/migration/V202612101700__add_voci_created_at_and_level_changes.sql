-- When a word was added. Existing words never stored it; the time their level was last set is the best guess.
alter table voci add column created_at timestamptz;
update voci set created_at = level_changed_at;
alter table voci
   alter column created_at set not null,
   alter column created_at set default now();

-- Every level a word got, so the level of all words can be shown over time. Starts with level 1 on creation.
create table voci_level_change (
   id         varchar(255) primary key,
   voci_id    varchar(255) not null references voci (id) on delete cascade,
   level      integer      not null check (level between 1 and 4),
   changed_at timestamptz  not null
);

create index voci_level_change_voci_id_idx on voci_level_change (voci_id);

-- Existing words: added at level 1, and at their current level since it was last set.
insert into voci_level_change (id, voci_id, level, changed_at)
select gen_random_uuid()::text, id, 1, created_at from voci;

insert into voci_level_change (id, voci_id, level, changed_at)
select gen_random_uuid()::text, id, level, level_changed_at from voci where level > 1;

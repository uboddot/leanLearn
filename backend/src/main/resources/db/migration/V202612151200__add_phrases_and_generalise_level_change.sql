-- Phrases next to words: a sentence with its translation, or a scene (a short dialogue of several lines with
-- speakers) practised as one unit. Same level rules as voci.
create table phrase (
   id               varchar(255) primary key,
   user_id          varchar(255) not null references app_user (id) on delete cascade,
   title            varchar(255) check (title is null or length(trim(title)) > 0),
   level            integer      not null default 1 check (level between 1 and 4),
   level_changed_at timestamptz  not null default now(),
   created_at       timestamptz  not null default now()
);

create index phrase_user_id_idx on phrase (user_id);

-- The lines of a phrase in the order they are said: one without speaker for a plain phrase, a speaker on each for a
-- scene. 1 to 30 lines and speakers on all or none are checked by the API.
create table phrase_line (
   phrase_id   varchar(255) not null references phrase (id) on delete cascade,
   position    integer      not null check (position >= 0),
   speaker     varchar(50)  check (speaker is null or length(trim(speaker)) > 0),
   text        varchar(500) not null check (length(trim(text)) > 0),
   translation varchar(500) not null check (length(trim(translation)) > 0),
   primary key (phrase_id, position)
);

-- The level history now holds words and phrases: each row belongs to exactly one of them.
alter table voci_level_change rename to level_change;
alter table level_change rename constraint voci_level_change_pkey to level_change_pkey;
alter table level_change rename constraint voci_level_change_voci_id_fkey to level_change_voci_id_fkey;
alter table level_change rename constraint voci_level_change_level_check to level_change_level_check;
alter index voci_level_change_voci_id_idx rename to level_change_voci_id_idx;

alter table level_change
   alter column voci_id drop not null,
   add column phrase_id varchar(255) references phrase (id) on delete cascade,
   add constraint level_change_owner_check check (num_nonnulls(voci_id, phrase_id) = 1);

create index level_change_phrase_id_idx on level_change (phrase_id);

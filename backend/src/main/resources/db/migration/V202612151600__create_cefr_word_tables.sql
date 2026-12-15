-- Ready-made word lists by CEFR level, shared by all users (not owned by anyone). A word is a Finnish original with
-- its English translations; position keeps the source list's order within a level. Seeded by separate migrations.
create table cefr_word (
   id       varchar(255) primary key,
   level    varchar(10)  not null check (level in ('A1', 'A2.1', 'A2.2', 'A2', 'B1', 'B1.2', 'B2')),
   position integer      not null check (position >= 0),
   original varchar(255) not null check (length(trim(original)) > 0),
   pos      varchar(20),
   unique (level, original, pos)
);

-- The translations of a list word; position 0 is the main one. Same columns as voci_translation, so the
-- Translation embeddable can map both.
create table cefr_word_translation (
   cefr_word_id varchar(255) not null references cefr_word (id) on delete cascade,
   position     integer      not null check (position >= 0),
   text         varchar(255) not null check (length(trim(text)) > 0),
   note         varchar(255),
   labels       varchar(255),
   primary key (cefr_word_id, position)
);

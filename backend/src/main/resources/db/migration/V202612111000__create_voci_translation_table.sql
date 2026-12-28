-- The translations of a word, in the order the user chose: the first one is the main translation. A word has at
-- least one, which the API checks.
create table voci_translation (
   voci_id  varchar(255) not null references voci (id) on delete cascade,
   position integer      not null check (position >= 0),
   text     varchar(255) not null check (length(trim(text)) > 0),
   primary key (voci_id, position)
);

-- Existing words keep their one translation as the main one.
insert into voci_translation (voci_id, position, text)
select id, 0, translation from voci;

alter table voci drop column translation;

-- The part of speech, e.g. noun or verb, as the dictionary names it. Words added by hand may have none.
alter table voci add column pos varchar(20);

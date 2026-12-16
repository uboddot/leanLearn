-- Tags become rows of their own: one per user and name, shared by that user's words and phrases. voci_tag and
-- phrase_tag now link to them instead of holding the name.
create table tag (
   id      varchar(255) primary key,
   user_id varchar(255) not null references app_user (id) on delete cascade,
   name    varchar(30)  not null check (name = lower(name) and length(trim(name)) > 0),
   unique (user_id, name)
);

-- one tag per user and name of the existing word and phrase tags
insert into tag (id, user_id, name)
select gen_random_uuid()::text, user_id, name
from (select v.user_id, vt.tag as name from voci_tag vt join voci v on v.id = vt.voci_id
      union
      select p.user_id, pt.tag from phrase_tag pt join phrase p on p.id = pt.phrase_id) as used;

alter table voci_tag add column tag_id varchar(255) references tag (id) on delete cascade;
update voci_tag vt set tag_id = t.id
from voci v, tag t
where v.id = vt.voci_id and t.user_id = v.user_id and t.name = vt.tag;
alter table voci_tag
   drop constraint voci_tag_pkey,
   drop column tag,
   alter column tag_id set not null,
   add primary key (voci_id, tag_id);
create index voci_tag_tag_id_idx on voci_tag (tag_id);

alter table phrase_tag add column tag_id varchar(255) references tag (id) on delete cascade;
update phrase_tag pt set tag_id = t.id
from phrase p, tag t
where p.id = pt.phrase_id and t.user_id = p.user_id and t.name = pt.tag;
alter table phrase_tag
   drop constraint phrase_tag_pkey,
   drop column tag,
   alter column tag_id set not null,
   add primary key (phrase_id, tag_id);
create index phrase_tag_tag_id_idx on phrase_tag (tag_id);

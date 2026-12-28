-- Tags group words and phrases by topic, e.g. food or work. Lowercase and trimmed by the API, which also allows at
-- most 10 per item and no comma.
create table voci_tag (
   voci_id varchar(255) not null references voci (id) on delete cascade,
   tag     varchar(30)  not null check (tag = lower(tag) and length(trim(tag)) > 0),
   primary key (voci_id, tag)
);

create table phrase_tag (
   phrase_id varchar(255) not null references phrase (id) on delete cascade,
   tag       varchar(30)  not null check (tag = lower(tag) and length(trim(tag)) > 0),
   primary key (phrase_id, tag)
);

-- Example sentences of a word, in the order the user wrote them. A word may have none.
create table voci_example (
   voci_id  varchar(255) not null references voci (id) on delete cascade,
   position integer      not null check (position >= 0),
   sentence varchar(500) not null check (length(trim(sentence)) > 0),
   primary key (voci_id, position)
);

-- the order of the senses of one word: words of a user with the same original are its senses
alter table voci add column sense_position integer not null default 0 check (sense_position >= 0);

-- words that already share an original become its senses in the order they were added
update voci
set sense_position = numbered.position
from (select id, row_number() over (partition by user_id, original order by created_at, id) - 1 as position
      from voci) as numbered
where voci.id = numbered.id;

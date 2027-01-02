-- Thumbs up of users for a feedback, at most one each.
create table feedback_vote (
   feedback_id varchar(255) not null references feedback (id) on delete cascade,
   user_id     varchar(255) not null references app_user (id) on delete cascade,
   primary key (feedback_id, user_id)
);

create index feedback_vote_user_id_idx on feedback_vote (user_id);

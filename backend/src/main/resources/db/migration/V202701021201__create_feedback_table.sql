-- Bug reports, ideas and other feedback from visitors (user_id null, maybe a contact) and logged in users.
create table feedback (
   id           varchar(255)  primary key,
   user_id      varchar(255)  references app_user (id) on delete set null,
   type         varchar(20)   not null check (type in ('BUG', 'ISSUE', 'FEATURE', 'GENERAL')),
   message      varchar(2000) not null check (length(trim(message)) > 0),
   contact      varchar(255)  check (contact is null or length(trim(contact)) > 0),
   status       varchar(20)   not null default 'OPEN' check (status in ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
   issue_number integer       check (issue_number > 0),
   created_at   timestamptz   not null default now()
);

create index feedback_user_id_idx on feedback (user_id);

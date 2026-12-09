create table app_user (
   id            varchar(255) primary key,
   username      varchar(50)  not null unique check (length(username) >= 3),
   password_hash varchar(255) not null,
   created_at    timestamptz  not null default now()
);

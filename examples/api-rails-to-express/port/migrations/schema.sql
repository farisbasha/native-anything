-- Schema of the tables the API reads and writes, copied from the original's db/schema.rb (PostgreSQL types as Rails creates them).
-- The port applies this file when the database has no `users` table (src/migrate.ts).
CREATE TABLE users (
  id serial PRIMARY KEY,
  login varchar(100) NOT NULL,
  name varchar(100),
  email varchar NOT NULL,
  email_md5 varchar NOT NULL,
  email_public boolean NOT NULL DEFAULT false,
  location varchar,
  location_id integer,
  bio varchar,
  website varchar,
  company varchar,
  github varchar,
  twitter varchar,
  avatar varchar,
  state integer NOT NULL DEFAULT 1,
  tagline varchar,
  created_at timestamp,
  updated_at timestamp,
  encrypted_password varchar NOT NULL DEFAULT '',
  reset_password_token varchar,
  reset_password_sent_at timestamp,
  remember_created_at timestamp,
  sign_in_count integer NOT NULL DEFAULT 0,
  current_sign_in_at timestamp,
  last_sign_in_at timestamp,
  current_sign_in_ip varchar,
  last_sign_in_ip varchar,
  password_salt varchar NOT NULL DEFAULT '',
  persistence_token varchar NOT NULL DEFAULT '',
  single_access_token varchar NOT NULL DEFAULT '',
  perishable_token varchar NOT NULL DEFAULT '',
  topics_count integer NOT NULL DEFAULT 0,
  replies_count integer NOT NULL DEFAULT 0,
  type varchar(20),
  failed_attempts integer NOT NULL DEFAULT 0,
  unlock_token varchar,
  locked_at timestamp,
  team_users_count integer,
  followers_count integer DEFAULT 0,
  following_count integer DEFAULT 0,
  confirmation_token varchar,
  confirmed_at timestamp,
  confirmation_sent_at timestamp
);
CREATE UNIQUE INDEX index_users_on_login ON users (login);
CREATE UNIQUE INDEX index_users_on_email ON users (email);

CREATE TABLE nodes (
  id serial PRIMARY KEY,
  name varchar NOT NULL,
  summary varchar,
  sort integer NOT NULL DEFAULT 0,
  topics_count integer NOT NULL DEFAULT 0,
  created_at timestamp,
  updated_at timestamp
);

CREATE TABLE topics (
  id serial PRIMARY KEY,
  user_id integer NOT NULL,
  node_id integer NOT NULL,
  title varchar NOT NULL,
  body text NOT NULL,
  last_reply_id integer,
  last_reply_user_id integer,
  last_reply_user_login varchar,
  who_deleted varchar,
  last_active_mark integer,
  lock_node boolean DEFAULT false,
  suggested_at timestamp,
  grade integer DEFAULT 0,
  replied_at timestamp,
  replies_count integer NOT NULL DEFAULT 0,
  likes_count integer DEFAULT 0,
  mentioned_user_ids integer[] DEFAULT '{}',
  deleted_at timestamp,
  created_at timestamp,
  updated_at timestamp,
  closed_at timestamp,
  team_id integer
);
CREATE INDEX index_topics_on_node_id_and_deleted_at ON topics (node_id, deleted_at);
CREATE INDEX index_topics_on_user_id ON topics (user_id);

CREATE TABLE replies (
  id serial PRIMARY KEY,
  user_id integer NOT NULL,
  topic_id integer NOT NULL,
  body text NOT NULL,
  state integer NOT NULL DEFAULT 1,
  likes_count integer DEFAULT 0,
  mentioned_user_ids integer[] DEFAULT '{}',
  deleted_at timestamp,
  created_at timestamp,
  updated_at timestamp,
  action varchar,
  target_type varchar,
  target_id varchar,
  reply_to_id integer
);
CREATE INDEX index_replies_on_topic_id ON replies (topic_id);
CREATE INDEX index_replies_on_user_id ON replies (user_id);

CREATE TABLE notifications (
  id serial PRIMARY KEY,
  user_id integer NOT NULL,
  actor_id integer,
  notify_type varchar NOT NULL,
  target_type varchar,
  target_id integer,
  second_target_type varchar,
  second_target_id integer,
  third_target_type varchar,
  third_target_id integer,
  read_at timestamp,
  created_at timestamp NOT NULL,
  updated_at timestamp NOT NULL
);
CREATE INDEX index_notifications_on_user_id ON notifications (user_id);

CREATE TABLE actions (
  id serial PRIMARY KEY,
  action_type varchar NOT NULL,
  action_option varchar,
  target_type varchar,
  target_id integer,
  user_type varchar,
  user_id integer,
  created_at timestamp NOT NULL,
  updated_at timestamp NOT NULL
);
CREATE INDEX index_actions_on_target ON actions (target_type, target_id, action_type);
CREATE INDEX index_actions_on_user ON actions (user_type, user_id, action_type);

CREATE TABLE devices (
  id serial PRIMARY KEY,
  platform integer NOT NULL,
  user_id integer NOT NULL,
  token varchar NOT NULL,
  last_actived_at timestamp,
  created_at timestamp NOT NULL,
  updated_at timestamp NOT NULL
);
CREATE INDEX index_devices_on_user_id ON devices (user_id);

CREATE TABLE counters (
  id bigserial PRIMARY KEY,
  countable_type varchar,
  countable_id bigint,
  key varchar NOT NULL,
  value integer NOT NULL DEFAULT 0,
  created_at timestamp(6) NOT NULL,
  updated_at timestamp(6) NOT NULL
);
CREATE UNIQUE INDEX index_counters_on_countable_and_key ON counters (countable_type, countable_id, key);

CREATE TABLE oauth_applications (
  id serial PRIMARY KEY,
  name varchar NOT NULL,
  uid varchar NOT NULL,
  secret varchar NOT NULL,
  redirect_uri text NOT NULL,
  scopes varchar NOT NULL DEFAULT '',
  created_at timestamp,
  updated_at timestamp,
  owner_id integer,
  owner_type varchar,
  level integer NOT NULL DEFAULT 0,
  confidential boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX index_oauth_applications_on_uid ON oauth_applications (uid);

CREATE TABLE oauth_access_tokens (
  id serial PRIMARY KEY,
  resource_owner_id integer,
  application_id integer,
  token varchar NOT NULL,
  refresh_token varchar,
  expires_in bigint,
  revoked_at timestamp,
  created_at timestamp NOT NULL,
  scopes varchar
);
CREATE UNIQUE INDEX index_oauth_access_tokens_on_token ON oauth_access_tokens (token);
CREATE UNIQUE INDEX index_oauth_access_tokens_on_refresh_token ON oauth_access_tokens (refresh_token);

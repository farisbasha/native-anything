-- The schema the original's `sequelize.sync({ alter: true })` creates on an empty Postgres database, taken with
-- `pg_dump -s` after a local run of the original (port log entry 1). The port runs it once at start.
CREATE TABLE "Articles" (
    id integer NOT NULL,
    slug character varying(255),
    title character varying(255),
    description text,
    body text,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "userId" integer
);
CREATE SEQUENCE "Articles_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE "Articles_id_seq" OWNED BY "Articles".id;
CREATE TABLE "Comments" (
    id integer NOT NULL,
    body text,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "articleId" integer,
    "userId" integer
);
CREATE SEQUENCE "Comments_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE "Comments_id_seq" OWNED BY "Comments".id;
CREATE TABLE "Favorites" (
    "articleId" integer NOT NULL,
    "userId" integer NOT NULL
);
CREATE TABLE "Followers" (
    "userId" integer NOT NULL,
    "followerId" integer NOT NULL
);
CREATE TABLE "TagList" (
    "articleId" integer NOT NULL,
    "tagName" character varying(255) NOT NULL
);
CREATE TABLE "Tags" (
    name character varying(255) NOT NULL
);
CREATE TABLE "Users" (
    id integer NOT NULL,
    email character varying(255),
    username character varying(255),
    bio text,
    image text,
    password character varying(255),
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);
CREATE SEQUENCE "Users_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE "Users_id_seq" OWNED BY "Users".id;
ALTER TABLE ONLY "Articles" ALTER COLUMN id SET DEFAULT nextval('"Articles_id_seq"'::regclass);
ALTER TABLE ONLY "Comments" ALTER COLUMN id SET DEFAULT nextval('"Comments_id_seq"'::regclass);
ALTER TABLE ONLY "Users" ALTER COLUMN id SET DEFAULT nextval('"Users_id_seq"'::regclass);
ALTER TABLE ONLY "Articles"
    ADD CONSTRAINT "Articles_pkey" PRIMARY KEY (id);
ALTER TABLE ONLY "Comments"
    ADD CONSTRAINT "Comments_pkey" PRIMARY KEY (id);
ALTER TABLE ONLY "Favorites"
    ADD CONSTRAINT "Favorites_pkey" PRIMARY KEY ("articleId", "userId");
ALTER TABLE ONLY "Followers"
    ADD CONSTRAINT "Followers_pkey" PRIMARY KEY ("userId", "followerId");
ALTER TABLE ONLY "TagList"
    ADD CONSTRAINT "TagList_pkey" PRIMARY KEY ("articleId", "tagName");
ALTER TABLE ONLY "Tags"
    ADD CONSTRAINT "Tags_pkey" PRIMARY KEY (name);
ALTER TABLE ONLY "Users"
    ADD CONSTRAINT "Users_pkey" PRIMARY KEY (id);
ALTER TABLE ONLY "Articles"
    ADD CONSTRAINT "Articles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE ONLY "Comments"
    ADD CONSTRAINT "Comments_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Articles"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY "Comments"
    ADD CONSTRAINT "Comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE ONLY "Favorites"
    ADD CONSTRAINT "Favorites_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Articles"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY "Favorites"
    ADD CONSTRAINT "Favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY "Followers"
    ADD CONSTRAINT "Followers_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY "Followers"
    ADD CONSTRAINT "Followers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY "TagList"
    ADD CONSTRAINT "TagList_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Articles"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY "TagList"
    ADD CONSTRAINT "TagList_tagName_fkey" FOREIGN KEY ("tagName") REFERENCES "Tags"(name) ON UPDATE CASCADE ON DELETE CASCADE;


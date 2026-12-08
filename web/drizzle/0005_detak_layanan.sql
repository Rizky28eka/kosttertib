CREATE TABLE "service_heartbeats" (
	"name" varchar(40) PRIMARY KEY NOT NULL,
	"beat_at" timestamp with time zone NOT NULL
);

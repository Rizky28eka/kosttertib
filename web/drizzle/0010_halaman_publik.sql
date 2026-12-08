ALTER TABLE "properties" ADD COLUMN "public_slug" varchar(60);--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "published" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "contact_phone" varchar(30) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "photo_file_id" uuid;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_public_slug_unique" UNIQUE("public_slug");
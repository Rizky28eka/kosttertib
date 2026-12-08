ALTER TABLE "handovers" ADD COLUMN "overridden_by" uuid;--> statement-breakpoint
ALTER TABLE "handovers" ADD COLUMN "overridden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "handovers" ADD COLUMN "override_reason" text;--> statement-breakpoint
ALTER TABLE "room_bookings" ADD COLUMN "dp_outcome" varchar(12);--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_overridden_by_users_id_fk" FOREIGN KEY ("overridden_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
CREATE TABLE "floors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"name" varchar(60) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "floor_id" uuid;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "grid_x" integer;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "grid_y" integer;--> statement-breakpoint
ALTER TABLE "floors" ADD CONSTRAINT "floors_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "floors" ADD CONSTRAINT "floors_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "floors_property_number_uq" ON "floors" USING btree ("property_id","number");--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_floor_id_floors_id_fk" FOREIGN KEY ("floor_id") REFERENCES "public"."floors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "rooms_floor_cell_uq" ON "rooms" USING btree ("floor_id","grid_x","grid_y");--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_cell_complete" CHECK (("rooms"."floor_id" is null) = ("rooms"."grid_x" is null) and ("rooms"."floor_id" is null) = ("rooms"."grid_y" is null));
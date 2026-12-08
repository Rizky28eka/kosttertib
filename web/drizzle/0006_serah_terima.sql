CREATE TYPE "public"."handover_type" AS ENUM('checkin', 'checkout');--> statement-breakpoint
CREATE TABLE "handovers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"contract_id" uuid NOT NULL,
	"type" "handover_type" NOT NULL,
	"items" jsonb NOT NULL,
	"deduction_amount" integer DEFAULT 0 NOT NULL,
	"created_by" uuid NOT NULL,
	"confirmed_by" uuid,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "handovers_deduction_nonneg" CHECK ("handovers"."deduction_amount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "deposit_deducted" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_confirmed_by_users_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "handovers_contract_type_uq" ON "handovers" USING btree ("contract_id","type");--> statement-breakpoint
CREATE INDEX "handovers_org_idx" ON "handovers" USING btree ("org_id");--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_deduction_range" CHECK ("contracts"."deposit_deducted" >= 0 and "contracts"."deposit_deducted" <= "contracts"."deposit");
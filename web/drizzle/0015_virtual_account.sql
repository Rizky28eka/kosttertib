ALTER TABLE "payment_intents" ALTER COLUMN "qr_string" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD COLUMN "method" varchar(10) DEFAULT 'qris' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD COLUMN "bank" varchar(20);--> statement-breakpoint
ALTER TABLE "payment_intents" ADD COLUMN "va_number" varchar(60);
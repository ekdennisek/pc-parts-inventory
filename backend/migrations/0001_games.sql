CREATE TABLE "games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gtin" text,
	"name" text NOT NULL,
	"release_year" integer NOT NULL,
	"status" text NOT NULL,
	"tags" text[] NOT NULL,
	"case" text NOT NULL,
	"notes" text
);

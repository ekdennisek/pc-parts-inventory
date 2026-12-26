CREATE TABLE "cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "cases_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"supported_form_factors" text[] NOT NULL,
	"external_525_drives" integer NOT NULL,
	"external_35_drives" integer NOT NULL,
	"glass_panel" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cpus" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "cpus_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"cores" integer NOT NULL,
	"threads" integer NOT NULL,
	"base_clock" double precision NOT NULL,
	"boost_clock" double precision,
	"socket" text NOT NULL,
	"tdp" double precision,
	"codename" text,
	"part_number" text,
	"s_spec" text
);
--> statement-breakpoint
CREATE TABLE "graphics_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "graphics_cards_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"series" text,
	"memory" double precision NOT NULL,
	"memory_type" text,
	"core_clock" double precision,
	"boost_clock" double precision,
	"power_consumption" double precision,
	"interface" text NOT NULL,
	"pci_id" jsonb
);
--> statement-breakpoint
CREATE TABLE "motherboards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "motherboards_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean NOT NULL,
	"notes" text,
	"socket" text NOT NULL,
	"form_factor" text NOT NULL,
	"chipset" text NOT NULL,
	"memory_slots" integer NOT NULL,
	"memory_types" text[] NOT NULL,
	"max_memory" double precision NOT NULL,
	"expansion_slots" jsonb NOT NULL,
	"io_shield" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "peripherals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "peripherals_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"form_factor" text NOT NULL,
	"interface" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "power_supplies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "power_supplies_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"wattage" double precision NOT NULL,
	"efficiency" text,
	"modular" boolean NOT NULL,
	"form_factor" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ram" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "ram_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"capacity" double precision NOT NULL,
	"type" text NOT NULL,
	"speed" double precision NOT NULL,
	"timings" text,
	"voltage" double precision,
	"form_factor" text NOT NULL,
	"part_number" text,
	"heatsink" boolean
);
--> statement-breakpoint
CREATE TABLE "storage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "storage_entry_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"brand" text,
	"description" text,
	"release_year" integer,
	"condition" text,
	"box" boolean,
	"notes" text,
	"capacity" double precision NOT NULL,
	"type" text NOT NULL,
	"form_factor" text NOT NULL,
	"interface" text NOT NULL,
	"read_speed" double precision,
	"write_speed" double precision,
	"rpm" double precision
);

CREATE TABLE `event_payments` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`event_id` varchar(36) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`amount` int NOT NULL,
	`method` varchar(16) NOT NULL,
	`reference` varchar(64),
	`paid_at` datetime(3) NOT NULL,
	`note` varchar(191),
	`created_by` varchar(191),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `event_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`number` varchar(32) NOT NULL,
	`token` varchar(64) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'new',
	`customer_name` varchar(191) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`email` varchar(191),
	`event_type` varchar(64) NOT NULL,
	`event_date` datetime(3) NOT NULL,
	`event_time` varchar(40),
	`guests` int NOT NULL,
	`venue` text,
	`message` text,
	`interests` longtext,
	`budget` int,
	`quote_lines` longtext,
	`quote_notes` text,
	`discount` int NOT NULL DEFAULT 0,
	`total` int NOT NULL DEFAULT 0,
	`deposit_due` int NOT NULL DEFAULT 0,
	`quote_valid_until` datetime(3),
	`quoted_at` datetime(3),
	`accepted_at` datetime(3),
	`internal_notes` text,
	`customer_id` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `events_id` PRIMARY KEY(`id`),
	CONSTRAINT `events_tenant_number` UNIQUE(`tenant_id`,`number`),
	CONSTRAINT `events_token` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `event_payments` ADD CONSTRAINT `event_payments_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `event_payments` ADD CONSTRAINT `event_payments_event_id_events_id_fk` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `event_payments_event` ON `event_payments` (`event_id`);--> statement-breakpoint
CREATE INDEX `event_payments_tenant_paid` ON `event_payments` (`tenant_id`,`paid_at`);--> statement-breakpoint
CREATE INDEX `events_tenant_date` ON `events` (`tenant_id`,`event_date`);
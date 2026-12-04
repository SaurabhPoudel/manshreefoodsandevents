CREATE TABLE `expense_files` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`expense_id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`mime` varchar(64) NOT NULL,
	`size` int NOT NULL,
	`bytes` longblob NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `expense_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`spent_on` datetime(3) NOT NULL,
	`amount` int NOT NULL,
	`vat_amount` int NOT NULL DEFAULT 0,
	`category` varchar(64) NOT NULL,
	`supplier` varchar(120),
	`reference` varchar(64),
	`payment_method` varchar(16) NOT NULL DEFAULT 'cash',
	`paid` boolean NOT NULL DEFAULT true,
	`note` text,
	`created_by` varchar(191),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `expenses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `expense_files` ADD CONSTRAINT `expense_files_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `expense_files` ADD CONSTRAINT `expense_files_expense_id_expenses_id_fk` FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `expense_files_expense` ON `expense_files` (`expense_id`);--> statement-breakpoint
CREATE INDEX `expenses_tenant_spent` ON `expenses` (`tenant_id`,`spent_on`);
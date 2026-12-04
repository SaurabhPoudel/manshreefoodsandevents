CREATE TABLE `loyalty_ledger` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`customer_id` varchar(36) NOT NULL,
	`order_id` varchar(36),
	`kind` varchar(16) NOT NULL,
	`points` int NOT NULL,
	`note` varchar(191),
	`created_by` varchar(191),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `loyalty_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `customers` ADD `points` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `points_redeemed` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `loyalty_ledger` ADD CONSTRAINT `loyalty_ledger_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loyalty_ledger` ADD CONSTRAINT `loyalty_ledger_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `loyalty_customer` ON `loyalty_ledger` (`customer_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `loyalty_order` ON `loyalty_ledger` (`order_id`);
CREATE TABLE `customers` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`name` varchar(191) NOT NULL,
	`email` varchar(191),
	`marketing_opt_in` boolean NOT NULL DEFAULT false,
	`opt_in_at` datetime(3),
	`opt_out_at` datetime(3),
	`order_count` int NOT NULL DEFAULT 0,
	`total_spent` int NOT NULL DEFAULT 0,
	`first_order_at` datetime(3),
	`last_order_at` datetime(3),
	`last_address` text,
	`notes` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `customers_id` PRIMARY KEY(`id`),
	CONSTRAINT `customers_tenant_phone` UNIQUE(`tenant_id`,`phone`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `customer_id` varchar(36);--> statement-breakpoint
ALTER TABLE `orders` ADD `cancel_reason` varchar(255);--> statement-breakpoint
ALTER TABLE `orders` ADD `cancelled_at` datetime(3);--> statement-breakpoint
ALTER TABLE `orders` ADD `cancelled_by` varchar(191);--> statement-breakpoint
ALTER TABLE `customers` ADD CONSTRAINT `customers_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `customers_tenant_last` ON `customers` (`tenant_id`,`last_order_at`);--> statement-breakpoint
INSERT INTO `customers` (`id`, `tenant_id`, `phone`, `name`, `email`, `order_count`, `total_spent`, `first_order_at`, `last_order_at`)
SELECT UUID(), o.`tenant_id`, o.`phone`, MAX(o.`customer_name`), MAX(o.`email`),
       SUM(o.`status` <> 'cancelled'), SUM(CASE WHEN o.`status` <> 'cancelled' THEN o.`total` ELSE 0 END),
       MIN(o.`created_at`), MAX(o.`created_at`)
FROM `orders` o
GROUP BY o.`tenant_id`, o.`phone`;--> statement-breakpoint
UPDATE `orders` o JOIN `customers` c ON c.`tenant_id` = o.`tenant_id` AND c.`phone` = o.`phone` SET o.`customer_id` = c.`id`;

CREATE TABLE `order_ratings` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`rating` int NOT NULL,
	`tags` longtext,
	`comment` text,
	`testimonial_id` varchar(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `order_ratings_id` PRIMARY KEY(`id`),
	CONSTRAINT `order_ratings_order` UNIQUE(`order_id`)
);
--> statement-breakpoint
CREATE TABLE `order_refunds` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`amount` int NOT NULL,
	`method` varchar(16) NOT NULL,
	`reason` varchar(255) NOT NULL,
	`reference` varchar(64),
	`created_by` varchar(191),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `order_refunds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `refunded_amount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `order_ratings` ADD CONSTRAINT `order_ratings_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_ratings` ADD CONSTRAINT `order_ratings_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_refunds` ADD CONSTRAINT `order_refunds_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_refunds` ADD CONSTRAINT `order_refunds_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `order_ratings_tenant` ON `order_ratings` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `order_refunds_order` ON `order_refunds` (`order_id`);--> statement-breakpoint
CREATE INDEX `order_refunds_tenant` ON `order_refunds` (`tenant_id`,`created_at`);
CREATE TABLE `coupons` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`code` varchar(32) NOT NULL,
	`description` varchar(255),
	`kind` varchar(16) NOT NULL,
	`value` int NOT NULL DEFAULT 0,
	`min_order` int NOT NULL DEFAULT 0,
	`max_discount` int,
	`starts_at` datetime(3),
	`ends_at` datetime(3),
	`usage_limit` int,
	`per_customer_limit` int,
	`first_order_only` boolean NOT NULL DEFAULT false,
	`channel` varchar(16) NOT NULL DEFAULT 'all',
	`is_public` boolean NOT NULL DEFAULT false,
	`active` boolean NOT NULL DEFAULT true,
	`used_count` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `coupons_id` PRIMARY KEY(`id`),
	CONSTRAINT `coupons_tenant_code` UNIQUE(`tenant_id`,`code`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `coupon_code` varchar(32);--> statement-breakpoint
ALTER TABLE `coupons` ADD CONSTRAINT `coupons_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;
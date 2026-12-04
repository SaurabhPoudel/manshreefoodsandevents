ALTER TABLE `orders` ADD `source` varchar(16) DEFAULT 'online' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `table_label` varchar(32);--> statement-breakpoint
ALTER TABLE `orders` ADD `amount_tendered` int;--> statement-breakpoint
ALTER TABLE `orders` ADD `paid_at` datetime(3);--> statement-breakpoint
ALTER TABLE `orders` ADD `bill_number` varchar(32);--> statement-breakpoint
ALTER TABLE `orders` ADD `taken_by` varchar(191);--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_tenant_bill` UNIQUE(`tenant_id`,`bill_number`);--> statement-breakpoint
UPDATE `orders` SET `paid_at` = `updated_at` WHERE `payment_status` = 'paid' AND `paid_at` IS NULL;

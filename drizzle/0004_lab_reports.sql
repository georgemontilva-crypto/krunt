CREATE TABLE `lab_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`product_slug` varchar(64) NOT NULL,
	`flavor_key` varchar(64) NOT NULL,
	`hidden` boolean NOT NULL DEFAULT false,
	`title` varchar(255),
	`lab` varchar(255),
	`batch` varchar(120),
	`tested_on` varchar(32),
	`file_name` varchar(255),
	`size_bytes` int,
	`file` mediumblob,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lab_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `lab_report_product_flavor` UNIQUE(`product_slug`,`flavor_key`)
);

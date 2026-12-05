ALTER TABLE `products` ADD `coming_soon` boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Contact email hello@krunkd.com -> hello@krunkup.com (requested Dec 2026).
-- Only replaces the old address, so an email set by hand in the admin stays.
UPDATE `site_settings` SET `value` = 'hello@krunkup.com' WHERE `key` = 'email' AND `value` = 'hello@krunkd.com';

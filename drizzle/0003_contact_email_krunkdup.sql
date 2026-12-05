-- Contact email is hello@krunkdup.com (matches the site's domain).
-- Replaces the two earlier addresses only; an email set by hand in the admin stays.
UPDATE `site_settings` SET `value` = 'hello@krunkdup.com' WHERE `key` = 'email' AND `value` IN ('hello@krunkup.com', 'hello@krunkd.com');

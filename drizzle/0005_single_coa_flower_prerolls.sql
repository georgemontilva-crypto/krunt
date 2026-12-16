-- Flor y pre-rolls llevan un único COA de serie (FESA Labs, en client/public/coa).
-- Los reportes y datos (lote, laboratorio, fecha) guardados a mano desde el panel
-- para esos productos tapaban al nuevo: se quitan para que solo quede ese.
-- Antes se copian a una tabla de respaldo, por si hay que recuperar algún PDF.
CREATE TABLE IF NOT EXISTS `lab_reports_backup_20261216` AS SELECT * FROM `lab_reports` WHERE `product_slug` IN ('flower-jar','flower-1g','preroll-pack','preroll-tube');
--> statement-breakpoint
DELETE FROM `lab_reports` WHERE `product_slug` IN ('flower-jar','flower-1g','preroll-pack','preroll-tube');

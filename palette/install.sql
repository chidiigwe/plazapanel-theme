-- PlazaPanel colour palette: storage for the server-wide palette
-- selection. One row (id = 1) holds the selected preset name, or
-- 'custom' with the token values as JSON in `tokens`.
-- Idempotent: safe to run repeatedly.
CREATE TABLE IF NOT EXISTS `plazapanel_palette` (
    `id` INT NOT NULL,
    `preset` VARCHAR(32) NOT NULL DEFAULT 'harbour',
    `tokens` TEXT NULL,
    `updated_at` INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE `dice_rolls` ADD `kind` text DEFAULT 'dice' NOT NULL;--> statement-breakpoint
-- RF-06.11: giros antigos da roleta (mesma regra de inferRollKind em src/domain/dice.ts).
UPDATE `dice_rolls` SET `kind` = 'wheel'
WHERE json_array_length(`groups`) = 1
  AND json_extract(`groups`, '$[0].summable') = 0
  AND json_array_length(`groups`, '$[0].values') = 1
  AND substr(json_extract(`groups`, '$[0].label'), 1, 8) = 'Roleta (';

CREATE TABLE `presence_states` (
	`email` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`board_id` text NOT NULL,
	`last_seen` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

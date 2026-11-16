CREATE TABLE [device_files] (
	[device_id] varchar(36),
	[file_id] varchar(36),
	[workspace_id] varchar(36) NOT NULL,
	[checksum] varchar(64),
	[version] binary(8) NOT NULL,
	[synced_at] datetime2 NOT NULL CONSTRAINT [device_files_synced_at_default] DEFAULT (SYSUTCDATETIME()),
	CONSTRAINT [device_files_pkey] PRIMARY KEY([device_id],[file_id])
);
--> statement-breakpoint
CREATE TABLE [files] (
	[id] varchar(36) CONSTRAINT [files_id_default] DEFAULT (NEWID()),
	[workspace_id] varchar(36) NOT NULL,
	[path] nvarchar(800) NOT NULL,
	[kind] varchar(6) NOT NULL,
	[text_content] nvarchar(max),
	[binary_content] varbinary(max),
	[checksum] varchar(64),
	[size] int NOT NULL,
	[deleted_at] datetime2,
	[updated_at] datetime2 NOT NULL CONSTRAINT [files_updated_at_default] DEFAULT (SYSUTCDATETIME()),
	[updated_by_member_id] varchar(36) NOT NULL,
	[updated_by_device_id] varchar(36) NOT NULL,
	[version] rowversion,
	CONSTRAINT [files_pkey] PRIMARY KEY([id]),
	CONSTRAINT [uq_files_workspace_path] UNIQUE([workspace_id],[path])
);
--> statement-breakpoint
ALTER TABLE [devices] ADD [pull_cursor] binary(8);--> statement-breakpoint
ALTER TABLE [device_files] ADD CONSTRAINT [device_files_device_id_devices_id_fk] FOREIGN KEY ([device_id]) REFERENCES [devices]([id]);--> statement-breakpoint
ALTER TABLE [device_files] ADD CONSTRAINT [device_files_file_id_files_id_fk] FOREIGN KEY ([file_id]) REFERENCES [files]([id]);--> statement-breakpoint
ALTER TABLE [device_files] ADD CONSTRAINT [device_files_workspace_id_workspaces_id_fk] FOREIGN KEY ([workspace_id]) REFERENCES [workspaces]([id]);--> statement-breakpoint
ALTER TABLE [files] ADD CONSTRAINT [files_workspace_id_workspaces_id_fk] FOREIGN KEY ([workspace_id]) REFERENCES [workspaces]([id]);--> statement-breakpoint
ALTER TABLE [files] ADD CONSTRAINT [files_updated_by_member_id_members_id_fk] FOREIGN KEY ([updated_by_member_id]) REFERENCES [members]([id]);--> statement-breakpoint
ALTER TABLE [files] ADD CONSTRAINT [files_updated_by_device_id_devices_id_fk] FOREIGN KEY ([updated_by_device_id]) REFERENCES [devices]([id]);--> statement-breakpoint
CREATE INDEX [ix_device_files_workspace] ON [device_files] ([workspace_id]);--> statement-breakpoint
CREATE INDEX [ix_device_files_file] ON [device_files] ([file_id]);--> statement-breakpoint
CREATE INDEX [ix_files_workspace_version] ON [files] ([workspace_id],[version]);--> statement-breakpoint
CREATE INDEX [ix_files_updated_by_member] ON [files] ([updated_by_member_id]);--> statement-breakpoint
CREATE INDEX [ix_files_updated_by_device] ON [files] ([updated_by_device_id]);
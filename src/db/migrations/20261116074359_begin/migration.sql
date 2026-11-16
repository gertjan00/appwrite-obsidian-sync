CREATE TABLE [devices] (
	[id] varchar(36) CONSTRAINT [devices_id_default] DEFAULT (NEWID()),
	[created_at] datetime2 NOT NULL CONSTRAINT [devices_created_at_default] DEFAULT (SYSUTCDATETIME()),
	[last_seen_at] datetime2 NOT NULL CONSTRAINT [devices_last_seen_at_default] DEFAULT (SYSUTCDATETIME()),
	[workspace_id] varchar(36) NOT NULL,
	[member_id] varchar(36) NOT NULL,
	[name] nvarchar(100) NOT NULL,
	CONSTRAINT [devices_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [members] (
	[id] varchar(36) CONSTRAINT [members_id_default] DEFAULT (NEWID()),
	[created_at] datetime2 NOT NULL CONSTRAINT [members_created_at_default] DEFAULT (SYSUTCDATETIME()),
	[workspace_id] varchar(36) NOT NULL,
	[name] nvarchar(100) NOT NULL,
	[color] varchar(7) NOT NULL,
	CONSTRAINT [members_pkey] PRIMARY KEY([id]),
	CONSTRAINT [uq_members_workspace_name] UNIQUE([workspace_id],[name])
);
--> statement-breakpoint
CREATE TABLE [workspaces] (
	[id] varchar(36) CONSTRAINT [workspaces_id_default] DEFAULT (NEWID()),
	[created_at] datetime2 NOT NULL CONSTRAINT [workspaces_created_at_default] DEFAULT (SYSUTCDATETIME()),
	[name] nvarchar(200) NOT NULL,
	CONSTRAINT [workspaces_pkey] PRIMARY KEY([id]),
	CONSTRAINT [uq_workspaces_name] UNIQUE([name])
);
--> statement-breakpoint
ALTER TABLE [devices] ADD CONSTRAINT [devices_workspace_id_workspaces_id_fk] FOREIGN KEY ([workspace_id]) REFERENCES [workspaces]([id]);--> statement-breakpoint
ALTER TABLE [devices] ADD CONSTRAINT [devices_member_id_members_id_fk] FOREIGN KEY ([member_id]) REFERENCES [members]([id]);--> statement-breakpoint
ALTER TABLE [members] ADD CONSTRAINT [members_workspace_id_workspaces_id_fk] FOREIGN KEY ([workspace_id]) REFERENCES [workspaces]([id]);--> statement-breakpoint
CREATE INDEX [ix_devices_workspace] ON [devices] ([workspace_id]);--> statement-breakpoint
CREATE INDEX [ix_devices_member] ON [devices] ([member_id]);--> statement-breakpoint
CREATE INDEX [ix_members_workspace] ON [members] ([workspace_id]);
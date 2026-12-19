-- Idempotent patch for student password lifecycle metadata.
-- Safe for existing rows: MustChangePassword defaults to false; optional fields remain NULL.
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
    THROW 51000, 'Expected table dbo.Users was not found.', 1;

BEGIN TRANSACTION;

IF COL_LENGTH(N'dbo.Users', N'MustChangePassword') IS NULL
BEGIN
    ALTER TABLE dbo.Users
        ADD MustChangePassword bit NOT NULL
            CONSTRAINT DF_Users_MustChangePassword DEFAULT (0) WITH VALUES;
END;

IF COL_LENGTH(N'dbo.Users', N'InitialPasswordSentAt') IS NULL
BEGIN
    ALTER TABLE dbo.Users
        ADD InitialPasswordSentAt datetimeoffset(7) NULL;
END;

IF COL_LENGTH(N'dbo.Users', N'LastPasswordEmailError') IS NULL
BEGIN
    ALTER TABLE dbo.Users
        ADD LastPasswordEmailError nvarchar(500) NULL;
END;

IF EXISTS
(
    SELECT 1
    FROM sys.columns AS c
    WHERE c.object_id = OBJECT_ID(N'dbo.Users')
      AND c.name = N'MustChangePassword'
      AND (TYPE_NAME(c.user_type_id) <> N'bit' OR c.is_nullable <> 0)
)
    THROW 51001, 'MustChangePassword has an unexpected SQL type or nullability.', 1;

IF EXISTS
(
    SELECT 1
    FROM sys.columns AS c
    WHERE c.object_id = OBJECT_ID(N'dbo.Users')
      AND c.name = N'InitialPasswordSentAt'
      AND (TYPE_NAME(c.user_type_id) <> N'datetimeoffset' OR c.is_nullable <> 1)
)
    THROW 51002, 'InitialPasswordSentAt has an unexpected SQL type or nullability.', 1;

IF EXISTS
(
    SELECT 1
    FROM sys.columns AS c
    WHERE c.object_id = OBJECT_ID(N'dbo.Users')
      AND c.name = N'LastPasswordEmailError'
      AND (TYPE_NAME(c.user_type_id) <> N'nvarchar' OR c.max_length <> 1000 OR c.is_nullable <> 1)
)
    THROW 51003, 'LastPasswordEmailError has an unexpected SQL type or nullability.', 1;

IF NOT EXISTS
(
    SELECT 1
    FROM sys.default_constraints AS dc
    INNER JOIN sys.columns AS c
        ON c.object_id = dc.parent_object_id
       AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'dbo.Users')
      AND c.name = N'MustChangePassword'
)
BEGIN
    ALTER TABLE dbo.Users
        ADD CONSTRAINT DF_Users_MustChangePassword_Patch DEFAULT (0) FOR MustChangePassword;
END;

COMMIT TRANSACTION;

-- Eenmalig, als beheerder (bijv. in SSMS): een eigen login met alleen rechten op de databases van Vault sync.
-- De tabellen maak je hier NIET aan: dat doet de plugin zelf bij het verbinden (src/db/migrate.ts).
-- Vervang het wachtwoord, zet hetzelfde in .env.local (DB_PASSWORD) en in de plugin (Wachtwoord).
--
-- vaultsync       de database van de werkruimte (ook om in Obsidian mee te testen)
-- vaultsync_test  van de integratietests; wordt bij elke testrun leeggemaakt

USE master;
GO

IF SUSER_ID(N'vaultsync') IS NULL
	CREATE LOGIN [vaultsync] WITH PASSWORD = N'<kies een sterk wachtwoord>', CHECK_POLICY = ON, DEFAULT_DATABASE = [vaultsync];
GO

IF DB_ID(N'vaultsync') IS NULL CREATE DATABASE [vaultsync];
IF DB_ID(N'vaultsync_test') IS NULL CREATE DATABASE [vaultsync_test];
GO

-- lezers wachten niet op schrijvers (zelfde instelling als go-agreed)
ALTER DATABASE [vaultsync] SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
ALTER DATABASE [vaultsync_test] SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
GO

-- Per database: lezen, schrijven en tabellen beheren (nodig voor de migraties). Geen rechten daarbuiten.
USE [vaultsync];
GO
IF USER_ID(N'vaultsync') IS NULL CREATE USER [vaultsync] FOR LOGIN [vaultsync];
ALTER ROLE db_datareader ADD MEMBER [vaultsync];
ALTER ROLE db_datawriter ADD MEMBER [vaultsync];
ALTER ROLE db_ddladmin ADD MEMBER [vaultsync];
GO

USE [vaultsync_test];
GO
IF USER_ID(N'vaultsync') IS NULL CREATE USER [vaultsync] FOR LOGIN [vaultsync];
ALTER ROLE db_datareader ADD MEMBER [vaultsync];
ALTER ROLE db_datawriter ADD MEMBER [vaultsync];
ALTER ROLE db_ddladmin ADD MEMBER [vaultsync];
GO

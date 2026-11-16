-- Eenmalig, als beheerder (bijv. in SSMS): een eigen login met alleen rechten op de database van Vault sync.
-- De tabellen maak je hier NIET aan: dat doet de plugin zelf bij het verbinden (src/db/migrate.ts).
-- Vervang het wachtwoord, zet hetzelfde in .env.local (DB_PASSWORD) en in de plugin (Wachtwoord).
--
-- Obsidian  de database van de werkruimte; zolang alleen de ontwikkelaar hem gebruikt, draaien de
--           integratietests er ook op (ze ruimen hun eigen werkruimtes op)

USE master;
GO

IF SUSER_ID(N'obsidian') IS NULL
	CREATE LOGIN [obsidian] WITH PASSWORD = N'<kies een sterk wachtwoord>', CHECK_POLICY = ON, DEFAULT_DATABASE = [Obsidian];
GO

IF DB_ID(N'Obsidian') IS NULL CREATE DATABASE [Obsidian];
GO

-- lezers wachten niet op schrijvers (zelfde instelling als go-agreed)
ALTER DATABASE [Obsidian] SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
GO

-- Lezen, schrijven en tabellen beheren (nodig voor de migraties). Geen rechten daarbuiten.
USE [Obsidian];
GO
IF USER_ID(N'obsidian') IS NULL CREATE USER [obsidian] FOR LOGIN [obsidian];
ALTER ROLE db_datareader ADD MEMBER [obsidian];
ALTER ROLE db_datawriter ADD MEMBER [obsidian];
ALTER ROLE db_ddladmin ADD MEMBER [obsidian];
GO

// De enige plek waar connection de database opent of sluit; de verbinding zelf staat in src/db.
export { closeDatabase, isDatabaseOpen, openDatabase } from "@/db";
export type { DatabaseConfig } from "@/db";

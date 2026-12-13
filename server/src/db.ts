import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const file = process.env.DATABASE_PATH || './data/aeo.db';
fs.mkdirSync(path.dirname(file), { recursive: true });
export const db = new Database(file);
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS markets (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, industry TEXT NOT NULL, location TEXT NOT NULL, categories TEXT NOT NULL DEFAULT '[]', prompts TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS prospects (id INTEGER PRIMARY KEY AUTOINCREMENT, business_name TEXT NOT NULL, website TEXT NOT NULL, industry TEXT, location TEXT, contact_name TEXT, contact_email TEXT, contact_phone TEXT, market_id INTEGER, technical_score REAL, ai_visibility_score REAL, opportunity_score REAL, outreach_status TEXT NOT NULL DEFAULT 'New', notes TEXT, last_audit_id INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(market_id) REFERENCES markets(id));
CREATE TABLE IF NOT EXISTS audits (id INTEGER PRIMARY KEY AUTOINCREMENT, prospect_id INTEGER, url TEXT NOT NULL, status TEXT NOT NULL, started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, finished_at TEXT, score REAL, findings TEXT NOT NULL DEFAULT '{}', limitations TEXT NOT NULL DEFAULT '[]', FOREIGN KEY(prospect_id) REFERENCES prospects(id));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO settings(key,value) VALUES ('max_pages','15'),('timeout_ms','12000'),('delay_ms','350');
`);
export const json = (v: unknown) => JSON.stringify(v ?? []);
export const parse = <T>(v: string, fallback: T): T => { try { return JSON.parse(v) as T; } catch { return fallback; } };

import {databasePath} from './environment.js';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

if(process.env.NODE_TEST_CONTEXT&&(!process.env.DATABASE_PATH||process.env.NODE_ENV!=='test'))throw new Error('Tests require an explicit isolated DATABASE_PATH and NODE_ENV=test. Use npm test.');
const file = databasePath;
fs.mkdirSync(path.dirname(file), { recursive: true });
export const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
db.exec(`
CREATE TABLE IF NOT EXISTS markets (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, industry TEXT NOT NULL, location TEXT NOT NULL, categories TEXT NOT NULL DEFAULT '[]', prompts TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS prospects (id INTEGER PRIMARY KEY AUTOINCREMENT, business_name TEXT NOT NULL, website TEXT NOT NULL, industry TEXT, location TEXT, contact_name TEXT, contact_email TEXT, contact_phone TEXT, market_id INTEGER, technical_score REAL, ai_visibility_score REAL, opportunity_score REAL, outreach_status TEXT NOT NULL DEFAULT 'New', notes TEXT, last_audit_id INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(market_id) REFERENCES markets(id));
CREATE TABLE IF NOT EXISTS audits (id INTEGER PRIMARY KEY AUTOINCREMENT, prospect_id INTEGER, url TEXT NOT NULL, status TEXT NOT NULL, started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, finished_at TEXT, score REAL, findings TEXT NOT NULL DEFAULT '{}', limitations TEXT NOT NULL DEFAULT '[]', FOREIGN KEY(prospect_id) REFERENCES prospects(id));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO settings(key,value) VALUES ('max_pages','10'),('timeout_ms','12000'),('delay_ms','350');
`);
export const json = (v: unknown) => JSON.stringify(v ?? []);
export const parse = <T>(v: string, fallback: T): T => { try { return JSON.parse(v) as T; } catch { return fallback; } };

export function migrateCore() {
  const version = Number(db.pragma('user_version', {simple:true}));
  if (version > 2) throw new Error('This workspace requires a newer version of Prism.');
  if (version === 2) return;
  db.transaction(() => {
    db.exec(`
      ALTER TABLE markets ADD COLUMN intent TEXT NOT NULL DEFAULT '';
      UPDATE prospects SET opportunity_score=NULL;
      UPDATE prospects SET outreach_status='Discovered' WHERE outreach_status='New';
      UPDATE audits SET score=NULL, status='failed',
        findings=json_set(findings,'$.score',NULL,'$.error','Legacy audit recorded no successful pages.')
        WHERE status='complete' AND json_valid(findings)
        AND coalesce(json_array_length(findings,'$.pages'),0)=0;
      UPDATE prospects SET technical_score=NULL WHERE last_audit_id IN
        (SELECT id FROM audits WHERE status='failed');
      CREATE INDEX IF NOT EXISTS audit_history ON audits(prospect_id,id DESC);
      PRAGMA user_version=2;
    `);
  })();
}

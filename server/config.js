// Every setting in one place. Nothing here is a secret: secrets come only from the environment.
const os = require('node:os'), path = require('node:path'), e = process.env, on = v => /^(1|true|yes|on)$/i.test(v || '');
module.exports = {
  port: +(e.PORT || 8080), data: e.DATA_DIR || path.join(__dirname, '..', 'data'), databaseUrl: e.DATABASE_URL || '', publicUrl: (e.PUBLIC_URL || (e.RAILWAY_PUBLIC_DOMAIN ? 'https://' + e.RAILWAY_PUBLIC_DOMAIN : '') || e.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''),
  buyer: e.BUYER_NAME || 'Northlane Foods', demo: e.DEMO === undefined ? true : on(e.DEMO), deskPassword: e.DESK_PASSWORD || '', intakeToken: e.INTAKE_TOKEN || '',
  readers: Math.max(1, +(e.READERS || Math.min(4, os.availableParallelism()))), ocrWorkers: Math.max(1, +(e.OCR_WORKERS || Math.min(2, os.availableParallelism()))), cases: Math.max(1, +(e.CASES_AT_ONCE || 8)),
  maxFile: 15 * 1024 * 1024, maxFiles: 8, keepDays: +(e.KEEP_DAYS || 0), remindDays: +(e.REMIND_DAYS || 5), maxReminders: 2, retries: 4,
  cashfree: { id: e.CASHFREE_CLIENT_ID || '', secret: e.CASHFREE_CLIENT_SECRET || '', base: e.CASHFREE_BASE || (e.CASHFREE_CLIENT_ID ? (e.CASHFREE_ENV === 'live' ? 'https://api.cashfree.com/verification' : 'https://sandbox.cashfree.com/verification') : '') },
  vies: on(e.VIES_LIVE) ? 'https://ec.europa.eu/taxation_customs/vies/rest-api' : (e.VIES_BASE || ''), payee: e.PAYEE_BASE || '', payeeToken: e.PAYEE_TOKEN || '',
  mail: { resend: e.RESEND_API_KEY || '', smtp: e.SMTP_URL || '', from: e.MAIL_FROM || '', allow: (e.MAIL_ALLOW || '').toLowerCase().split(/[ ,]+/).filter(Boolean) }, slack: e.SLACK_WEBHOOK_URL || '',
  ai: e.GEMINI_API_KEY ? { kind: 'gemini', key: e.GEMINI_API_KEY, model: e.AI_MODEL || 'gemini-flash-latest' } : e.ANTHROPIC_API_KEY ? { kind: 'claude', key: e.ANTHROPIC_API_KEY, model: e.AI_MODEL || 'claude-haiku-5-5' } : null };

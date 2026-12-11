// Configuración del servidor. TODO sale de variables de entorno (o de .env en desarrollo); nada de secretos en el código.
import fs from 'node:fs';

// Carga .env sin dependencias (líneas CLAVE=valor). No pisa variables ya definidas en el entorno.
export function loadDotenv(file = new URL('../../.env', import.meta.url)) {
  try {
    for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* sin .env: se usa el entorno */ }
}

const num = (v, d) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));
const list = v => String(v ?? '').split(',').map(s => s.trim()).filter(Boolean);

export function makeConfig(env = process.env) {
  const prod = env.NODE_ENV === 'production';
  return {
    prod,
    port: num(env.PORT, 8080),
    host: env.HOST || '0.0.0.0',
    databaseUrl: env.DATABASE_URL || '',
    db: { poolMax: num(env.DB_POOL_MAX, 20), ssl: env.DATABASE_SSL === '1', statementTimeoutMs: num(env.DB_STATEMENT_TIMEOUT_MS, 15000) },
    // Orígenes del navegador que pueden llamar a la API con cookies (la app web). Mismo sitio = sin CORS.
    origins: list(env.ALLOWED_ORIGINS),
    // Cuántos proxies de confianza hay delante (nginx, balanceador): se usa X-Forwarded-For para la IP real. 0 = ninguno.
    trustProxy: num(env.TRUST_PROXY, 0),
    cookie: { name: 'bc_sid', secure: env.COOKIE_SECURE ? env.COOKIE_SECURE === '1' : prod },
    google: { clientId: env.GOOGLE_CLIENT_ID || '' },
    session: { idleDays: num(env.SESSION_IDLE_DAYS, 30), absoluteDays: num(env.SESSION_ABSOLUTE_DAYS, 180), touchEveryMs: 6 * 36e5, cacheMs: 60e3, cacheMax: 100000 },
    league: { cycleDays: 5, groupSize: 30, promote: 5, demote: 3, leagues: 17 },
    // EXP: lo informa el cliente, así que el servidor lo acota (por lote, por día y en la importación de invitado).
    xp: { maxPerBatch: num(env.XP_MAX_PER_BATCH, 600), maxPerDay: num(env.XP_MAX_PER_DAY, 4000), maxImport: 200000, historyDays: 1100 },
    clan: { max: 50, invitesPerDay: 20, maxPendingInvites: 30, inviteTtlDays: 7, coleaders: num(env.CLAN_MAX_COLEADERS, 5) },
    // Chat del clan: mensajes cortos de una línea, con límite de velocidad y sin repetir lo mismo en poco tiempo.
    chat: { maxLen: 500, minGapMs: num(env.CHAT_MIN_GAP_MS, 800), dupWindowMs: 15000, pageSize: 40, retentionDays: num(env.CHAT_RETENTION_DAYS, 30) },
    // Guerra de clanes: gana quien termine más lecciones. Los topes frenan a quien automatiza avisos (el cliente informa las lecciones).
    war: { sizes: [3, 5, 10, 15, 20, 30, 40, 50], hours: num(env.WAR_HOURS, 24), maxLessonsPerMember: num(env.WAR_MAX_LESSONS, 12), minLessonGapSec: num(env.WAR_MIN_GAP_SEC, 45), queueTtlHours: 6 },
    // Duelos 1vs1: al mejor de 3 problemas (empate → hasta 2 problemas de desempate). El servidor mide el tiempo con su reloj.
    duel: { rounds: 3, maxRounds: 5, countdownSec: num(env.DUEL_COUNTDOWN_SEC, 5), gapSec: num(env.DUEL_GAP_SEC, 4), lockoutSec: num(env.DUEL_LOCKOUT_SEC, 5), maxAttemptsPerRound: 10, inviteTtlMin: 10, queueTtlMin: 5 },
    social: { maxFollowing: 500, reportsPerDay: 10, boardMax: 1000, rankCap: 100000 },
    courses: list(env.COURSES || 'preescolar,primaria,secundaria,preparatoria,ingenieria-computacion,derecho,fisica,economia'),
    state: { maxBytes: 600 * 1024 },
    translation: {
      providers: list(env.TRANSLATION_PROVIDERS || 'gemini,google,mymemory'),
      geminiKey: env.GEMINI_API_KEY || '',
      geminiModels: list(env.TRANSLATION_MODELS || env.TRANSLATION_MODEL || 'gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite'),
      geminiBase: (env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, ''),
      googleKey: env.GOOGLE_TRANSLATE_API_KEY || '',
      myMemoryEmail: env.MYMEMORY_EMAIL || '',          // con correo, MyMemory sube su cupo diario gratuito
      langs: env.TRANSLATION_LANGS || 'default',          // 'default' = lista de Google Translate; 'all' = sin filtro
      maxTexts: num(env.TRANSLATION_MAX_TEXTS, 8),
      maxChars: num(env.TRANSLATION_MAX_CHARS, 1200),
      dailyCharBudget: num(env.TRANSLATION_DAILY_CHAR_BUDGET, 0),   // 0 = sin tope propio (lo limita el proveedor)
      timeoutMs: num(env.TRANSLATION_TIMEOUT_MS, 30000),
    },
    rate: { ipPerMin: num(env.RATE_IP_PER_MIN, 240), userPerMin: num(env.RATE_USER_PER_MIN, 300), routeScale: num(env.RATE_ROUTE_SCALE, 1) },
  };
}

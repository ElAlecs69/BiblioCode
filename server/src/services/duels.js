// Duelos 1vs1 estilo competencia: el MISMO problema para las dos personas, gana el punto quien lo resuelve primero.
//  · Al mejor de 3 problemas (se corta antes si ya no hay remontada). Empate → hasta 2 problemas de desempate; si sigue igual, empate.
//  · El problema depende del programa y nivel. Rust lo genera con una semilla, califica,
//    y mide el tiempo con su propio reloj. El navegador nunca recibe la solución ni puede adelantarse a la cuenta regresiva.
//  · Fallar bloquea esa ronda unos segundos (no se vale probar a ciegas) y hay un máximo de intentos por ronda.
//  · Sin temporizadores: cada lectura o respuesta avanza el duelo según el reloj (`advance`); el resultado es el mismo sin importar quién pregunte.
// Orden de candados: bloqueos consultivos por persona (ordenados por id) → fila del duelo.
import crypto from 'node:crypto';
import { bad, conflict, forbidden, notFound } from '../lib/errors.js';
import {
  DUEL_TIERS,
  duelCatalog,
  isDuelCourse,
  makeDuelProblem as makeProblem,
  publicDuelProblem as publicView,
} from '../../../src/wasm/client-logic.js';

const msOf = col => `(extract(epoch FROM ${col}) * 1000)::bigint`;
const COLS = `id, course_id, tier, seed, state, p1, p1_name, p2, p2_name, score1, score2, round, result,
  ${msOf('round_start')} AS start_ms, ${msOf('round_end')} AS end_ms, ${msOf('resolved_at')} AS resolved_ms, ${msOf('expires_at')} AS expires_ms,
  ${msOf('ended_at')} AS ended_ms, ${msOf('started_at')} AS started_ms`;
const limitSec = d => makeProblem(d.course_id, d.tier, d.seed, d.round - 1).timeLimitSec;

export const catalog = () => ({ programs: duelCatalog() });

// ───────────── reglas de avance ─────────────
function finishResult(cfg, d) {
  const diff = d.score1 - d.score2, n = d.round, base = cfg.duel.rounds;
  if (n < base) return Math.abs(diff) > base - n ? (diff > 0 ? 'p1' : 'p2') : null;     // ya nadie lo alcanza
  if (diff !== 0) return diff > 0 ? 'p1' : 'p2';
  return n >= cfg.duel.maxRounds ? 'draw' : null;
}
async function persist(c, d) {
  await c.query(
    `UPDATE duels SET state = $2, round = $3, score1 = $4, score2 = $5, result = $6,
        round_start = to_timestamp($7 / 1000.0), round_end = to_timestamp($8 / 1000.0), resolved_at = to_timestamp($9 / 1000.0),
        ended_at = to_timestamp($10 / 1000.0), started_at = to_timestamp($11 / 1000.0)
      WHERE id = $1`,
    [d.id, d.state, d.round, d.score1, d.score2, d.result, d.start_ms, d.end_ms, d.resolved_ms, d.ended_ms, d.started_ms]);
}
const recordRound = (c, d, winner, solvedMs) =>
  c.query('INSERT INTO duel_rounds (duel_id, n, winner, solved_ms) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [d.id, d.round, winner, solvedMs]);

// Lleva el duelo (ya bloqueado) al instante `now`. Puede cerrar rondas por tiempo, terminar el duelo o abrir la ronda siguiente.
export async function advance(c, cfg, d, now) {
  let changed = false;
  if (d.state === 'pending' && now >= d.expires_ms) { d.state = 'expired'; changed = true; }
  else if (d.state === 'active') {
    for (let guard = 0; guard < 10; guard++) {
      if (d.resolved_ms == null && now >= d.end_ms) { d.resolved_ms = d.end_ms; await recordRound(c, d, null, null); changed = true; }   // se acabó el tiempo
      if (d.resolved_ms == null) break;                                                                                                   // ronda en juego
      const fin = finishResult(cfg, d);
      if (fin) { d.state = 'finished'; d.result = fin; d.ended_ms = d.resolved_ms; changed = true; break; }
      const next = d.resolved_ms + cfg.duel.gapSec * 1000;
      if (now < next) break;                                                                                                              // pausa entre rondas
      d.round++; d.start_ms = next; d.end_ms = next + limitSec(d) * 1000; d.resolved_ms = null; changed = true;
    }
  }
  if (changed) await persist(c, d);
  return d;
}
const startDuel = (cfg, d, now) => { d.state = 'active'; d.round = 1; d.started_ms = now; d.start_ms = now + cfg.duel.countdownSec * 1000; d.end_ms = d.start_ms + limitSec(d) * 1000; d.resolved_ms = null; };

const lockUsers = async (c, ids) => { for (const id of [...new Set(ids)].sort()) await c.query('SELECT pg_advisory_xact_lock(727302, hashtext($1))', [id]); };
const busy = async (c, userId, exceptId = null) => (await c.query(`SELECT 1 FROM duels WHERE state IN ('pending','active') AND (p1 = $1 OR p2 = $1) AND ($2::uuid IS NULL OR id <> $2) LIMIT 1`, [userId, exceptId])).rowCount > 0;
const blocked = async (c, a, b) => (await c.query('SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)', [a, b])).rowCount > 0;
const lockDuel = async (c, id) => (await c.query(`SELECT ${COLS} FROM duels WHERE id = $1 FOR UPDATE`, [id])).rows[0];
const mustPlay = (d, userId) => { if (!d || (d.p1 !== userId && d.p2 !== userId)) throw notFound('Ese duelo no existe.'); };

// ───────────── vista para una persona ─────────────
async function view(c, cfg, d, userId, now) {
  const you = d.p1 === userId ? 1 : 2, mine = you === 1 ? d.score1 : d.score2, theirs = you === 1 ? d.score2 : d.score1;
  const opp = you === 1 ? { id: d.p2, name: d.p2_name } : { id: d.p1, name: d.p1_name };
  const rounds = (await c.query('SELECT n, winner, solved_ms FROM duel_rounds WHERE duel_id = $1 ORDER BY n', [d.id])).rows;
  const out = {
    id: d.id, courseId: d.course_id, tier: d.tier, state: d.state, serverNow: now, youAreChallenger: you === 1,
    you: { id: userId, score: mine }, opponent: { id: opp.id, name: opp.name, score: theirs },
    rounds: { base: cfg.duel.rounds, max: cfg.duel.maxRounds, history: rounds.map(r => ({ n: r.n, winner: r.winner == null ? null : r.winner === you ? 'you' : 'opponent', ms: r.solved_ms })) },
    round: d.round, phase: 'over', result: d.result == null ? null : d.result === 'draw' ? 'draw' : (d.result === 'p1') === (you === 1) ? 'win' : 'lose', expiresAt: d.expires_ms,
  };
  if (d.state === 'pending') out.phase = 'pending';
  if (d.state === 'active') {
    if (d.resolved_ms != null) { out.phase = 'between'; out.nextStartsAt = d.resolved_ms + cfg.duel.gapSec * 1000; }
    else if (now < d.start_ms) { out.phase = 'countdown'; out.startsAt = d.start_ms; }
    else {
      out.phase = 'play'; out.startsAt = d.start_ms; out.endsAt = d.end_ms;
      out.problem = publicView(makeProblem(d.course_id, d.tier, d.seed, d.round - 1));
      const a = (await c.query(`SELECT count(*)::int AS n, max(CASE WHEN NOT correct THEN ${msOf('made_at')} END) AS last_wrong FROM duel_attempts WHERE duel_id = $1 AND round = $2 AND user_id = $3`, [d.id, d.round, userId])).rows[0];
      out.attemptsLeft = Math.max(0, cfg.duel.maxAttemptsPerRound - a.n);
      if (a.last_wrong != null && now < a.last_wrong + cfg.duel.lockoutSec * 1000) out.lockedUntil = a.last_wrong + cfg.duel.lockoutSec * 1000;
    }
  }
  return out;
}
const withDuel = (db, cfg, userId, id, fn) => db.tx(async c => {
  const d = await lockDuel(c, id); mustPlay(d, userId);
  const now = await c.now(); await advance(c, cfg, d, now);
  return fn(c, d, now);
});

// ───────────── retos entre amigos ─────────────
function checkSetup(courseId, tier) {
  if (typeof courseId !== 'string' || !isDuelCourse(courseId)) throw bad('invalid_course', 'Ese programa todavía no tiene duelos.');
  if (!DUEL_TIERS.includes(tier)) throw bad('invalid_tier', 'Nivel no válido.');
}
const newSeed = () => crypto.randomBytes(8).toString('hex');
const names = async (c, a, b) => (await c.query('SELECT user_id, display_name FROM profiles WHERE user_id = ANY($1::uuid[])', [[a, b]])).rows;

async function insertDuel(c, cfg, now, { courseId, tier, p1, p1Name, p2, p2Name, active }) {
  const d = { course_id: courseId, tier, seed: newSeed(), round: 1, state: 'pending' };
  const r = (await c.query(
    `INSERT INTO duels (course_id, tier, seed, state, p1, p1_name, p2, p2_name, expires_at) VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, to_timestamp($8 / 1000.0)) RETURNING id`,
    [courseId, tier, d.seed, p1, p1Name, p2, p2Name, now + cfg.duel.inviteTtlMin * 6e4])).rows[0];
  if (active) { const row = await lockDuel(c, r.id); startDuel(cfg, row, now); await persist(c, row); return row; }
  return lockDuel(c, r.id);
}

export async function challenge(db, cfg, userId, { opponentId, courseId, tier }) {
  checkSetup(courseId, tier);
  if (opponentId === userId) throw conflict('invalid_target', 'No puedes retarte a ti mismo.');
  return db.tx(async c => {
    await lockUsers(c, [userId, opponentId]);
    const rows = await names(c, userId, opponentId), me = rows.find(r => r.user_id === userId), op = rows.find(r => r.user_id === opponentId);
    if (!me) throw forbidden('profile_required', 'Primero crea tu perfil.');
    if (!op) throw notFound('Esa persona no existe.');
    if (await blocked(c, userId, opponentId)) throw forbidden('blocked', 'No puedes retar a esta persona.');
    const now = await c.now();
    for (const id of [userId, opponentId]) for (const d of (await c.query(`SELECT id FROM duels WHERE state = 'pending' AND (p1 = $1 OR p2 = $1)`, [id])).rows) await advance(c, cfg, await lockDuel(c, d.id), now);
    if (await busy(c, userId)) throw conflict('already_in_duel', 'Ya tienes un duelo en curso o un reto pendiente.');
    if (await busy(c, opponentId)) throw conflict('opponent_busy', 'Esa persona está en otro duelo. Inténtalo en un momento.');
    await c.query('DELETE FROM duel_queue WHERE user_id = ANY($1::uuid[])', [[userId, opponentId]]);
    const d = await insertDuel(c, cfg, now, { courseId, tier, p1: userId, p1Name: me.display_name, p2: opponentId, p2Name: op.display_name, active: false });
    return view(c, cfg, d, userId, now);
  });
}
export const accept = (db, cfg, userId, id) => db.tx(async c => {
  await lockUsers(c, [userId]);
  const d = await lockDuel(c, id); mustPlay(d, userId);
  const now = await c.now(); await advance(c, cfg, d, now);
  if (d.state !== 'pending' || d.p2 !== userId) throw conflict('not_pending', 'Ese reto ya no está disponible.');
  if (await busy(c, userId, d.id)) throw conflict('already_in_duel', 'Ya estás en otro duelo.');
  await c.query('DELETE FROM duel_queue WHERE user_id = $1', [userId]);
  startDuel(cfg, d, now); await persist(c, d);
  return view(c, cfg, d, userId, now);
});
export const decline = (db, cfg, userId, id) => withDuel(db, cfg, userId, id, async (c, d, now) => {
  if (d.state !== 'pending' || d.p2 !== userId) throw conflict('not_pending', 'Ese reto ya no está disponible.');
  d.state = 'declined'; await persist(c, d); return { ok: true };
});
export const cancel = (db, cfg, userId, id) => withDuel(db, cfg, userId, id, async (c, d) => {
  if (d.state !== 'pending' || d.p1 !== userId) throw conflict('not_pending', 'Ese reto ya no se puede cancelar.');
  d.state = 'cancelled'; await persist(c, d); return { ok: true };
});
export const forfeit = (db, cfg, userId, id) => withDuel(db, cfg, userId, id, async (c, d, now) => {
  if (d.state === 'pending') { d.state = d.p1 === userId ? 'cancelled' : 'declined'; await persist(c, d); return view(c, cfg, d, userId, now); }
  if (d.state !== 'active') return view(c, cfg, d, userId, now);
  d.state = 'finished'; d.result = d.p1 === userId ? 'p2' : 'p1'; d.ended_ms = now; await persist(c, d);
  return view(c, cfg, d, userId, now);
});

// ───────────── buscar rival ─────────────
export async function queueJoin(db, cfg, userId, { courseId, tier }) {
  checkSetup(courseId, tier);
  return db.tx(async c => {
    await c.query('SELECT pg_advisory_xact_lock(727303, hashtext($1))', [`${courseId}:${tier}`]);       // un emparejamiento a la vez por programa y nivel
    await lockUsers(c, [userId]);
    const me = (await c.query('SELECT display_name FROM profiles WHERE user_id = $1', [userId])).rows[0];
    if (!me) throw forbidden('profile_required', 'Primero crea tu perfil.');
    const now = await c.now();
    for (const d of (await c.query(`SELECT id FROM duels WHERE state = 'pending' AND (p1 = $1 OR p2 = $1)`, [userId])).rows) await advance(c, cfg, await lockDuel(c, d.id), now);
    if (await busy(c, userId)) throw conflict('already_in_duel', 'Ya tienes un duelo en curso o un reto pendiente.');
    await c.query(`DELETE FROM duel_queue WHERE course_id = $1 AND tier = $2 AND created_at < to_timestamp($3 / 1000.0)`, [courseId, tier, now - cfg.duel.queueTtlMin * 6e4]);
    for (let tries = 0; tries < 5; tries++) {
      const opp = (await c.query(
        `SELECT q.user_id, p.display_name FROM duel_queue q JOIN profiles p ON p.user_id = q.user_id
          WHERE q.course_id = $1 AND q.tier = $2 AND q.user_id <> $3
            AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $3 AND b.blocked_id = q.user_id) OR (b.blocker_id = q.user_id AND b.blocked_id = $3))
          ORDER BY q.created_at LIMIT 1`, [courseId, tier, userId])).rows[0];
      if (!opp) break;
      await lockUsers(c, [userId, opp.user_id]);
      if (await busy(c, opp.user_id)) { await c.query('DELETE FROM duel_queue WHERE user_id = $1', [opp.user_id]); continue; }
      await c.query('DELETE FROM duel_queue WHERE user_id = ANY($1::uuid[])', [[userId, opp.user_id]]);
      const d = await insertDuel(c, cfg, now, { courseId, tier, p1: opp.user_id, p1Name: opp.display_name, p2: userId, p2Name: me.display_name, active: true });   // p1 = quien esperaba
      return { matched: true, duel: await view(c, cfg, d, userId, now) };
    }
    await c.query(`INSERT INTO duel_queue (user_id, course_id, tier, created_at) VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
                   ON CONFLICT (user_id) DO UPDATE SET course_id = EXCLUDED.course_id, tier = EXCLUDED.tier, created_at = EXCLUDED.created_at`, [userId, courseId, tier, now]);
    return { matched: false };
  });
}
export const queueLeave = async (db, userId) => { await db.query('DELETE FROM duel_queue WHERE user_id = $1', [userId]); return { ok: true }; };

// ───────────── lectura ─────────────
export const get = (db, cfg, userId, id) => withDuel(db, cfg, userId, id, (c, d, now) => view(c, cfg, d, userId, now));

// Lo que necesita la pantalla de duelos al abrir o al sondear: mi duelo vigente, retos que me hicieron y si estoy en cola.
export async function current(db, cfg, userId) {
  return db.tx(async c => {
    const now = await c.now();
    const ids = (await c.query(`SELECT id FROM duels WHERE state IN ('pending','active') AND (p1 = $1 OR p2 = $1) ORDER BY created_at DESC LIMIT 5`, [userId])).rows;
    let mine = null; const incoming = [];
    for (const { id } of ids) {
      const d = await lockDuel(c, id); await advance(c, cfg, d, now);
      if (d.state === 'active' || (d.state === 'pending' && d.p1 === userId)) mine ||= await view(c, cfg, d, userId, now);
      else if (d.state === 'pending') incoming.push({ id: d.id, from: d.p1_name, courseId: d.course_id, tier: d.tier, expiresAt: d.expires_ms });
    }
    // Un duelo recién terminado se muestra una vez para ver el resultado (últimos 2 minutos).
    if (!mine) {
      const r = (await c.query(`SELECT id FROM duels WHERE state = 'finished' AND (p1 = $1 OR p2 = $1) AND ended_at > to_timestamp($2 / 1000.0) ORDER BY ended_at DESC LIMIT 1`, [userId, now - 12e4])).rows[0];
      if (r) mine = await view(c, cfg, await lockDuel(c, r.id), userId, now);
    }
    const q = (await c.query(`SELECT course_id, tier, ${msOf('created_at')} AS since FROM duel_queue WHERE user_id = $1`, [userId])).rows[0] || null;
    return { serverNow: now, duel: mine, incoming, queue: q && { courseId: q.course_id, tier: q.tier, since: q.since } };
  });
}
export async function history(db, userId) {
  const { rows } = await db.query(
    `SELECT id, course_id, tier, p1, p1_name, p2_name, score1, score2, result, ${msOf('ended_at')} AS ended FROM duels
      WHERE state = 'finished' AND (p1 = $1 OR p2 = $1) ORDER BY ended_at DESC LIMIT 10`, [userId]);
  const out = { wins: 0, losses: 0, draws: 0, recent: [] };
  for (const r of rows) {
    const you1 = r.p1 === userId, res = r.result === 'draw' ? 'draw' : (r.result === 'p1') === you1 ? 'win' : 'lose';
    out[res === 'win' ? 'wins' : res === 'lose' ? 'losses' : 'draws']++;
    out.recent.push({ id: r.id, courseId: r.course_id, tier: r.tier, opponent: you1 ? r.p2_name : r.p1_name, you: you1 ? r.score1 : r.score2, them: you1 ? r.score2 : r.score1, result: res, endedAt: r.ended });
  }
  return out;
}

// ───────────── responder ─────────────
export const answer = (db, cfg, userId, id, { round, text }) => withDuel(db, cfg, userId, id, async (c, d, now) => {
  const reply = async (outcome, extra = {}) => ({ outcome, ...extra, duel: await view(c, cfg, d, userId, now) });
  if (d.state !== 'active') return reply('over');
  if (round !== d.round || d.resolved_ms != null || now >= d.end_ms) return reply('late');
  if (now < d.start_ms) return reply('early');
  const a = (await c.query(`SELECT count(*)::int AS n, max(CASE WHEN NOT correct THEN ${msOf('made_at')} END) AS last_wrong FROM duel_attempts WHERE duel_id = $1 AND round = $2 AND user_id = $3`, [d.id, d.round, userId])).rows[0];
  if (a.n >= cfg.duel.maxAttemptsPerRound) return reply('locked', { message: 'Ya no te quedan intentos en esta ronda.', retryMs: null });
  if (a.last_wrong != null && now < a.last_wrong + cfg.duel.lockoutSec * 1000) return reply('locked', { message: 'Espera un momento antes de volver a intentar.', retryMs: a.last_wrong + cfg.duel.lockoutSec * 1000 - now });
  const res = makeProblem(d.course_id, d.tier, d.seed, d.round - 1).check(String(text).slice(0, 200));
  if (res.invalid) return reply('invalid', { message: res.invalid });                      // no se entiende: no cuenta como intento
  await c.query('INSERT INTO duel_attempts (duel_id, round, user_id, correct, made_at) VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))', [d.id, d.round, userId, res.ok, now]);
  if (!res.ok) return reply('wrong');
  const side = d.p1 === userId ? 1 : 2;
  if (side === 1) d.score1++; else d.score2++;
  d.resolved_ms = now;
  await recordRound(c, d, side, now - d.start_ms);
  await persist(c, d);
  await advance(c, cfg, d, now);                                                            // ¿ya decidió el duelo?
  return reply('correct', { ms: now - d.start_ms });
});

// Para el worker: reta caducados y colas viejas.
export async function sweep(db, cfg) {
  const now = await db.now();
  const a = await db.query(`UPDATE duels SET state = 'expired' WHERE state = 'pending' AND expires_at <= to_timestamp($1 / 1000.0)`, [now]);
  const b = await db.query(`DELETE FROM duel_queue WHERE created_at < to_timestamp($1 / 1000.0)`, [now - cfg.duel.queueTtlMin * 6e4]);
  return a.rowCount + b.rowCount;
}

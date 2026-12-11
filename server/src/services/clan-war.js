// Guerras de clanes. Gana el clan que termine MÁS lecciones mientras dura la guerra.
//  · Solo el fundador y los colíderes buscan guerra, eligiendo cuántos participantes por lado (3…50).
//  · Dos clanes que buscan el MISMO tamaño se emparejan; participan los `size` miembros con más EXP del ciclo (así los rivales son parejos).
//  · Cada participante aporta como máximo `maxLessonsPerMember` lecciones y como mínimo `minLessonGapSec` entre una y otra:
//    una sola persona no gana la guerra por su cuenta y automatizar avisos no sirve de mucho. Las lecciones las informa el cliente
//    (igual que el EXP), por eso existe el reporte «hace trampa»; el servidor deduplica por sesión y aplica los topes.
//  · La guerra termina sola: la primera lectura o escritura después de ends_at la liquida (idempotente), y el worker barre las olvidadas.
// Orden de candados: perfil → clan → (clan rival) → guerra/jugador.
import { bad, conflict, forbidden } from '../lib/errors.js';
import { cycleOf } from '../lib/time.js';
import { lockProfile, roleOf } from './clans.js';
import { postSystem } from './clan-chat.js';

const msOf = col => `(extract(epoch FROM ${col}) * 1000)::bigint`;

async function settleWar(c, cfg, warId, now) {
  const w = (await c.query(`SELECT id FROM clan_wars WHERE id = $1 AND state = 'active' AND ends_at <= to_timestamp($2 / 1000.0) FOR UPDATE`, [warId, now])).rows[0];
  if (!w) return false;
  const sides = (await c.query('SELECT side, clan_id, clan_name, lessons FROM clan_war_sides WHERE war_id = $1 ORDER BY side', [warId])).rows;
  const [a, b] = sides, winner = a.lessons > b.lessons ? 0 : b.lessons > a.lessons ? 1 : null;
  await c.query(`UPDATE clan_wars SET state = 'ended', settled_at = to_timestamp($2 / 1000.0), winner_side = $3 WHERE id = $1`, [warId, now, winner]);
  await c.query('UPDATE clan_war_sides SET active = false WHERE war_id = $1', [warId]);
  for (const s of sides) {
    const o = sides[1 - s.side];
    const txt = winner === null ? `🤝 La guerra contra ${o.clan_name} terminó en empate: ${s.lessons} a ${o.lessons} lecciones.`
      : winner === s.side ? `🏆 ¡Ganamos la guerra contra ${o.clan_name}! ${s.lessons} a ${o.lessons} lecciones.`
      : `🛡️ Perdimos la guerra contra ${o.clan_name}: ${s.lessons} a ${o.lessons} lecciones. ¡Revancha!`;
    await postSystem(c, s.clan_id, txt, now);
  }
  return true;
}

async function settleClanIfDue(c, cfg, clanId, now) {
  const r = (await c.query(`SELECT s.war_id FROM clan_war_sides s WHERE s.clan_id = $1 AND s.active`, [clanId])).rows[0];
  if (r) await settleWar(c, cfg, r.war_id, now);
}

// Para el worker: liquida las guerras vencidas que nadie volvió a mirar.
export async function settleDue(db, cfg) {
  let n = 0;
  for (;;) {
    const now = await db.now();
    const ids = (await db.query(`SELECT id FROM clan_wars WHERE state = 'active' AND ends_at <= to_timestamp($1 / 1000.0) ORDER BY ends_at LIMIT 50`, [now])).rows;
    if (!ids.length) return n;
    for (const { id } of ids) if (await db.tx(async c => settleWar(c, cfg, id, await c.now()))) n++;
    if (ids.length < 50) return n;
  }
}

async function createWar(c, cfg, now, size, sideClans) {
  const cycle = cycleOf(now, cfg.league.cycleDays);
  const war = (await c.query(
    `INSERT INTO clan_wars (size, starts_at, ends_at) VALUES ($1, to_timestamp($2 / 1000.0), to_timestamp($3 / 1000.0)) RETURNING id`,
    [size, now, now + cfg.war.hours * 36e5])).rows[0].id;
  const names = [];
  for (let side = 0; side < 2; side++) {
    const cl = (await c.query('SELECT id, name, emoji, color FROM clans WHERE id = $1', [sideClans[side]])).rows[0];
    names.push(cl.name);
    await c.query('INSERT INTO clan_war_sides (war_id, side, clan_id, clan_name, emoji, color) VALUES ($1, $2, $3, $4, $5, $6)', [war, side, cl.id, cl.name, cl.emoji, cl.color]);
    await c.query(
      `INSERT INTO clan_war_players (war_id, side, user_id, display_name)
       SELECT $1, $2, m.user_id, p.display_name FROM clan_members m JOIN profiles p ON p.user_id = m.user_id
        WHERE m.clan_id = $3 ORDER BY (CASE WHEN m.cycle_id = $4 THEN m.cycle_xp ELSE 0 END) DESC, m.joined_at, m.user_id LIMIT $5`, [war, side, cl.id, cycle, size]);
  }
  await c.query('DELETE FROM clan_war_queue WHERE clan_id = ANY($1::uuid[])', [sideClans]);
  for (let side = 0; side < 2; side++) await postSystem(c, sideClans[side], `⚔️ ¡Empezó la guerra contra ${names[1 - side]}! Gana quien termine más lecciones en ${cfg.war.hours} h (${size} contra ${size}).`, now);
  return war;
}

export async function search(db, cfg, userId, size) {
  if (!cfg.war.sizes.includes(size)) throw bad('invalid_size', `El tamaño debe ser uno de: ${cfg.war.sizes.join(', ')}.`);
  try {
    return await db.tx(async c => {
      await lockProfile(c, userId);
      const me = await roleOf(c, userId);
      if (!me) throw forbidden('no_clan', 'Necesitas un clan para buscar guerra.');
      if (me.role === 'member') throw forbidden('not_war_leader', 'Solo el fundador y los colíderes pueden buscar guerra.');
      const cl = (await c.query('SELECT id, member_count FROM clans WHERE id = $1 FOR NO KEY UPDATE', [me.clanId])).rows[0];
      const now = await c.now();
      await settleClanIfDue(c, cfg, cl.id, now);
      if ((await c.query('SELECT 1 FROM clan_war_sides WHERE clan_id = $1 AND active', [cl.id])).rowCount) throw conflict('already_at_war', 'Tu clan ya está en una guerra.');
      if (cl.member_count < size) throw conflict('not_enough_members', `Para una guerra de ${size} contra ${size} tu clan necesita al menos ${size} miembros (tiene ${cl.member_count}).`);
      await c.query('SELECT pg_advisory_xact_lock(727310, $1)', [size]);                // un emparejamiento a la vez por tamaño
      await c.query(`DELETE FROM clan_war_queue WHERE size = $1 AND created_at < to_timestamp($2 / 1000.0)`, [size, now - cfg.war.queueTtlHours * 36e5]);
      if ((await c.query('SELECT 1 FROM clan_war_queue WHERE clan_id = $1', [cl.id])).rowCount) return { state: 'searching', size };
      for (let tries = 0; tries < 5; tries++) {
        const opp = (await c.query(
          `SELECT q.clan_id FROM clan_war_queue q JOIN clans oc ON oc.id = q.clan_id
            WHERE q.size = $1 AND q.clan_id <> $2 AND oc.member_count >= $1
              AND NOT EXISTS (SELECT 1 FROM clan_war_sides s WHERE s.clan_id = q.clan_id AND s.active)
            ORDER BY q.created_at LIMIT 1`, [size, cl.id])).rows[0];
        if (!opp) break;
        await c.query('SELECT id FROM clans WHERE id = $1 FOR NO KEY UPDATE', [opp.clan_id]);
        const still = (await c.query('SELECT member_count FROM clans WHERE id = $1', [opp.clan_id])).rows[0];
        if (!still || still.member_count < size) { await c.query('DELETE FROM clan_war_queue WHERE clan_id = $1', [opp.clan_id]); continue; }
        const war = await createWar(c, cfg, now, size, [opp.clan_id, cl.id]);          // lado 0 = el que esperaba, lado 1 = quien buscó
        return { state: 'active', warId: war };
      }
      await c.query('INSERT INTO clan_war_queue (clan_id, size, queued_by, created_at) VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))', [cl.id, size, userId, now]);
      return { state: 'searching', size };
    });
  } catch (e) {
    if (e.code === '23505' && e.constraint === 'clan_war_sides_one_active') throw conflict('already_at_war', 'Tu clan ya está en una guerra.');
    throw e;
  }
}

export async function cancelSearch(db, cfg, userId) {
  return db.tx(async c => {
    await lockProfile(c, userId);
    const me = await roleOf(c, userId);
    if (!me || me.role === 'member') throw forbidden('not_war_leader', 'Solo el fundador y los colíderes pueden cancelar la búsqueda.');
    await c.query('DELETE FROM clan_war_queue WHERE clan_id = $1', [me.clanId]);
    return { state: 'none' };
  });
}

// La lección terminó en el cliente: suma a la guerra activa de la persona si cumple las reglas. Nunca falla por reglas (devuelve el motivo).
export async function reportLesson(db, cfg, userId, { sessionId, lessonId }) {
  return db.tx(async c => {
    const now = await c.now();
    const p = (await c.query(
      `SELECT p.id, p.war_id, p.side, p.lessons, ${msOf('p.last_lesson_at')} AS last_ms
         FROM clan_war_players p JOIN clan_war_sides s ON s.war_id = p.war_id AND s.side = p.side
        WHERE p.user_id = $1 AND s.active FOR UPDATE OF p`, [userId])).rows[0];
    if (!p) return { counted: false, reason: 'no_war' };
    const w = (await c.query(`SELECT state, ${msOf('ends_at')} AS ends_ms FROM clan_wars WHERE id = $1 FOR SHARE`, [p.war_id])).rows[0];
    if (w.state !== 'active' || now >= w.ends_ms) return { counted: false, reason: 'war_over' };
    if (p.lessons >= cfg.war.maxLessonsPerMember) return { counted: false, reason: 'cap' };
    if (p.last_ms != null && now - p.last_ms < cfg.war.minLessonGapSec * 1000) return { counted: false, reason: 'too_fast' };
    const ins = await c.query(`INSERT INTO clan_war_lessons (war_id, user_id, session_id, lesson_id, counted_at) VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0)) ON CONFLICT DO NOTHING`, [p.war_id, userId, sessionId, lessonId, now]);
    if (!ins.rowCount) return { counted: false, reason: 'duplicate' };
    await c.query('UPDATE clan_war_players SET lessons = lessons + 1, last_lesson_at = to_timestamp($2 / 1000.0) WHERE id = $1', [p.id, now]);
    await c.query('UPDATE clan_war_sides SET lessons = lessons + 1 WHERE war_id = $1 AND side = $2', [p.war_id, p.side]);
    return { counted: true, mine: p.lessons + 1, cap: cfg.war.maxLessonsPerMember };
  });
}

async function warView(q, cfg, warId, mySide, viewerId, now) {
  const w = (await q.query(`SELECT id, size, state, winner_side, ${msOf('starts_at')} AS starts, ${msOf('ends_at')} AS ends FROM clan_wars WHERE id = $1`, [warId])).rows[0];
  const sides = (await q.query('SELECT side, clan_id, clan_name, emoji, color, lessons FROM clan_war_sides WHERE war_id = $1 ORDER BY side', [warId])).rows;
  const players = (await q.query(
    `SELECT p.side, p.user_id, COALESCE(pr.display_name, p.display_name) AS name, p.lessons FROM clan_war_players p LEFT JOIN profiles pr ON pr.user_id = p.user_id
      WHERE p.war_id = $1 ORDER BY p.lessons DESC, p.id`, [warId])).rows;
  const me = players.find(p => p.user_id === viewerId);
  const winner = w.state === 'active' ? null : w.winner_side === null ? 'draw' : w.winner_side === mySide ? 'you' : 'them';
  return {
    id: w.id, size: w.size, state: w.state, startsAt: w.starts, endsAt: w.ends, now, winner,
    you: sides[mySide] && { clanId: sides[mySide].clan_id, name: sides[mySide].clan_name, emoji: sides[mySide].emoji, color: sides[mySide].color, lessons: sides[mySide].lessons },
    them: sides[1 - mySide] && { clanId: sides[1 - mySide].clan_id, name: sides[1 - mySide].clan_name, emoji: sides[1 - mySide].emoji, color: sides[1 - mySide].color, lessons: sides[1 - mySide].lessons },
    players: players.map(p => ({ id: p.user_id, name: p.name, lessons: p.lessons, mine: p.side === mySide, me: p.user_id === viewerId })),
    mine: me ? { lessons: me.lessons, cap: cfg.war.maxLessonsPerMember, onRoster: true } : { lessons: 0, cap: cfg.war.maxLessonsPerMember, onRoster: false },
  };
}

// Estado de guerra de MI clan: búsqueda en curso, guerra activa y última guerra terminada.
export async function current(db, cfg, userId) {
  return db.tx(async c => {
    const me = await roleOf(c, userId);
    if (!me) return { clanId: null };
    const now = await c.now();
    await settleClanIfDue(c, cfg, me.clanId, now);
    const q = (await c.query(`SELECT size, ${msOf('created_at')} AS since FROM clan_war_queue WHERE clan_id = $1`, [me.clanId])).rows[0] || null;
    const act = (await c.query('SELECT war_id, side FROM clan_war_sides WHERE clan_id = $1 AND active', [me.clanId])).rows[0];
    const last = (await c.query(
      `SELECT s.war_id, s.side FROM clan_war_sides s JOIN clan_wars w ON w.id = s.war_id
        WHERE s.clan_id = $1 AND w.state = 'ended' ORDER BY w.ends_at DESC LIMIT 1`, [me.clanId])).rows[0];
    return {
      clanId: me.clanId, role: me.role, canSearch: me.role !== 'member', sizes: cfg.war.sizes, hours: cfg.war.hours, now,
      queue: q && { size: q.size, since: q.since },
      war: act ? await warView(c, cfg, act.war_id, act.side, userId, now) : null,
      last: last ? await warView(c, cfg, last.war_id, last.side, userId, now) : null,
    };
  });
}

// Historial público de un clan: récord y últimas guerras.
export async function history(db, clanId) {
  const rec = (await db.query(
    `SELECT count(*) FILTER (WHERE w.winner_side = s.side)::int AS wins, count(*) FILTER (WHERE w.winner_side IS NOT NULL AND w.winner_side <> s.side)::int AS losses,
            count(*) FILTER (WHERE w.winner_side IS NULL)::int AS draws
       FROM clan_war_sides s JOIN clan_wars w ON w.id = s.war_id WHERE s.clan_id = $1 AND w.state = 'ended'`, [clanId])).rows[0];
  const { rows } = await db.query(
    `SELECT w.id, ${msOf('w.ends_at')} AS ends, w.size, w.winner_side, s.side, s.lessons AS mine, o.lessons AS theirs, o.clan_name AS opponent, o.emoji
       FROM clan_war_sides s JOIN clan_wars w ON w.id = s.war_id JOIN clan_war_sides o ON o.war_id = w.id AND o.side <> s.side
      WHERE s.clan_id = $1 AND w.state = 'ended' ORDER BY w.ends_at DESC LIMIT 10`, [clanId]);
  return { record: rec, wars: rows.map(r => ({ id: r.id, endedAt: r.ends, size: r.size, mine: r.mine, theirs: r.theirs, opponent: r.opponent, emoji: r.emoji, result: r.winner_side === null ? 'draw' : r.winner_side === r.side ? 'win' : 'loss' })) };
}

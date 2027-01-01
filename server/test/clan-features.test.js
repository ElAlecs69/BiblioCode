// Colíderes, chat de clan, guerras de clanes y duelos 1vs1 contra PostgreSQL real (TEST_DATABASE_URL).
// El tiempo se controla reemplazando db.clock: así las guerras de 24 h y las rondas de duelo se prueban sin esperar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, startTestServer, newUser } from './helpers.js';
import { makeDuelProblem as makeProblem } from '../../src/wasm/client-logic.js';

const opts = { skip: !ADMIN && 'define TEST_DATABASE_URL (postgres://usuario:clave@host/postgres) para las pruebas de integración' };
let S, shift = 0;
const advance = ms => { shift += ms; };
test('arranque', opts, async () => {
  S = await startTestServer({ env: { WAR_MIN_GAP_SEC: '0', CHAT_MIN_GAP_MS: '0' } });
  S.db.clock = () => Date.now() + shift;
});
test.after(async () => { if (S) await S.close(); });

const clanOf = async (leader, members, name) => {
  const r = await leader.post('/api/clans', { name, description: '', emoji: '🛡️', color: '#1cb0f6' }); assert.equal(r.status, 200, JSON.stringify(r.body));
  for (const m of members) assert.equal((await m.post(`/api/clans/${r.body.id}/join`)).status, 200);
  return r.body.id;
};

test('colíderes y chat: permisos, moderación, bloqueos y límite de velocidad', opts, async () => {
  const [a, b, c, out] = await Promise.all(['ch_a', 'ch_b', 'ch_c', 'ch_out'].map(n => newUser(S.base, n)));
  const clan = await clanOf(a, [b, c], 'Los Chat');
  assert.equal((await out.get(`/api/clans/${clan}/messages`)).status, 403, 'quien no es miembro no lee');
  assert.equal((await out.post(`/api/clans/${clan}/messages`, { text: 'hola' })).status, 403);
  assert.equal((await b.put(`/api/clans/members/${c.id}/role`, { role: 'coleader' })).status, 403, 'solo el fundador nombra colíderes');
  assert.equal((await a.put(`/api/clans/members/${b.id}/role`, { role: 'coleader' })).status, 200);
  const d = (await a.get(`/api/clans/${clan}`)).body; assert.equal(d.viewerRole, 'leader'); assert.equal(d.members.find(m => m.id === b.id).role, 'coleader');
  S.cfg.clan.coleaders = 1;
  assert.equal((await a.put(`/api/clans/members/${c.id}/role`, { role: 'coleader' })).status, 409, 'tope de colíderes');
  S.cfg.clan.coleaders = 5;

  const m1 = (await c.post(`/api/clans/${clan}/messages`, { text: '  hola   equipo ' })).body.message; assert.equal(m1.body, 'hola equipo'); assert.equal(m1.mine, true);
  assert.equal((await c.post(`/api/clans/${clan}/messages`, { text: 'x'.repeat(501) })).status, 400);
  assert.equal((await c.post(`/api/clans/${clan}/messages`, { text: '   ' })).status, 400);
  await a.post(`/api/clans/${clan}/messages`, { text: 'bienvenidos' });
  const all = (await b.get(`/api/clans/${clan}/messages`)).body.messages; assert.deepEqual(all.map(m => m.body), ['hola equipo', 'bienvenidos']);
  assert.deepEqual((await b.get(`/api/clans/${clan}/messages?after=${all[0].id}`)).body.messages.map(m => m.body), ['bienvenidos'], 'sondeo: solo lo nuevo');
  assert.equal((await a.del(`/api/clans/${clan}/messages/${m1.id}`)).status, 200, 'el fundador modera');
  const m2 = (await c.post(`/api/clans/${clan}/messages`, { text: 'otro' })).body.message;
  assert.equal((await out.del(`/api/clans/${clan}/messages/${m2.id}`)).status, 403);
  assert.equal((await a.put(`/api/clans/members/${b.id}/role`, { role: 'member' })).status, 200);
  assert.equal((await b.del(`/api/clans/${clan}/messages/${m2.id}`)).status, 403, 'un miembro común no borra lo ajeno');
  // bloqueos: no se ven mensajes de quien bloqueaste
  await b.put(`/api/blocks/${c.id}`);
  assert.ok(!(await b.get(`/api/clans/${clan}/messages`)).body.messages.some(m => m.user === c.id));
  await b.del(`/api/blocks/${c.id}`);
  S.cfg.chat.minGapMs = 800; advance(2000);
  assert.equal((await a.post(`/api/clans/${clan}/messages`, { text: 'uno' })).status, 200);
  assert.equal((await a.post(`/api/clans/${clan}/messages`, { text: 'dos' })).status, 429, 'demasiado rápido');
  S.cfg.chat.minGapMs = 0;
  assert.equal((await a.post(`/api/clans/${clan}/messages`, { text: 'uno' })).status, 429, 'mismo texto repetido');
});

test('guerra de clanes: búsqueda, emparejamiento, topes, fin y ganador', opts, async () => {
  const A = await Promise.all(['wa1', 'wa2', 'wa3', 'wa4'].map(n => newUser(S.base, n))), B = await Promise.all(['wb1', 'wb2', 'wb3'].map(n => newUser(S.base, n)));
  const ca = await clanOf(A[0], A.slice(1), 'Guerreros A'), cb = await clanOf(B[0], B.slice(1), 'Guerreros B');
  assert.equal((await A[1].post('/api/clans/war/search', { size: 3 })).status, 403, 'un miembro común no busca guerra');
  assert.equal((await A[0].post('/api/clans/war/search', { size: 7 })).status, 400);
  assert.equal((await A[0].post('/api/clans/war/search', { size: 5 })).status, 409, 'faltan miembros');
  assert.equal((await A[0].post('/api/clans/war/search', { size: 3 })).body.state, 'searching');
  assert.equal((await A[0].get('/api/clans/war')).body.queue.size, 3);
  assert.equal((await A[0].del('/api/clans/war/search')).status, 200);
  assert.equal((await A[0].get('/api/clans/war')).body.queue, null);
  await A[0].put(`/api/clans/members/${A[1].id}/role`, { role: 'coleader' });
  assert.equal((await A[1].post('/api/clans/war/search', { size: 3 })).body.state, 'searching', 'un colíder también busca');
  const m = await B[0].post('/api/clans/war/search', { size: 3 }); assert.equal(m.body.state, 'active');
  assert.equal((await B[0].post('/api/clans/war/search', { size: 3 })).status, 409, 'ya está en guerra');

  const wa = (await A[0].get('/api/clans/war')).body, wb = (await B[0].get('/api/clans/war')).body;
  assert.equal(wa.war.size, 3); assert.equal(wa.war.you.name, 'Guerreros A'); assert.equal(wb.war.you.name, 'Guerreros B'); assert.equal(wa.war.players.length, 6);
  assert.ok((await A[2].get(`/api/clans/${ca}/messages`)).body.messages.some(x => x.kind === 'system' && /Empezó la guerra/.test(x.body)));
  const onRoster = wa.war.players.filter(p => p.mine).map(p => p.id);
  const roster = A.filter(u => onRoster.includes(u.id)), bench = A.find(u => !onRoster.includes(u.id));

  const L = (u, s, l = 'sn1') => u.post('/api/clans/war/lesson', { sessionId: s, lessonId: l });
  assert.equal((await L(roster[0], 'sesion-0001')).body.counted, true);
  assert.equal((await L(roster[0], 'sesion-0001')).body.reason, 'duplicate', 'la misma sesión no suma dos veces');
  assert.equal((await L(bench, 'sesion-bench1')).body.reason, 'no_war', 'fuera de la lista no suma');
  S.cfg.war.minLessonGapSec = 45; assert.equal((await L(roster[0], 'sesion-0002')).body.reason, 'too_fast'); S.cfg.war.minLessonGapSec = 0;
  S.cfg.war.maxLessonsPerMember = 2;
  assert.equal((await L(roster[0], 'sesion-0003')).body.counted, true);
  assert.equal((await L(roster[0], 'sesion-0004')).body.reason, 'cap', 'tope por persona');
  S.cfg.war.maxLessonsPerMember = 12;
  assert.equal((await A[0].get('/api/clans/war')).body.war.you.lessons, 2);
  assert.equal((await B[0].get('/api/clans/war')).body.war.them.lessons, 2);

  advance(25 * 3600e3);                                                         // pasan 25 h: la guerra termina sola
  const end = (await A[0].get('/api/clans/war')).body;
  assert.equal(end.war, null); assert.equal(end.last.winner, 'you'); assert.equal(end.last.you.lessons, 2);
  assert.equal((await B[0].get('/api/clans/war')).body.last.winner, 'them');
  assert.equal((await L(roster[1], 'sesion-late01')).body.reason, 'no_war');
  const h = (await A[0].get(`/api/clans/${ca}/wars`)).body; assert.equal(h.record.wins, 1); assert.equal(h.wars[0].opponent, 'Guerreros B');
  assert.ok((await B[2].get(`/api/clans/${cb}/messages`)).body.messages.some(x => /Perdimos la guerra/.test(x.body)));
  assert.equal((await A[0].post('/api/clans/war/search', { size: 3 })).body.state, 'searching', 'tras terminar se puede buscar otra');
});

test('duelo: reto, cuenta regresiva, solución secreta, castigo por fallar y victoria anticipada', opts, async () => {
  const [u1, u2, u3] = await Promise.all(['du1', 'du2', 'du3'].map(n => newUser(S.base, n)));
  const cat = (await u1.get('/api/duels/catalog')).body.programs; assert.ok(cat.some(p => p.id === 'ingenieria-computacion'));
  assert.equal((await u1.post('/api/duels', { opponentId: u2.id, courseId: 'derecho', tier: 1 })).status, 400, 'programa sin duelos');
  assert.equal((await u1.post('/api/duels', { opponentId: u1.id, courseId: 'ingenieria-computacion', tier: 1 })).status, 409);
  const ch = await u1.post('/api/duels', { opponentId: u2.id, courseId: 'ingenieria-computacion', tier: 1 }); assert.equal(ch.status, 200); assert.equal(ch.body.phase, 'pending');
  assert.equal((await u3.get(`/api/duels/${ch.body.id}`)).status, 404, 'solo los dos jugadores lo ven');
  assert.equal((await u1.post('/api/duels', { opponentId: u3.id, courseId: 'preescolar', tier: 1 })).status, 409, 'un solo duelo a la vez');
  const cur = (await u2.get('/api/duels/current')).body; assert.equal(cur.incoming.length, 1); assert.equal(cur.incoming[0].from, 'du1');
  assert.equal((await u1.post(`/api/duels/${ch.body.id}/accept`)).status, 409, 'quien retó no acepta su propio reto');
  const id = ch.body.id, acc = await u2.post(`/api/duels/${id}/accept`); assert.equal(acc.body.phase, 'countdown'); assert.equal(acc.body.problem, undefined, 'sin problema antes de empezar');
  const seed = (await S.db.query('SELECT seed FROM duels WHERE id = $1', [id])).rows[0].seed;
  const sol = n => makeProblem('ingenieria-computacion', 1, seed, n).solution;

  assert.equal((await u1.post(`/api/duels/${id}/answer`, { round: 1, answer: sol(0) })).body.outcome, 'early', 'no se puede adelantar a la cuenta regresiva');
  advance(6000);
  const play = (await u1.get(`/api/duels/${id}`)).body; assert.equal(play.phase, 'play'); assert.ok(play.problem.prompt);
  assert.deepEqual(Object.keys(play.problem).sort(), ['hint', 'id', 'index', 'kind', 'prompt', 'timeLimitSec']);
  assert.equal((await u2.post(`/api/duels/${id}/answer`, { round: 1, answer: '((' })).body.outcome, 'invalid');
  assert.equal((await u2.post(`/api/duels/${id}/answer`, { round: 1, answer: 'x' })).body.outcome, 'wrong');
  assert.equal((await u2.post(`/api/duels/${id}/answer`, { round: 1, answer: sol(0) })).body.outcome, 'locked', 'fallar bloquea unos segundos');
  advance(1500);
  const win = (await u1.post(`/api/duels/${id}/answer`, { round: 1, answer: sol(0) })).body; assert.equal(win.outcome, 'correct'); assert.equal(win.duel.you.score, 1);
  assert.equal((await u2.post(`/api/duels/${id}/answer`, { round: 1, answer: sol(0) })).body.outcome, 'late', 'ya lo resolvió el rival');
  assert.equal((await u2.get(`/api/duels/${id}`)).body.phase, 'between');
  advance(5000);
  const r2 = (await u2.get(`/api/duels/${id}`)).body; assert.equal(r2.round, 2); assert.equal(r2.phase, 'play');
  const fin = (await u1.post(`/api/duels/${id}/answer`, { round: 2, answer: sol(1) })).body.duel;
  assert.equal(fin.state, 'finished', '2-0: nadie lo alcanza, se corta antes'); assert.equal(fin.result, 'win');
  assert.equal((await u2.get(`/api/duels/${id}`)).body.result, 'lose');
  assert.equal((await u1.get('/api/duels/history')).body.wins, 1);
});

test('duelo: tiempo agotado, empate, desempate, abandono y cola de rivales', opts, async () => {
  const [p, q, r, s] = await Promise.all(['dq1', 'dq2', 'dq3', 'dq4'].map(n => newUser(S.base, n)));
  // cola: el segundo en llegar se empareja con el primero
  assert.equal((await p.post('/api/duels/queue', { courseId: 'preescolar', tier: 1 })).body.matched, false);
  assert.equal((await p.get('/api/duels/current')).body.queue.courseId, 'preescolar');
  assert.equal((await r.post('/api/duels/queue', { courseId: 'preescolar', tier: 2 })).body.matched, false, 'otro nivel no empareja');
  await r.del('/api/duels/queue');
  const m = await q.post('/api/duels/queue', { courseId: 'preescolar', tier: 1 }); assert.equal(m.body.matched, true);
  const id = m.body.duel.id; assert.equal((await p.get('/api/duels/current')).body.duel.id, id); assert.equal((await p.get('/api/duels/current')).body.queue, null);
  assert.equal((await p.post('/api/duels/queue', { courseId: 'preescolar', tier: 1 })).status, 409, 'ya está en un duelo');
  // nadie responde: cada ronda se cierra por tiempo, 3 rondas empatadas + 2 de desempate → empate
  advance(6000); await p.get(`/api/duels/${id}`);
  for (let i = 0; i < 6; i++) { advance(60000); }
  const d = (await q.get(`/api/duels/${id}`)).body;
  assert.equal(d.state, 'finished'); assert.equal(d.result, 'draw'); assert.equal(d.rounds.history.length, 5);
  // desempate: 1-1 tras 2 rondas, 3.ª sin respuesta → 4.ª decide
  const m2 = await r.post('/api/duels/queue', { courseId: 'preescolar', tier: 1 }); assert.equal(m2.body.matched, false);
  const m3 = await s.post('/api/duels/queue', { courseId: 'preescolar', tier: 1 }); const id2 = m3.body.duel.id;
  const seed = (await S.db.query('SELECT seed FROM duels WHERE id = $1', [id2])).rows[0].seed, sol = n => makeProblem('preescolar', 1, seed, n).solution;
  advance(6000); assert.equal((await r.post(`/api/duels/${id2}/answer`, { round: 1, answer: sol(0) })).body.outcome, 'correct');
  advance(5000); assert.equal((await s.post(`/api/duels/${id2}/answer`, { round: 2, answer: sol(1) })).body.outcome, 'correct');
  advance(5000 + 30000); await r.get(`/api/duels/${id2}`);                   // ronda 3 sin respuesta
  advance(5000); const t = (await r.get(`/api/duels/${id2}`)).body; assert.equal(t.round, 4); assert.equal(t.state, 'active');
  assert.equal((await s.post(`/api/duels/${id2}/forfeit`)).body.result, 'lose', 'abandonar = perder');
  assert.equal((await r.get(`/api/duels/${id2}`)).body.result, 'win');
  // retos que caducan y se declinan
  const c1 = (await p.post('/api/duels', { opponentId: q.id, courseId: 'preescolar', tier: 1 })).body.id;
  assert.equal((await q.post(`/api/duels/${c1}/decline`)).status, 200);
  const c2 = (await p.post('/api/duels', { opponentId: q.id, courseId: 'preescolar', tier: 1 })).body.id;
  advance(11 * 60000); assert.equal((await q.post(`/api/duels/${c2}/accept`)).status, 409, 'el reto caducó');
});

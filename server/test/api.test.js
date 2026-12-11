import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, startTestServer, client, newUser, AV } from './helpers.js';

const opts = { skip: !ADMIN && 'define TEST_DATABASE_URL (postgres://usuario:clave@host/postgres) para las pruebas de integración' };
let S;
test('arranque', opts, async () => { S = await startTestServer(); });
test.after(async () => { if (S) await S.close(); });

test('sin sesión: 401, y los POST de otro origen se rechazan', opts, async () => {
  const c = client(S.base);
  assert.equal((await c.get('/api/me')).status, 401);
  const r = await c.raw('POST', '/api/auth/nonce', {}, { Origin: 'https://malo.example' });
  assert.equal(r.status, 403);
  assert.equal((await c.get('/healthz')).status, 200);
  assert.equal((await c.get('/readyz')).status, 200);
});

test('ingreso con nonce de un solo uso, perfil y liga', opts, async () => {
  const c = client(S.base);
  const n = (await c.post('/api/auth/nonce')).body.nonce;
  const ok = await c.post('/api/auth/google', { credential: `u1|${n}|u1@x.com|Ana` });
  assert.equal(ok.status, 200); assert.equal(ok.body.profile, null);
  const again = await client(S.base).post('/api/auth/google', { credential: `u1|${n}|u1@x.com|Ana` });
  assert.equal(again.status, 401, 'el nonce no se puede reutilizar');
  assert.equal((await client(S.base).post('/api/auth/google', { credential: 'bad|xxxxxxxxxxxxxxxxxxxxxxxx' })).status, 401);
  assert.equal((await c.get('/api/me')).body.user.email, 'u1@x.com');
  // sin perfil no hay vida social
  assert.equal((await c.get('/api/league')).status, 403);
  assert.equal((await c.put('/api/friends/' + '0'.repeat(8) + '-0000-4000-8000-' + '0'.repeat(12))).status, 403);
  const bad = await c.post('/api/profile', { username: 'AB', displayName: 'Ana', country: 'MX', avatar: AV });
  assert.equal(bad.status, 400);
  const p = await c.post('/api/profile', { username: 'ana_1', displayName: 'Ana', country: 'MX', tz: 'America/Mexico_City', avatar: AV });
  assert.equal(p.status, 200); assert.equal(p.body.profile.username, 'ana_1'); assert.equal(p.body.league.group.size, 1);
  assert.equal((await c.post('/api/profile', { username: 'otro', displayName: 'Ana', country: 'MX', avatar: AV })).status, 409);
  const d = await newUser(S.base, 'u2', { username: 'dup' });
  const dup = await d.patch('/api/profile', { username: 'ana_1' }); assert.equal(dup.status, 409); assert.equal(dup.body.error.code, 'username_taken');
  assert.equal((await d.get('/api/username-available?u=libre_1')).body.available, true);
  // la misma cuenta de Google entra a la MISMA cuenta
  const c2 = client(S.base); const n2 = (await c2.post('/api/auth/nonce')).body.nonce;
  assert.equal((await c2.post('/api/auth/google', { credential: `u1|${n2}|u1@x.com|Ana` })).body.profile.username, 'ana_1');
  await c.post('/api/auth/logout'); assert.equal((await c.get('/api/me')).status, 401);
});

test('EXP: idempotente, con tope diario y reflejado en liga, ranking y perfil', opts, async () => {
  const a = await newUser(S.base, 'xp_a'), b = await newUser(S.base, 'xp_b');
  const dev = 'device-aaaaaaaa';
  const r1 = await a.post('/api/xp', { device: dev, seq: 1, xp: 50 }); assert.equal(r1.body.credited, 50);
  const dupe = await a.post('/api/xp', { device: dev, seq: 1, xp: 50 }); assert.equal(dupe.body.duplicate, true); assert.equal(dupe.body.xpTotal, 50);
  assert.equal((await a.post('/api/xp', { device: dev, seq: 2, xp: 601 })).status, 400, 'tope por lote');
  for (let i = 2; i < 10; i++) await a.post('/api/xp', { device: dev, seq: i, xp: 600 });
  const capped = await a.post('/api/xp', { device: dev, seq: 99, xp: 600 });
  assert.ok(capped.body.capped); assert.equal(capped.body.todayXp, S.cfg.xp.maxPerDay);
  await b.post('/api/xp', { device: 'device-bbbbbbbb', seq: 1, xp: 10 });
  const board = await a.get('/api/boards?scope=world&li=0&metric=total');
  assert.equal(board.status, 200); assert.equal(board.body.rows[0].id, a.id); assert.equal(board.body.rows[0].rank, 1);
  assert.equal(board.body.me.rank, 1);
  const bb = await b.get('/api/boards?scope=country&country=MX&li=0&metric=cycle'); assert.equal(bb.body.me.rank, 2);
  const pv = await b.get('/api/players/' + a.id); assert.equal(pv.body.xpTotal, S.cfg.xp.maxPerDay); assert.equal(pv.body.ranks.world, 1);
  const series = await a.get('/api/xp/series'); assert.equal(series.body.periods.day, S.cfg.xp.maxPerDay);
  const imp = await a.post('/api/xp/import', { history: { '2020-01-01': 5 } }); assert.equal(imp.status, 400, 'fechas fuera de rango');
  const today = series.body.today;
  assert.equal((await b.post('/api/xp/import', { history: { [today]: 10 } })).status, 200);
  assert.equal((await b.post('/api/xp/import', { history: { [today]: 10 } })).status, 409, 'solo una vez');
});

test('amigos, bloqueos, búsqueda, reportes', opts, async () => {
  const a = await newUser(S.base, 'soc_a', { username: 'maria_a', name: 'María Pérez' }), b = await newUser(S.base, 'soc_b', { username: 'mario_b', name: 'Mario' });
  assert.equal((await a.put('/api/friends/' + b.id)).body.added, true);
  assert.equal((await a.get('/api/friends')).body.friends[0].id, b.id);
  assert.equal((await a.get('/api/search?q=mar')).body.people.length >= 1, true);
  assert.ok((await b.get('/api/search?q=maria')).body.people.some(p => p.id === a.id), 'por usuario y por nombre');
  assert.ok((await b.get('/api/search?q=mar%C3%ADa')).body.people.some(p => p.id === a.id), 'búsqueda sin acentos');
  assert.equal((await a.post('/api/reports', { targetId: b.id, reason: 'spam', note: 'x' })).status, 200);
  assert.equal((await a.post('/api/reports', { targetId: b.id, reason: 'nope' })).status, 400);
  assert.equal((await a.put('/api/blocks/' + b.id)).status, 200);
  assert.equal((await a.get('/api/friends')).body.friends.length, 0, 'bloquear quita de amigos');
  assert.equal((await a.get('/api/players/' + b.id)).status, 404); assert.equal((await b.get('/api/players/' + a.id)).status, 404);
  assert.equal((await b.put('/api/friends/' + a.id)).status, 404, 'no se revela quién bloqueó');
  assert.equal((await a.get('/api/search?q=mario')).body.people.length, 0);
  assert.equal((await a.del('/api/blocks/' + b.id)).status, 200);
  assert.equal((await a.get('/api/players/' + b.id)).status, 200);
});

test('clanes: máximo 50, un clan por persona, fundador disuelve', opts, async () => {
  const lead = await newUser(S.base, 'cl_lead');
  const mk = await lead.post('/api/clans', { name: 'Los Toros', description: 'hola', emoji: '🐂', color: '#58cc02' });
  assert.equal(mk.status, 200); const id = mk.body.id;
  assert.equal((await lead.post('/api/clans', { name: 'Otro clan', emoji: '🐂', color: '#58cc02' })).status, 409);
  assert.equal((await lead.get('/api/clans/mine')).body.id, id);
  const members = [];
  for (let i = 0; i < 49; i++) { const m = await newUser(S.base, 'cl_m' + i); members.push(m); }
  await Promise.all(members.map(async m => assert.equal((await m.post(`/api/clans/${id}/join`)).status, 200)));
  const extra = await newUser(S.base, 'cl_extra');
  const full = await extra.post(`/api/clans/${id}/join`); assert.equal(full.status, 409); assert.equal(full.body.error.code, 'clan_full');
  const d = await extra.get('/api/clans/' + id); assert.equal(d.body.n, 50); assert.equal(d.body.members.length, 50);
  await members[0].post('/api/clans/leave'); assert.equal((await extra.post(`/api/clans/${id}/join`)).status, 200);
  await members[1].post('/api/xp', { device: 'device-11111111', seq: 1, xp: 40 });
  assert.equal((await extra.get('/api/clans/' + id)).body.xp, 40);
  // invitación: la persona decide
  const guest = await newUser(S.base, 'cl_guest'); await lead.put('/api/friends/' + guest.id);
  assert.equal((await lead.get('/api/clans/candidates')).body.people.some(p => p.id === guest.id), true);
  assert.equal((await lead.post('/api/clans/invites', { userId: guest.id })).status, 409 /* clan lleno otra vez (50/50) */);
  await lead.del('/api/clans/members/' + members[2].id);
  assert.equal((await lead.post('/api/clans/invites', { userId: guest.id })).status, 200);
  const inv = (await guest.get('/api/clans/invites')).body.invites[0];
  assert.equal((await guest.post(`/api/clans/invites/${inv.id}/accept`)).status, 200);
  await lead.post('/api/clans/leave');
  assert.equal((await extra.get('/api/clans/' + id)).status, 404, 'el clan se disolvió');
  assert.equal((await extra.get('/api/clans/mine')).body.id, null);
  assert.equal((await extra.get('/api/clans?q=toros')).body.clans.length, 0);
});

test('ligas por ciclos: se liquidan una vez, ascienden/descienden y el worker es idempotente', opts, async () => {
  const { settleDue } = await import('../src/services/league.js');
  const users = []; for (let i = 0; i < 8; i++) users.push(await newUser(S.base, 'lg' + i));
  for (let i = 0; i < 8; i++) if (i < 6) await users[i].post('/api/xp', { device: 'device-lg' + i + '00000', seq: 1, xp: 10 * (i + 1) });
  const before = (await users[0].get('/api/league')).body;
  const grp = (await users[7].get('/api/league')).body.group;
  const realClock = S.db.clock, cyc = S.cfg.league.cycleDays * 864e5;
  S.db.clock = () => (Math.floor(realClock() / cyc) + 1) * cyc + 36e5;      // una hora después del inicio del ciclo siguiente (siempre +1 ciclo, sin depender de la hora real)
  try {
    const n1 = await settleDue(S.db, S.cfg), n2 = await settleDue(S.db, S.cfg);
    assert.ok(n1 >= 1); assert.equal(n2, 0, 'segunda pasada no liquida nada');
    const me = (await users[5].get('/api/me')).body;                         // 60 XP: primero de su grupo → asciende
    assert.equal(me.league.result.kind, 'up'); assert.equal(me.league.result.rank >= 1, true); assert.equal(me.league.level, 1);
    const zero = (await users[7].get('/api/me')).body;                       // sin XP → desciende (ya está en el piso: se queda)
    assert.equal(zero.league.level, 0); assert.equal(zero.league.cycleXp, 0);
    assert.equal((await users[5].post('/api/league/ack', { cycle: me.league.result.cycle })).body.cleared, 1);
    assert.equal((await users[5].get('/api/league')).body.result, null);
  } finally { S.db.clock = realClock; }
  assert.ok(before.group.size >= 1 && grp.size >= 1);
});

test('progreso sincronizado con control de versión', opts, async () => {
  const a = await newUser(S.base, 'sync_a'), a2 = client(S.base); const n = (await a2.post('/api/auth/nonce')).body.nonce;
  await a2.post('/api/auth/google', { credential: `sync_a|${n}|sync_a@x.com|x` });
  assert.deepEqual((await a.get('/api/state')).body, { version: 0, data: null, updatedAt: null });
  assert.equal((await a.put('/api/state', { baseVersion: 0, data: { xp: 5 } })).body.version, 1);
  const stale = await a2.put('/api/state', { baseVersion: 0, data: { xp: 1 } });
  assert.equal(stale.status, 409); assert.equal(stale.body.error.current.data.xp, 5);
  assert.equal((await a2.put('/api/state', { baseVersion: 1, data: { xp: 9 } })).body.version, 2);
  assert.equal((await a.put('/api/state', { baseVersion: 1, data: { xp: 7 } })).status, 409);
});

test('borrar cuenta elimina todo y libera el usuario', opts, async () => {
  const a = await newUser(S.base, 'del_a', { username: 'borrame' }), b = await newUser(S.base, 'del_b');
  await a.put('/api/friends/' + b.id); await a.post('/api/clans', { name: 'Efimero', emoji: '🔥', color: '#ff4b4b' });
  assert.equal((await a.del('/api/me', {})).status, 400);
  assert.equal((await a.del('/api/me', { confirm: 'DELETE' })).status, 200);
  assert.equal((await a.get('/api/me')).status, 401);
  assert.equal((await b.get('/api/username-available?u=borrame')).body.available, true);
  assert.equal((await b.get('/api/clans?q=efimero')).body.clans.length, 0);
});

test('límite de tasa por ruta', opts, async () => {
  const a = await newUser(S.base, 'rate_a'); S.cfg.rate.routeScale = 1; let last;
  for (let i = 0; i < 45; i++) last = await a.get('/api/username-available?u=abc_def');
  assert.equal(last.status, 429); assert.ok(last.headers.get('retry-after')); S.cfg.rate.routeScale = 1000;
});

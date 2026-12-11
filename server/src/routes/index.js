// Todas las rutas de la API. Cada ruta declara: auth (por defecto sí), límite propio y tamaño máximo del cuerpo.
// La identidad SIEMPRE sale de la sesión (ctx.user.id): nunca se confía en un user_id enviado por el navegador.
import { bad, forbidden, notFound, unauthorized } from '../lib/errors.js';
import * as V from '../http/validate.js';
import { consumeNonce, issueNonce, loginWithGoogle } from '../auth/sessions.js';
import * as profile from '../services/profile.js';
import * as xp from '../services/xp.js';
import * as league from '../services/league.js';
import * as clans from '../services/clans.js';
import * as social from '../services/social.js';
import * as state from '../services/state.js';
import * as chat from '../services/clan-chat.js';
import * as war from '../services/clan-war.js';
import * as duels from '../services/duels.js';

const REASONS = ['name', 'avatar', 'harass', 'cheat', 'spam', 'other'];
const EMOJI = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u{1F1E6}-\u{1F1FF}]{1,8}$/u;
const lim = (name, max, by = 'user', windowMs = 60000) => ({ name, max, by, windowMs });
const A = { auth: true };

export function registerRoutes(r, { cfg, db, sessions, google, translator }) {
  const get = (p, o, f) => r.add('GET', p, o, f), post = (p, o, f) => r.add('POST', p, o, f);
  const put = (p, o, f) => r.add('PUT', p, o, f), patch = (p, o, f) => r.add('PATCH', p, o, f), del = (p, o, f) => r.add('DELETE', p, o, f);

  // ───────────── salud ─────────────
  get('/healthz', { auth: false, noLimit: true }, () => ({ ok: true }));
  get('/readyz', { auth: false, noLimit: true }, async () => { await db.query('SELECT 1'); return { ok: true }; });

  // ───────────── ingreso ─────────────
  get('/api/auth/config', { auth: false }, () => ({ googleClientId: cfg.google.clientId || null, enabled: google.configured }));
  post('/api/auth/nonce', { auth: false, limit: lim('nonce', 30, 'ip') }, async () => ({ nonce: await issueNonce(db) }));
  post('/api/auth/google', { auth: false, limit: lim('login', 20, 'ip'), maxBytes: 8192 }, async ctx => {
    const claims = await google.verify(V.str(ctx.body.credential, 'credential', { min: 20, max: 4096, trim: false }));
    // El nonce amarra el token a ESTE intento de ingreso y solo vale una vez: un token robado o repetido no sirve.
    if (!(await consumeNonce(db, claims.nonce))) throw unauthorized('La verificación venció. Vuelve a intentarlo.');
    const out = await loginWithGoogle(db, claims);
    if (out.suspended) throw forbidden('account_disabled', 'Esta cuenta no está disponible.');
    const token = await sessions.create(out.userId, ctx.req.headers['user-agent']);
    ctx.setSession(token);
    return profile.meView(db, cfg, out.userId);
  });
  post('/api/auth/logout', A, async ctx => { await sessions.revoke(ctx.token); ctx.clearSession(); return { ok: true }; });
  post('/api/auth/logout-all', A, async ctx => { await sessions.revokeAll(ctx.user.id); ctx.clearSession(); return { ok: true }; });

  // ───────────── yo y mi perfil ─────────────
  get('/api/me', A, async ctx => (await profile.meView(db, cfg, ctx.user.id)) ?? (() => { throw unauthorized(); })());
  del('/api/me', { ...A, limit: lim('delete', 3, 'user', 3600e3) }, async ctx => {
    if (ctx.body.confirm !== 'DELETE') throw bad('confirm_required', 'Confirma el borrado enviando confirm: "DELETE".');
    await profile.deleteAccount(db, cfg, ctx.user.id); sessions.forget(ctx.user.id); ctx.clearSession(); return { ok: true };
  });
  get('/api/username-available', { ...A, limit: lim('uname', 40) }, async ctx => {
    const u = V.username(ctx.query.get('u'), 'u');
    return { available: await profile.usernameAvailable(db, u) };
  });
  post('/api/profile', { ...A, limit: lim('profile-create', 10) }, async ctx => {
    const b = ctx.body;
    await profile.createProfile(db, cfg, ctx.user.id, { username: V.username(b.username), displayName: V.displayName(b.displayName), country: V.country(b.country),
      tz: b.tz === undefined ? undefined : V.tz(b.tz), avatar: V.avatar(b.avatar) });
    return profile.meView(db, cfg, ctx.user.id);
  });
  patch('/api/profile', { ...A, limit: lim('profile-edit', 20) }, async ctx => {
    const b = ctx.body, p = {};
    if (b.username !== undefined) p.username = V.username(b.username);
    if (b.displayName !== undefined) p.displayName = V.displayName(b.displayName);
    if (b.country !== undefined) p.country = V.country(b.country);
    if (b.tz !== undefined) p.tz = V.tz(b.tz);
    if (b.avatar !== undefined) p.avatar = V.avatar(b.avatar);
    await profile.patchProfile(db, cfg, ctx.user.id, p);
    return profile.meView(db, cfg, ctx.user.id);
  });
  put('/api/profile/stats', { ...A, limit: lim('stats', 30), maxBytes: 4096 }, async ctx => {
    const b = ctx.body, courses = {};
    if (b.courses !== undefined && !V.isObj(b.courses)) throw bad('invalid_courses', '«courses» debe ser un objeto.');
    for (const [k, v] of Object.entries(b.courses || {}).slice(0, 20)) courses[String(k).slice(0, 40)] = V.int(v, 'courses', { min: 0, max: 10 ** 7 });
    await profile.putStats(db, cfg, ctx.user.id, { streak: V.int(b.streak, 'streak', { max: 20000 }), best: V.int(b.best ?? b.streak, 'best', { max: 20000 }),
      top3: V.int(b.top3 ?? 0, 'top3', { max: 10 ** 6 }), lessons: V.int(b.lessons ?? 0, 'lessons', { max: 10 ** 6 }), courses });
    return { ok: true };
  });

  // ───────────── progreso sincronizado ─────────────
  get('/api/state', { ...A, limit: lim('state-get', 30) }, ctx => state.getState(db, ctx.user.id));
  put('/api/state', { ...A, limit: lim('state-put', 30), maxBytes: cfg.state.maxBytes + 1024 }, async ctx => {
    if (!V.isObj(ctx.body.data)) throw bad('invalid_data', 'Falta «data».');
    return state.putState(db, cfg, ctx.user.id, V.int(ctx.body.baseVersion, 'baseVersion', { max: 2 ** 52 }), ctx.body.data);
  });

  // ───────────── EXP ─────────────
  post('/api/xp', { ...A, limit: lim('xp', 60), maxBytes: 1024 }, ctx => xp.creditXp(db, cfg, ctx.user.id, {
    device: V.str(ctx.body.device, 'device', { min: 8, max: 64, re: /^[A-Za-z0-9_-]+$/ }), seq: V.int(ctx.body.seq, 'seq', { min: 1, max: 2 ** 52 }), xp: V.int(ctx.body.xp, 'xp', { min: 1, max: cfg.xp.maxPerBatch }) }));
  post('/api/xp/import', { ...A, limit: lim('xp-import', 5, 'user', 3600e3), maxBytes: 128 * 1024 }, async ctx => {
    if (!V.isObj(ctx.body.history)) throw bad('invalid_history', 'Falta «history».');
    const entries = Object.entries(ctx.body.history);
    if (entries.length > cfg.xp.historyDays + 5) throw bad('invalid_history', 'El historial es demasiado largo.');
    const history = {};
    for (const [d, n] of entries) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw bad('invalid_history', 'Fecha no válida en el historial.'); history[d] = V.int(n, 'history', { min: 0, max: cfg.xp.maxPerDay }); }
    return xp.importHistory(db, cfg, ctx.user.id, { history });
  });
  get('/api/xp/series', { ...A, limit: lim('xp-series', 60) }, async ctx => (await xp.xpSeries(db, ctx.user.id)) ?? (() => { throw forbidden('profile_required', 'Primero crea tu perfil.'); })());

  // ───────────── ligas y rankings ─────────────
  get('/api/league', { ...A, limit: lim('league', 60) }, async ctx => (await league.myLeague(db, cfg, ctx.user.id)) ?? (() => { throw forbidden('profile_required', 'Primero crea tu perfil.'); })());
  post('/api/league/ack', { ...A, limit: lim('league-ack', 30), maxBytes: 512 }, async ctx => ({ cleared: await league.ackResult(db, ctx.user.id, V.int(ctx.body.cycle, 'cycle', { max: 10 ** 7 })) }));
  get('/api/boards', { ...A, limit: lim('boards', 60) }, async ctx => {
    const q = ctx.query, scope = q.get('scope') || 'world', metric = q.get('metric') || 'total';
    if (!['world', 'country'].includes(scope)) throw bad('invalid_scope', '«scope» debe ser world o country.');
    if (!['total', 'cycle'].includes(metric)) throw bad('invalid_metric', '«metric» debe ser total o cycle.');
    const li = Number(q.get('li')); if (!Number.isInteger(li) || li < 0 || li >= cfg.league.leagues) throw bad('invalid_li', 'Liga no válida.');
    return social.board(db, cfg, ctx.user.id, { scope, metric, li, country: scope === 'country' ? V.country(q.get('country'), 'country') : undefined, ...V.page(q, { max: 100, def: 50 }) });
  });

  // ───────────── personas, amigos, bloqueos, reportes ─────────────
  get('/api/players/:id', { ...A, limit: lim('player', 120) }, async ctx => (await social.playerView(db, cfg, ctx.user.id, V.uuid(ctx.params.id))) ?? (() => { throw notFound('Esa persona no existe.'); })());
  get('/api/players/:id/xp', { ...A, limit: lim('player-xp', 120) }, async ctx => (await social.playerXp(db, ctx.user.id, V.uuid(ctx.params.id))) ?? (() => { throw notFound('Esa persona no existe.'); })());
  get('/api/friends', { ...A, limit: lim('friends', 60) }, async ctx => ({ friends: await social.friends(db, cfg, ctx.user.id, V.page(ctx.query, { max: 100, def: 100 })) }));
  put('/api/friends/:id', { ...A, limit: lim('follow', 60) }, ctx => social.follow(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  del('/api/friends/:id', { ...A, limit: lim('follow', 60) }, async ctx => { await social.unfollow(db, ctx.user.id, V.uuid(ctx.params.id)); return { ok: true }; });
  get('/api/blocks', { ...A, limit: lim('blocks', 60) }, async ctx => ({ blocked: await social.blocked(db, cfg, ctx.user.id) }));
  put('/api/blocks/:id', { ...A, limit: lim('block', 30) }, async ctx => { await social.block(db, ctx.user.id, V.uuid(ctx.params.id)); return { ok: true }; });
  del('/api/blocks/:id', { ...A, limit: lim('block', 30) }, async ctx => { await social.unblock(db, ctx.user.id, V.uuid(ctx.params.id)); return { ok: true }; });
  post('/api/reports', { ...A, limit: lim('report', 10), maxBytes: 2048 }, async ctx => {
    const reason = V.str(ctx.body.reason, 'reason'); if (!REASONS.includes(reason)) throw bad('invalid_reason', 'Motivo no válido.');
    await social.report(db, cfg, ctx.user.id, V.uuid(ctx.body.targetId, 'targetId'), reason, V.str(ctx.body.note ?? '', 'note', { max: 300 }));
    return { ok: true };
  });
  get('/api/search', { ...A, limit: lim('search', 40) }, async ctx => ({ people: await social.search(db, ctx.user.id, V.str(ctx.query.get('q') ?? '', 'q', { max: 40 })) }));
  get('/api/suggestions', { ...A, limit: lim('suggest', 30) }, async ctx => ({ people: await social.suggestions(db, cfg, ctx.user.id, V.int(Number(ctx.query.get('n') ?? 4), 'n', { min: 1, max: 12 })) }));

  // ───────────── clanes (rutas fijas ANTES que /:id) ─────────────
  get('/api/clans/mine', { ...A, limit: lim('clans', 60) }, async ctx => ({ id: await clans.mineId(db, ctx.user.id) }));
  get('/api/clans/invites', { ...A, limit: lim('clans', 60) }, async ctx => ({ invites: await clans.myInvites(db, ctx.user.id) }));
  get('/api/clans/candidates', { ...A, limit: lim('clan-cand', 40) }, async ctx => ({ people: await clans.inviteCandidates(db, cfg, ctx.user.id, V.str(ctx.query.get('q') ?? '', 'q', { max: 40 })) }));
  post('/api/clans/invites', { ...A, limit: lim('clan-invite', 30), maxBytes: 512 }, async ctx => { await clans.invite(db, cfg, ctx.user.id, V.uuid(ctx.body.userId, 'userId')); return { ok: true }; });
  post('/api/clans/invites/:id/accept', { ...A, limit: lim('clans', 60) }, ctx => clans.acceptInvite(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  del('/api/clans/invites/:id', { ...A, limit: lim('clans', 60) }, async ctx => { await clans.declineInvite(db, ctx.user.id, V.uuid(ctx.params.id)); return { ok: true }; });
  post('/api/clans/leave', { ...A, limit: lim('clans', 60) }, ctx => clans.leave(db, ctx.user.id));
  del('/api/clans/members/:id', { ...A, limit: lim('clans', 60) }, async ctx => { await clans.kick(db, cfg, ctx.user.id, V.uuid(ctx.params.id)); return { ok: true }; });
  get('/api/clans', { ...A, limit: lim('clans', 90) }, async ctx => clans.list(db, cfg, ctx.user.id, { q: V.str(ctx.query.get('q') ?? '', 'q', { max: 40 }), open: ctx.query.get('open') === '1', ...V.page(ctx.query, { max: 60, def: 30 }) }));
  post('/api/clans', { ...A, limit: lim('clan-create', 5, 'user', 3600e3), maxBytes: 2048 }, async ctx => {
    const b = ctx.body, name = V.clanName(b.name);
    const emoji = V.str(b.emoji, 'emoji', { min: 1, max: 16 }); if (!EMOJI.test(emoji)) throw bad('invalid_emoji', 'Elige un emoji.');
    const color = V.str(b.color, 'color', { re: /^#[0-9a-fA-F]{6}$/ });
    return clans.create(db, cfg, ctx.user.id, { name, description: V.str(b.description ?? '', 'description', { max: 120 }), emoji, color });
  });
  // Guerra de clanes (rutas fijas antes que /:id)
  get('/api/clans/war', { ...A, limit: lim('war-get', 120) }, ctx => war.current(db, cfg, ctx.user.id));
  post('/api/clans/war/search', { ...A, limit: lim('war-search', 20), maxBytes: 512 }, ctx => war.search(db, cfg, ctx.user.id, V.int(ctx.body.size, 'size', { min: 1, max: 1000 })));
  del('/api/clans/war/search', { ...A, limit: lim('war-search', 20) }, ctx => war.cancelSearch(db, cfg, ctx.user.id));
  post('/api/clans/war/lesson', { ...A, limit: lim('war-lesson', 40), maxBytes: 1024 }, ctx => war.reportLesson(db, cfg, ctx.user.id, {
    sessionId: V.str(ctx.body.sessionId, 'sessionId', { min: 8, max: 80, re: /^[A-Za-z0-9_.:-]+$/ }), lessonId: V.str(ctx.body.lessonId, 'lessonId', { min: 1, max: 120 }) }));
  put('/api/clans/members/:id/role', { ...A, limit: lim('clans', 60), maxBytes: 512 }, async ctx => {
    await clans.setRole(db, cfg, ctx.user.id, V.uuid(ctx.params.id), V.str(ctx.body.role, 'role', { max: 20 })); return { ok: true };
  });
  // Chat del clan
  const optInt = (q, k) => { const v = q.get(k); return v === null || v === '' ? undefined : V.int(Number(v), k, { min: 0, max: 2 ** 52 }); };
  get('/api/clans/:id/messages', { ...A, limit: lim('chat-read', 240) }, ctx => chat.list(db, cfg, ctx.user.id, V.uuid(ctx.params.id), { after: optInt(ctx.query, 'after'), before: optInt(ctx.query, 'before'), limit: optInt(ctx.query, 'limit') }));
  post('/api/clans/:id/messages', { ...A, limit: lim('chat-send', 40), maxBytes: 4096 }, ctx => chat.send(db, cfg, ctx.user.id, V.uuid(ctx.params.id), V.str(ctx.body.text, 'text', { min: 1, max: 2000, trim: false })));
  del('/api/clans/:id/messages/:mid', { ...A, limit: lim('chat-del', 60) }, async ctx => { await chat.remove(db, ctx.user.id, V.uuid(ctx.params.id), V.int(Number(ctx.params.mid), 'mid', { min: 1, max: 2 ** 52 })); return { ok: true }; });
  get('/api/clans/:id/wars', { ...A, limit: lim('war-get', 120) }, ctx => war.history(db, V.uuid(ctx.params.id)));
  get('/api/clans/:id', { ...A, limit: lim('clans', 90) }, async ctx => (await clans.detail(db, cfg, ctx.user.id, V.uuid(ctx.params.id))) ?? (() => { throw notFound('Ese clan ya no existe.'); })());
  post('/api/clans/:id/join', { ...A, limit: lim('clan-join', 20) }, async ctx => { await clans.join(db, cfg, ctx.user.id, V.uuid(ctx.params.id)); return { ok: true }; });

  // ───────────── duelos 1vs1 (rutas fijas antes que /:id) ─────────────
  get('/api/duels/catalog', { ...A, limit: lim('duel-meta', 60) }, () => duels.catalog());
  get('/api/duels/current', { ...A, limit: lim('duel-current', 240) }, ctx => duels.current(db, cfg, ctx.user.id));
  get('/api/duels/history', { ...A, limit: lim('duel-meta', 60) }, ctx => duels.history(db, ctx.user.id));
  post('/api/duels/queue', { ...A, limit: lim('duel-queue', 30), maxBytes: 512 }, ctx => duels.queueJoin(db, cfg, ctx.user.id, { courseId: V.str(ctx.body.courseId, 'courseId', { max: 60 }), tier: V.int(ctx.body.tier, 'tier', { min: 1, max: 3 }) }));
  del('/api/duels/queue', { ...A, limit: lim('duel-queue', 60) }, ctx => duels.queueLeave(db, ctx.user.id));
  post('/api/duels', { ...A, limit: lim('duel-challenge', 20, 'user', 3600e3), maxBytes: 512 }, ctx => duels.challenge(db, cfg, ctx.user.id, {
    opponentId: V.uuid(ctx.body.opponentId, 'opponentId'), courseId: V.str(ctx.body.courseId, 'courseId', { max: 60 }), tier: V.int(ctx.body.tier, 'tier', { min: 1, max: 3 }) }));
  get('/api/duels/:id', { ...A, limit: lim('duel-get', 300) }, ctx => duels.get(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  post('/api/duels/:id/accept', { ...A, limit: lim('duel-act', 60) }, ctx => duels.accept(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  post('/api/duels/:id/decline', { ...A, limit: lim('duel-act', 60) }, ctx => duels.decline(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  post('/api/duels/:id/forfeit', { ...A, limit: lim('duel-act', 60) }, ctx => duels.forfeit(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  del('/api/duels/:id', { ...A, limit: lim('duel-act', 60) }, ctx => duels.cancel(db, cfg, ctx.user.id, V.uuid(ctx.params.id)));
  post('/api/duels/:id/answer', { ...A, limit: lim('duel-answer', 120), maxBytes: 1024 }, ctx => duels.answer(db, cfg, ctx.user.id, V.uuid(ctx.params.id), {
    round: V.int(ctx.body.round, 'round', { min: 1, max: 5 }), text: V.str(ctx.body.answer, 'answer', { min: 1, max: 200 }) }));

  // ───────────── traducción automática (sin sesión: también la usa la pantalla de ingreso) ─────────────
  get('/api/translation/healthz', { auth: false, limit: lim('tr-health', 120, 'ip') }, () => translator.health());
  get('/api/translation/languages', { auth: false, limit: lim('tr-lang', 30, 'ip') }, () => translator.languages());
  post('/api/translation/translate', { auth: false, limit: lim('tr', 90, 'ip'), maxBytes: 32 * 1024 }, ctx => translator.translate({ texts: ctx.body.texts, target: ctx.body.target, target3: ctx.body.target3 }));
}

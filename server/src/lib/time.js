// Tiempo de ligas y fechas. Los ciclos se cuentan en días UTC desde 1970 (iguales en todos los servidores).
export const DAY = 864e5;
export const cycleOf = (nowMs, cycleDays) => Math.floor(nowMs / DAY / cycleDays);
export const cycleStart = (cycle, cycleDays) => cycle * cycleDays * DAY;
export const cycleById = (cycle, cycleDays) => ({ id: cycle, days: cycleDays, startsAt: cycleStart(cycle, cycleDays), endsAt: cycleStart(cycle + 1, cycleDays) });
export const ymd = d => d.toISOString().slice(0, 10);
// Suma días a una fecha 'YYYY-MM-DD' (aritmética en UTC: no depende de la zona del servidor).
export const addDays = (day, n) => ymd(new Date(Date.parse(day + 'T00:00:00Z') + n * DAY));
export const isYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(new Date(s + 'T00:00:00Z')) === s;

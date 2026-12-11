// Evaluador de expresiones matemáticas SEGURO y sin dependencias. Lo usan el cliente (vista previa «interpretado como…»)
// y el servidor (que es quien califica los duelos). Nunca usa eval/Function: es un analizador sintáctico propio.
//
// Sintaxis aceptada:  números · x · C (constante de integración) · e · pi/π · + − × ÷ * / ^ · potencias unicode (x², x³)
//   · funciones con paréntesis: sin (o sen) cos tan ln exp sqrt abs arctan arcsin arccos · multiplicación implícita (3x, 2(x+1), x sin(x)).
// Límites (anti-abuso): 200 caracteres, 400 nodos, profundidad 40.

export class ExprError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const MAX_LEN = 200, MAX_NODES = 400, MAX_DEPTH = 40;
const FUNCS = { sin: Math.sin, sen: Math.sin, arcsen: Math.asin, cos: Math.cos, tan: Math.tan, ln: Math.log, exp: Math.exp, sqrt: Math.sqrt, abs: Math.abs, arctan: Math.atan, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos };
const FN_NAMES = Object.keys(FUNCS).sort((a, b) => b.length - a.length);   // la más larga primero (arctan antes que tan)
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const C_VALUE = 1.37;   // C vale lo mismo en cualquier punto: su derivada es 0, así que no importa cuánto valga

// ───────────── lexer ─────────────
function normalize(src) {
  let s = String(src ?? '');
  // Los superíndices se leen ANTES de NFKC (que los convertiría en dígitos normales): x² → x^2 ; x¹² → x^12
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + [...m].map(c => SUP[c]).join(''));
  s = s.normalize('NFKC');
  return s.replace(/[−–—]/g, '-').replace(/[×·⋅]/g, '*').replace(/÷/g, '/').replace(/π/gi, 'pi').replace(/√/g, 'sqrt').replace(/\*\*/g, '^')
    .replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
}

function tokenize(src) {
  const s = normalize(src);
  if (s.length > MAX_LEN) throw new ExprError('too_long', 'La expresión es demasiado larga.');
  const out = []; let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.,]/.test(ch)) {
      const m = /^(\d+([.,]\d*)?|[.,]\d+)/.exec(s.slice(i));
      if (!m) throw new ExprError('bad_char', `Carácter no válido: «${ch}».`);
      const v = Number(m[0].replace(',', '.'));
      if (!Number.isFinite(v)) throw new ExprError('bad_number', `Número no válido: «${m[0]}».`);
      out.push({ k: 'num', v }); i += m[0].length; continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      // Se lee una racha de letras y se parte en funciones conocidas, «pi» o letras sueltas (xe^x = x·e^x).
      let j = i; while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      const run = s.slice(i, j); let p = 0;
      while (p < run.length) {
        const rest = run.slice(p).toLowerCase();
        const fn = FN_NAMES.find(n => rest.startsWith(n));
        if (fn) { out.push({ k: 'fn', n: ({ atan: 'arctan', sen: 'sin', arcsen: 'arcsin' })[fn] || fn }); p += fn.length; continue; }
        if (rest.startsWith('pi')) { out.push({ k: 'sym', n: 'pi' }); p += 2; continue; }
        const c = run[p];
        if (c === 'x' || c === 'X') out.push({ k: 'sym', n: 'x' });
        else if (c === 'e' || c === 'E') out.push({ k: 'sym', n: 'e' });
        else if (c === 'C' || c === 'c') out.push({ k: 'sym', n: 'C' });
        else throw new ExprError('unknown_symbol', `No entiendo «${c}». Solo uso x, e, pi y C.`);
        p++;
      }
      i = j; continue;
    }
    if ('+-*/^()'.includes(ch)) { out.push({ k: 'op', v: ch }); i++; continue; }
    throw new ExprError('bad_char', `Carácter no válido: «${ch}».`);
  }
  if (!out.length) throw new ExprError('empty', 'Escribe una respuesta.');
  return out;
}

// ───────────── parser (precedencia: ^ > unario > * / > + −) ─────────────
export function parse(src) {
  const t = tokenize(src); let p = 0, nodes = 0;
  const peek = () => t[p], eat = () => t[p++];
  const isOp = (tok, v) => tok && tok.k === 'op' && tok.v === v;
  const mk = n => { if (++nodes > MAX_NODES) throw new ExprError('too_complex', 'La expresión es demasiado compleja.'); return n; };
  const startsAtom = tok => tok && (tok.k === 'num' || tok.k === 'sym' || tok.k === 'fn' || isOp(tok, '('));

  const expr = d => {
    if (d > MAX_DEPTH) throw new ExprError('too_deep', 'Demasiados paréntesis anidados.');
    let a = term(d);
    while (isOp(peek(), '+') || isOp(peek(), '-')) { const op = eat().v; a = mk({ t: 'bin', op, a, b: term(d) }); }
    return a;
  };
  const term = d => {
    let a = unary(d);
    for (;;) {
      const tok = peek();
      if (isOp(tok, '*') || isOp(tok, '/')) { eat(); a = mk({ t: 'bin', op: tok.v, a, b: unary(d) }); }
      else if (startsAtom(tok)) a = mk({ t: 'bin', op: '*', a, b: power(d) });      // multiplicación implícita: 3x, 2(x+1), x sin(x)
      else return a;
    }
  };
  const unary = d => {
    if (isOp(peek(), '-')) { eat(); return mk({ t: 'neg', a: unary(d) }); }
    if (isOp(peek(), '+')) { eat(); return unary(d); }
    return power(d);
  };
  const power = d => {
    const base = atom(d);
    if (isOp(peek(), '^')) {
      eat();
      // El exponente es un átomo con signo: e^(2x) se escribe con paréntesis; e^2x se lee (e²)·x.
      let neg = false; while (isOp(peek(), '-') || isOp(peek(), '+')) { if (eat().v === '-') neg = !neg; }
      const ex = power(d + 1);
      return mk({ t: 'bin', op: '^', a: base, b: neg ? mk({ t: 'neg', a: ex }) : ex });
    }
    return base;
  };
  const atom = d => {
    const tok = eat();
    if (!tok) throw new ExprError('incomplete', 'La expresión está incompleta.');
    if (tok.k === 'num') return mk({ t: 'num', v: tok.v });
    if (tok.k === 'sym') return mk({ t: 'sym', n: tok.n });
    if (tok.k === 'fn') {
      if (!isOp(peek(), '(')) throw new ExprError('fn_parens', `Escribe ${tok.n}( … ) con paréntesis, por ejemplo ${tok.n}(x).`);
      eat(); const a = expr(d + 1);
      if (!isOp(eat(), ')')) throw new ExprError('unbalanced', 'Falta cerrar un paréntesis.');
      return mk({ t: 'fn', n: tok.n, a });
    }
    if (isOp(tok, '(')) {
      const a = expr(d + 1);
      if (!isOp(eat(), ')')) throw new ExprError('unbalanced', 'Falta cerrar un paréntesis.');
      return a;
    }
    throw new ExprError('unexpected', tok.k === 'op' ? `No esperaba «${tok.v}» aquí.` : 'Expresión no válida.');
  };
  const ast = expr(0);
  if (p < t.length) throw new ExprError(isOp(t[p], ')') ? 'unbalanced' : 'unexpected', isOp(t[p], ')') ? 'Hay un paréntesis de más.' : 'Expresión no válida.');
  return ast;
}

// ───────────── evaluación ─────────────
export function evaluate(n, x = NaN) {
  switch (n.t) {
    case 'num': return n.v;
    case 'sym': return n.n === 'x' ? x : n.n === 'e' ? Math.E : n.n === 'pi' ? Math.PI : C_VALUE;
    case 'neg': return -evaluate(n.a, x);
    case 'fn': return FUNCS[n.n](evaluate(n.a, x));
    case 'bin': {
      const a = evaluate(n.a, x), b = evaluate(n.b, x);
      return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : Math.pow(a, b);
    }
    default: return NaN;
  }
}
export const usesX = n => n.t === 'sym' ? n.n === 'x' : n.a ? usesX(n.a) || (n.b ? usesX(n.b) : false) : false;

// Valor numérico de una expresión SIN x (para respuestas como 1/2, sqrt(2), (e-1)/2).
export function evalNumber(src) {
  const ast = parse(src);
  if (usesX(ast)) throw new ExprError('no_variable', 'Aquí la respuesta es un número, sin x.');
  const v = evaluate(ast);
  if (!Number.isFinite(v)) throw new ExprError('not_finite', 'Esa expresión no da un número.');
  return v;
}

// Puntos de prueba fijos (todos > 0: los problemas generados están definidos para x > 0). Poco «redondos» a propósito.
export const SAMPLE_X = [0.31, 0.57, 0.88, 1.13, 1.52, 1.97, 2.41];
const close = (a, b, rel = 1e-6, abs = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= abs + rel * Math.max(Math.abs(a), Math.abs(b));

// ¿Las dos expresiones son la misma función (en los puntos de prueba)?
export function sameFunction(aAst, bAst) {
  return SAMPLE_X.every(x => close(evaluate(aAst, x), evaluate(bAst, x)));
}
// Derivada numérica de 5 puntos (error O(h⁴)): suficiente para decidir si F' = f sin álgebra simbólica.
export function derivativeAt(ast, x) {
  const h = 1e-3 * (1 + Math.abs(x)), f = t => evaluate(ast, t);
  return (-f(x + 2 * h) + 8 * f(x + h) - 8 * f(x - h) + f(x - 2 * h)) / (12 * h);
}
// ¿F es una antiderivada de f? (cualquier constante C sirve porque no cambia la derivada)
export function isAntiderivative(FAst, fAst) {
  return SAMPLE_X.every(x => close(derivativeAt(FAst, x), evaluate(fAst, x), 1e-5, 1e-5));
}

// ───────────── texto legible («interpretado como…») ─────────────
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const supInt = v => Number.isInteger(v) && v >= 0 && v <= 99 ? [...String(v)].map(d => SUPS[+d]).join('') : null;
const prec = n => n.t === 'bin' ? ({ '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 })[n.op] : n.t === 'neg' ? 3 : 5;
export function pretty(n, parent = 0) {
  let s;
  if (n.t === 'num') s = Number.isInteger(n.v) ? String(n.v) : String(+n.v.toFixed(6));
  else if (n.t === 'sym') s = n.n === 'pi' ? 'π' : n.n;
  else if (n.t === 'neg') s = '−' + pretty(n.a, 3);
  else if (n.t === 'fn') s = n.n + '(' + pretty(n.a) + ')';
  else {
    const p = prec(n);
    if (n.op === '^') { const sp = n.b.t === 'num' ? supInt(n.b.v) : null; s = sp ? pretty(n.a, 5) + sp : pretty(n.a, 5) + '^' + pretty(n.b, 5); }
    else if (n.op === '*') s = pretty(n.a, p) + '·' + pretty(n.b, p + 1);
    else if (n.op === '/') s = pretty(n.a, p) + '/' + pretty(n.b, p + 1);
    else s = pretty(n.a, p) + (n.op === '-' ? ' − ' : ' + ') + pretty(n.b, p + 1);
  }
  const mine = n.t === 'bin' ? prec(n) : n.t === 'neg' ? 3 : 6;
  return mine < parent ? '(' + s + ')' : s;
}
// Atajo para la interfaz: devuelve {ok, text} o {ok:false, error}.
export function preview(src) {
  if (!String(src ?? '').trim()) return { ok: false, error: '' };
  try { return { ok: true, text: pretty(parse(src)) }; } catch (e) { return { ok: false, error: e instanceof ExprError ? e.message : 'Expresión no válida.' }; }
}

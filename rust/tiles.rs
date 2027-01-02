// Rasterizador del suelo isométrico (la parte que se repite miles de veces por fotograma).
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { loop {} }

extern "C" { static __heap_base: u8; }

/// Inicio de la memoria libre, con espacio garantizado para `bytes`.
#[no_mangle]
pub unsafe extern "C" fn reserve(bytes: usize) -> *const u8 {
    let base = core::ptr::addr_of!(__heap_base).add(15);
    let base = (base as usize & !15) as *const u8;
    let have = core::arch::wasm32::memory_size(0) * 65536;
    let need = base as usize + bytes;
    if need > have && core::arch::wasm32::memory_grow(0, (need - have + 65535) / 65536) == usize::MAX {
        return core::ptr::null();
    }
    base
}

struct Canvas<'a> { px: &'a mut [u32], w: i32, h: i32 }
impl Canvas<'_> {
    fn rect(&mut self, x: i32, y: i32, w: i32, h: i32, c: u32) {
        let (x0, x1) = (x.max(0), (x + w).min(self.w));
        if x0 >= x1 { return; }
        for row in y.max(0)..(y + h).min(self.h) {
            let start = (row * self.w) as usize;
            self.px[start + x0 as usize..start + x1 as usize].fill(c);
        }
    }
}

fn shade(r: i32, g: i32, b: i32, k: i32) -> u32 {
    let f = |v: i32| (v * k / 100).clamp(0, 255) as u32;
    0xff00_0000 | f(b) << 16 | f(g) << 8 | f(r)
}

/// `list`: n registros [x, y, r, g, b]. Equivale a box(x, y, 8, 3) de iso.js.
#[no_mangle]
pub unsafe extern "C" fn tiles(list: *const i32, n: usize, buf: *mut u32, w: i32, h: i32) {
    let px = core::slice::from_raw_parts_mut(buf, (w * h) as usize);
    px.fill(0xff1c_1610);
    let mut c = Canvas { px, w, h };
    for t in core::slice::from_raw_parts(list, n * 5).chunks_exact(5) {
        let (x, y, r, g, b) = (t[0], t[1], t[2], t[3], t[4]);
        let (left, right, top) = (shade(r, g, b, 80), shade(r, g, b, 62), shade(r, g, b, 100));
        for i in 0..8 {
            c.rect(x - 8 + i, y - 3 + (i >> 1), 1, 3, left);
            c.rect(x + i, y + 1 - ((i + 1) >> 1), 1, 3, right);
        }
        for d in -4i32..=4 {
            let half = 8 - 2 * d.abs();
            c.rect(x - half, y - 3 + d, 2 * half, 1, top);
        }
    }
}

/// Genera las coordenadas enteras de la cuadrícula isométrica visible.
/// Cada registro es [d, k, sx, sy, gx, gy]; el host conserva la elección del bioma
/// y la pintura de canvas, pero no recalcula el layout geométrico por fotograma.
#[no_mangle]
pub unsafe extern "C" fn tile_coords(width: i32, d0: i32, d1: i32, out: *mut i32) -> usize {
    if out.is_null() || width <= 0 || d1 < d0 {
        return 0;
    }
    let ox = width >> 1;
    let kmax = (width >> 4) + 2;
    let mut count = 0usize;
    for d in d0..=d1 {
        let sy = d * 4 + 3;
        for k in -kmax..=kmax {
            if (k + d) & 1 != 0 {
                continue;
            }
            let sx = ox + k * 8;
            if sx < -10 || sx > width + 10 {
                continue;
            }
            let gx = (d + k) / 2;
            let gy = (d - k) / 2;
            let base = out.add(count * 6);
            *base.add(0) = d;
            *base.add(1) = k;
            *base.add(2) = sx;
            *base.add(3) = sy;
            *base.add(4) = gx;
            *base.add(5) = gy;
            count += 1;
        }
    }
    count
}

/// Dificultad adaptativa: 1 (mínima) a 3 (máxima).
#[no_mangle]
pub extern "C" fn next_level(level: i32, good: i32, first: i32, ms: i32, limit: i32, lives: i32) -> i32 {
    if lives <= 1 { return 1; }
    if good == 0 { return (level - 1).max(1); }
    if first != 0 && ms <= limit { 3 } else { level }
}

// ---- Cuaderno: trazo del lápiz sobre una hoja blanca ----
const PW: usize = 480;
const PH: usize = 640;
static mut PAD: [u32; PW * PH] = [0; PW * PH];

unsafe fn pad() -> Canvas<'static> {
    Canvas { px: core::slice::from_raw_parts_mut(core::ptr::addr_of_mut!(PAD) as *mut u32, PW * PH), w: PW as i32, h: PH as i32 }
}
#[no_mangle]
pub unsafe extern "C" fn pad_clear() -> *const u32 {
    let c = pad();
    c.px.fill(0xffff_ffff);
    c.px.as_ptr()
}
#[no_mangle]
pub unsafe extern "C" fn pad_line(x0: i32, y0: i32, x1: i32, y1: i32, erase: i32) {
    let mut c = pad();
    let (r, color) = if erase != 0 { (12, 0xffff_ffff) } else { (2, 0xff30_2010) };
    let steps = (x1 - x0).abs().max((y1 - y0).abs()).max(1);
    for i in 0..=steps {
        c.rect(x0 + (x1 - x0) * i / steps - r / 2, y0 + (y1 - y0) * i / steps - r / 2, r + 1, r + 1, color);
    }
}
#[no_mangle]
pub unsafe extern "C" fn pad_ptr() -> *const u32 { core::ptr::addr_of!(PAD) as *const u32 }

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

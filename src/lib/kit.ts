/* Shadowmoon Tools · 小工具集合
 *
 * 六件工具，一件一个面板，互不依赖：
 * JSON / 哈希 / 编解码 / 换算 / 时间戳 / 取色器
 *
 * 五件纯前端计算，只有取色器走原生（读屏幕像素前端做不到）。
 */

export type Tool = "json" | "hash" | "codec" | "convert" | "time" | "picker";

/* ================= MD5 =================
 * Web Crypto 不提供 MD5，只能自己实现。
 * 用标准 RFC 1321 流程，输入按 UTF-8 字节处理。
 */
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = (() => {
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  return k;
})();

export function md5(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const len = bytes.length;
  // 补位：0x80 + 零，直到 (len % 64) == 56，再放 8 字节长度
  const total = (((len + 8) >> 6) + 1) * 64;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  const bitLen = len * 8;
  dv.setUint32(total - 8, bitLen >>> 0, true);
  dv.setUint32(total - 4, Math.floor(bitLen / 4294967296), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  const M = new Uint32Array(16);

  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F: number;
      let g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + MD5_K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      const sh = MD5_S[i];
      B = (B + ((F << sh) | (F >>> (32 - sh)))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const word = (n: number) => {
    let s = "";
    for (let i = 0; i < 4; i++) s += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, "0");
    return s;
  };
  return word(a0) + word(b0) + word(c0) + word(d0);
}

/* ================= SHA（走 Web Crypto） ================= */

export async function sha(algo: "SHA-1" | "SHA-256" | "SHA-512", input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest(algo, bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* ================= 颜色 ================= */

export function toHex(r: number, g: number, b: number): string {
  const h = (n: number) => n.toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/* ================= 单位换算 ================= */

type UnitGroup = {
  id: "length" | "weight" | "temp" | "data";
  /** 相对基准单位的比值（温度不走这个） */
  units: { key: string; label: string; ratio: number }[];
};

export const UNITS: UnitGroup[] = [
  {
    id: "length",
    units: [
      { key: "m", label: "米", ratio: 1 },
      { key: "km", label: "千米", ratio: 1000 },
      { key: "cm", label: "厘米", ratio: 0.01 },
      { key: "ft", label: "英尺", ratio: 0.3048 },
      { key: "in", label: "英寸", ratio: 0.0254 },
      { key: "mi", label: "英里", ratio: 1609.344 },
    ],
  },
  {
    id: "weight",
    units: [
      { key: "kg", label: "千克", ratio: 1 },
      { key: "g", label: "克", ratio: 0.001 },
      { key: "lb", label: "磅", ratio: 0.45359237 },
      { key: "oz", label: "盎司", ratio: 0.028349523125 },
    ],
  },
  {
    id: "temp",
    units: [
      { key: "c", label: "摄氏度", ratio: 1 },
      { key: "f", label: "华氏度", ratio: 1 },
      { key: "k", label: "开尔文", ratio: 1 },
    ],
  },
  {
    id: "data",
    units: [
      { key: "b", label: "字节", ratio: 1 },
      { key: "kb", label: "千字节", ratio: 1024 },
      { key: "mb", label: "兆字节", ratio: 1024 ** 2 },
      { key: "gb", label: "吉字节", ratio: 1024 ** 3 },
    ],
  },
];

/** 把 value 从 fromUnit 换算到每个单位，返回 { key: 数值 } */
export function convertAll(group: UnitGroup, value: number, fromKey: string): Record<string, number> {
  const out: Record<string, number> = {};

  if (group.id === "temp") {
    // 先统一成摄氏度
    let c = value;
    if (fromKey === "f") c = ((value - 32) * 5) / 9;
    if (fromKey === "k") c = value - 273.15;
    out.c = c;
    out.f = (c * 9) / 5 + 32;
    out.k = c + 273.15;
    return out;
  }

  const from = group.units.find((u) => u.key === fromKey);
  if (!from) return out;
  const base = value * from.ratio;
  for (const u of group.units) out[u.key] = base / u.ratio;
  return out;
}

/** 换算结果显示：大数取整、小数留 4 位有效，避免一屏都是 0.0000001 */
export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs === 0) return "0";
  if (abs >= 1e9 || abs < 1e-6) return n.toExponential(4);
  if (abs >= 100) return n.toFixed(2).replace(/\.?0+$/, "");
  return n.toPrecision(6).replace(/\.?0+$/, "");
}

/* ================= 时间 ================= */

/** 判断时间戳是秒还是毫秒：小于 1e11 认为是秒 */
export function normalizeTs(ts: number): number {
  return ts < 1e11 ? ts * 1000 : ts;
}

export function fmtDateTime(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 本地时间 → "YYYY-MM-DDTHH:mm" 供 input[type=datetime-local] 使用 */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

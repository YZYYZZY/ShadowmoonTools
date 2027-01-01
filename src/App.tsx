import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { PreferenceControls, useI18n } from "./lib/i18n";
import { isShell } from "./lib/format";
import { CloseIcon, MaxIcon, MinIcon } from "./components/icons";
import {
  UNITS,
  convertAll,
  fmtDateTime,
  fmtNum,
  md5,
  normalizeTs,
  relativeLuminance,
  sha,
  toHex,
  toLocalInput,
  type Tool,
} from "./lib/kit";

interface PixelColor {
  r: number;
  g: number;
  b: number;
  x: number;
  y: number;
}

type Toast = { kind: "ok" | "bad"; text: string } | null;

const TOOLS: { id: Tool; label: string; hint: string }[] = [
  { id: "json", label: "JSON", hint: "{ }" },
  { id: "hash", label: "哈希", hint: "#" },
  { id: "codec", label: "编解码", hint: "⇄" },
  { id: "convert", label: "换算", hint: "↔" },
  { id: "time", label: "时间戳", hint: "⏱" },
  { id: "picker", label: "取色器", hint: "◉" },
];

export default function App() {
  const { t, td } = useI18n();
  const demo = !isShell();
  const [tool, setTool] = useState<Tool>("json");
  const [toast, setToast] = useState<Toast>(null);

  const notify = useCallback((kind: "ok" | "bad", text: string) => setToast({ kind, text }), []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const copy = useCallback(
    async (text: string) => {
      if (!text) return;
      try {
        if (demo) await navigator.clipboard.writeText(text);
        else await writeText(text);
        notify("ok", t("已复制"));
      } catch (e) {
        notify("bad", td(String(e)));
      }
    },
    [demo, notify, t, td]
  );

  const winAction = useCallback(
    async (action: "minimize" | "maximize" | "close") => {
      if (!isShell()) return;
      try {
        if (action === "minimize") await invoke("win_minimize");
        else if (action === "close") await invoke("win_close");
        else await invoke("win_toggle_maximize");
      } catch (e) {
        notify("bad", t("窗口操作失败：{msg}", { msg: td(String(e)) }));
      }
    },
    [notify, t, td]
  );

  return (
    <div className="app">
      <header className="topbar"
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          const el = e.target as HTMLElement;
          if (el.closest("button, input, a, select, .pref-group")) return;
          void import("@tauri-apps/api/core")
            .then(({ invoke }) => invoke("win_start_drag"))
            .catch(() => {});
        }}
        >
        <div className="brand"><i />SHADOWMOON <small>TOOLS</small></div>
        <div className="spacer" data-tauri-drag-region />
        <PreferenceControls />
        <div className="win-controls">
          <button className="wc" aria-label={t("最小化")} onClick={() => void winAction("minimize")}><MinIcon /></button>
          <button className="wc" aria-label={t("最大化")} onClick={() => void winAction("maximize")}><MaxIcon /></button>
          <button className="wc close" aria-label={t("关闭")} onClick={() => void winAction("close")}><CloseIcon /></button>
        </div>
      </header>

      <div className="body">
        <nav className="rail">
          {TOOLS.map((item) => (
            <button
              key={item.id}
              className={`rail-item${tool === item.id ? " on" : ""}`}
              onClick={() => setTool(item.id)}
            >
              <span className="rail-icon mono">{item.hint}</span>
              <span className="rail-label">{t(item.label)}</span>
            </button>
          ))}
        </nav>

        <main className="pane">
          {tool === "json" && <JsonTool onCopy={copy} t={t} />}
          {tool === "hash" && <HashTool onCopy={copy} t={t} />}
          {tool === "codec" && <CodecTool onCopy={copy} t={t} />}
          {tool === "convert" && <ConvertTool onCopy={copy} t={t} />}
          {tool === "time" && <TimeTool onCopy={copy} t={t} />}
          {tool === "picker" && <PickerTool demo={demo} onCopy={copy} notify={notify} t={t} />}
        </main>
      </div>

      {toast && <div className={`toast ${toast.kind}`}>{toast.text}</div>}
    </div>
  );
}

/* ================= JSON ================= */

type Translate = (zh: string, vars?: Record<string, string | number>) => string;

function JsonTool({ onCopy, t }: { onCopy: (s: string) => void; t: Translate }) {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState(2);
  const [error, setError] = useState("");

  const output = useMemo(() => {
    if (!input.trim()) {
      setError("");
      return "";
    }
    try {
      const parsed = JSON.parse(input);
      setError("");
      return JSON.stringify(parsed, null, indent);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return "";
    }
  }, [input, indent]);

  return (
    <div className="tool">
      <div className="tool-head">
        <h2>{t("JSON")}</h2>
        <div className="tool-actions">
          <label className="field-inline">
            <span>{t("缩进")}</span>
            <select value={indent} onChange={(e) => setIndent(Number(e.target.value))}>
              <option value={0}>{t("压缩")}</option>
              <option value={2}>2 {t("空格")}</option>
              <option value={4}>4 {t("空格")}</option>
              <option value={8}>Tab</option>
            </select>
          </label>
          <button className="btn" onClick={() => onCopy(output)} disabled={!output}>{t("复制")}</button>
          <button className="btn" onClick={() => setInput("")} disabled={!input}>{t("清空")}</button>
        </div>
      </div>

      <div className={`status${error ? " bad" : input.trim() ? " ok" : ""}`}>
        {error ? `${t("无效的 JSON")}：${error}` : input.trim() ? t("有效的 JSON") : ""}
      </div>

      <div className="split">
        <textarea
          className="editor mono"
          spellCheck={false}
          value={input}
          placeholder={t("输入 JSON")}
          onChange={(e) => setInput(e.target.value)}
        />
        <pre className="editor mono readonly">{output}</pre>
      </div>
    </div>
  );
}

/* ================= 哈希 ================= */

function HashTool({ onCopy, t }: { onCopy: (s: string) => void; t: Translate }) {
  const [input, setInput] = useState("");
  const [algo, setAlgo] = useState<"MD5" | "SHA-1" | "SHA-256" | "SHA-512">("SHA-256");
  const [digest, setDigest] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!input) {
      setDigest("");
      return;
    }
    setBusy(true);
    const run = async () => {
      const out = algo === "MD5" ? md5(input) : await sha(algo, input);
      if (alive) {
        setDigest(out);
        setBusy(false);
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [input, algo]);

  return (
    <div className="tool">
      <div className="tool-head">
        <h2>{t("哈希")}</h2>
        <div className="tool-actions">
          <label className="field-inline">
            <span>{t("算法")}</span>
            <select value={algo} onChange={(e) => setAlgo(e.target.value as typeof algo)}>
              <option value="MD5">MD5</option>
              <option value="SHA-1">SHA-1</option>
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-512">SHA-512</option>
            </select>
          </label>
          <button className="btn" onClick={() => onCopy(digest)} disabled={!digest}>{t("复制")}</button>
          <button className="btn" onClick={() => setInput("")} disabled={!input}>{t("清空")}</button>
        </div>
      </div>

      <textarea
        className="editor mono grow"
        spellCheck={false}
        value={input}
        placeholder={t("输入文本")}
        onChange={(e) => setInput(e.target.value)}
      />

      <div className="result-box">
        <span className="label">{busy ? t("计算中…") : t("结果")}</span>
        <code className="mono digest">{digest || "—"}</code>
      </div>
      <p className="tip">{t("按字节哈希（UTF-8）")}</p>
    </div>
  );
}

/* ================= 编解码 ================= */

function CodecTool({ onCopy, t }: { onCopy: (s: string) => void; t: Translate }) {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"b64enc" | "b64dec" | "urlenc" | "urldec">("b64enc");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!input) {
      setOutput("");
      setError("");
      return;
    }
    try {
      let out = "";
      if (mode === "b64enc") out = btoa(String.fromCharCode(...new TextEncoder().encode(input)));
      else if (mode === "b64dec") out = new TextDecoder().decode(Uint8Array.from(atob(input), (c) => c.charCodeAt(0)));
      else if (mode === "urlenc") out = encodeURIComponent(input);
      else out = decodeURIComponent(input);
      setOutput(out);
      setError("");
    } catch {
      setOutput("");
      setError(t("解码失败：内容不是合法的编码"));
    }
  }, [input, mode, t]);

  const modes: { id: typeof mode; label: string }[] = [
    { id: "b64enc", label: `${t("Base64")} ${t("编码")}` },
    { id: "b64dec", label: `${t("Base64")} ${t("解码")}` },
    { id: "urlenc", label: `${t("URL")} ${t("编码")}` },
    { id: "urldec", label: `${t("URL")} ${t("解码")}` },
  ];

  return (
    <div className="tool">
      <div className="tool-head">
        <h2>{t("编解码")}</h2>
        <div className="tool-actions">
          <div className="seg">
            {modes.map((m) => (
              <button key={m.id} className={mode === m.id ? "on" : ""} onClick={() => setMode(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => onCopy(output)} disabled={!output}>{t("复制")}</button>
          <button className="btn" onClick={() => setInput("")} disabled={!input}>{t("清空")}</button>
        </div>
      </div>

      <div className="split">
        <textarea
          className="editor mono"
          spellCheck={false}
          value={input}
          placeholder={t("输入文本")}
          onChange={(e) => setInput(e.target.value)}
        />
        <pre className={`editor mono readonly${error ? " bad" : ""}`}>{error || output}</pre>
      </div>
    </div>
  );
}

/* ================= 换算 ================= */

function ConvertTool({ onCopy, t }: { onCopy: (s: string) => void; t: Translate }) {
  const [group, setGroup] = useState(UNITS[0].id);
  const [fromKey, setFromKey] = useState("m");
  const [value, setValue] = useState("1");

  const current = UNITS.find((g) => g.id === group) ?? UNITS[0];

  useEffect(() => {
    setFromKey(current.units[0].key);
  }, [current]);

  const results = useMemo(() => {
    const num = Number(value);
    if (!value.trim() || !Number.isFinite(num)) return null;
    return convertAll(current, num, fromKey);
  }, [current, value, fromKey]);

  return (
    <div className="tool">
      <div className="tool-head">
        <h2>{t("换算")}</h2>
        <div className="tool-actions">
          <div className="seg">
            {UNITS.map((g) => (
              <button key={g.id} className={group === g.id ? "on" : ""} onClick={() => setGroup(g.id)}>
                {t(g.id === "length" ? "长度" : g.id === "weight" ? "重量" : g.id === "temp" ? "温度" : "数据")}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="convert-input">
        <input
          className="editor mono inline"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0"
        />
        <select value={fromKey} onChange={(e) => setFromKey(e.target.value)}>
          {current.units.map((u) => (
            <option key={u.key} value={u.key}>{t(u.label)}</option>
          ))}
        </select>
      </div>

      <div className="convert-grid">
        {current.units.map((u) => {
          const v = results?.[u.key];
          const isSource = u.key === fromKey;
          return (
            <button
              key={u.key}
              className={`convert-cell${isSource ? " on" : ""}`}
              onClick={() => v !== undefined && onCopy(fmtNum(v))}
              title={t("复制")}
            >
              <span className="label">{t(u.label)}</span>
              <b className="mono">{v === undefined ? "—" : fmtNum(v)}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ================= 时间戳 ================= */

function TimeTool({ onCopy, t }: { onCopy: (s: string) => void; t: Translate }) {
  const [ts, setTs] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dt, setDt] = useState(() => toLocalInput(Date.now()));
  const [tick, setTick] = useState(0);

  // 每秒刷新「现在」
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nowMs = useMemo(() => Date.now(), [tick]);
  const parsed = useMemo(() => {
    const n = Number(ts.trim());
    if (!ts.trim() || !Number.isFinite(n)) return null;
    return normalizeTs(n);
  }, [ts]);

  const fromDt = useMemo(() => {
    const ms = new Date(dt).getTime();
    return Number.isNaN(ms) ? null : ms;
  }, [dt]);

  return (
    <div className="tool">
      <div className="tool-head">
        <h2>{t("时间戳")}</h2>
        <div className="tool-actions">
          <span className="now-chip mono">
            {t("现在")} {Math.floor(nowMs / 1000)}
          </span>
          <button className="btn" onClick={() => onCopy(String(Math.floor(nowMs / 1000)))}>
            {t("复制")}
          </button>
        </div>
      </div>

      <div className="two-col">
        <section className="sub">
          <span className="label">{t("时间戳")} → {t("日期时间")}</span>
          <input className="editor mono inline" value={ts} onChange={(e) => setTs(e.target.value)} />
          <div className="result-line mono">{parsed === null ? "—" : fmtDateTime(parsed)}</div>
          <div className="hint mono">
            {parsed === null ? "" : `${t("秒")}: ${Math.floor(parsed / 1000)} · ${t("毫秒")}: ${parsed}`}
          </div>
        </section>

        <section className="sub">
          <span className="label">{t("日期时间")} → {t("时间戳")}</span>
          <input
            className="editor mono inline"
            type="datetime-local"
            value={dt}
            onChange={(e) => setDt(e.target.value)}
          />
          <div className="result-line mono">
            {fromDt === null ? "—" : `${Math.floor(fromDt / 1000)} · ${fromDt}`}
          </div>
          <div className="hint">{t("本地时间")}</div>
        </section>
      </div>
    </div>
  );
}

/* ================= 取色器 ================= */

function PickerTool({
  demo,
  onCopy,
  notify,
  t,
}: {
  demo: boolean;
  onCopy: (s: string) => void;
  notify: (k: "ok" | "bad", s: string) => void;
  t: Translate;
}) {
  const [picking, setPicking] = useState(false);
  const [px, setPx] = useState<PixelColor | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const sample = useCallback(async () => {
    if (demo) {
      // 预览模式给个会变化的假颜色，方便看动效
      const t0 = Date.now() / 12;
      setPx({
        r: Math.round(128 + 100 * Math.sin(t0 / 40)),
        g: Math.round(128 + 100 * Math.sin(t0 / 55 + 2)),
        b: Math.round(128 + 100 * Math.sin(t0 / 70 + 4)),
        x: 960,
        y: 540,
      });
      return;
    }
    try {
      const c = await invoke<PixelColor>("pick_color");
      setPx(c);
    } catch (e) {
      notify("bad", String(e));
      setPicking(false);
    }
  }, [demo, notify]);

  useEffect(() => {
    if (!picking) {
      window.clearInterval(timer.current);
      return;
    }
    void sample();
    timer.current = window.setInterval(() => void sample(), 90);
    return () => window.clearInterval(timer.current);
  }, [picking, sample]);

  // 空格键开始/停止，取色时更顺手
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && (e.target as HTMLElement)?.tagName !== "TEXTAREA" && (e.target as HTMLElement)?.tagName !== "INPUT") {
        e.preventDefault();
        setPicking((v) => !v);
      }
      if (e.key === "Escape") setPicking(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hex = px ? toHex(px.r, px.g, px.b) : "";
  const lum = px ? relativeLuminance(px.r, px.g, px.b) : 0;
  const onDark = lum > 0.4; // 亮色用深字

  return (
    <div className="tool">
      <div className="tool-head">
        <h2>{t("取色器")}</h2>
        <div className="tool-actions">
          <button className={`btn${picking ? "" : " primary"}`} onClick={() => setPicking((v) => !v)}>
            {picking ? t("停止") : t("开始取色")}
          </button>
          <button className="btn" onClick={() => onCopy(hex)} disabled={!hex}>{t("复制")}</button>
        </div>
      </div>

      <div
        className="swatch"
        style={{ background: hex || "var(--sm-hover-1)", color: onDark ? "#101014" : "#f2f2f5" }}
      >
        <span className="swatch-hex mono">{hex || "—"}</span>
        <span className="swatch-sub mono">{px ? `rgb(${px.r}, ${px.g}, ${px.b})` : ""}</span>
      </div>

      <div className="picker-meta mono">
        {picking ? t("取色中，把鼠标移到目标颜色上") : px ? `X ${px.x} · Y ${px.y}` : ""}
      </div>

      <p className="tip">{demo ? t("预览模式：取色需要桌面外壳") : "空格 开始/停止 · Esc 停止"}</p>
    </div>
  );
}

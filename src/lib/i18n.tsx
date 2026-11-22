import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BACKEND_EN,
  COMMON_EN,
  getPrefs,
  localeTag,
  setLocale,
  setTheme,
  subscribe,
  translate,
  translateDynamic,
  type Dict,
  type ThemeMode,
  type Vars,
} from "../../../../packages/i18n/prefs";

/** Tools 专属文案 */
const TOOLS_EN: Dict = {
  "工具": "Tools",
  "JSON": "JSON",
  "哈希": "Hash",
  "编解码": "Encode",
  "换算": "Convert",
  "时间戳": "Timestamp",
  "取色器": "Picker",

  "格式化": "Format",
  "压缩": "Minify",
  "校验": "Validate",
  "有效的 JSON": "Valid JSON",
  "无效的 JSON": "Invalid JSON",
  "输入 JSON": "Paste JSON here",
  "缩进": "Indent",
  "空格": "spaces",
  "两格": "2",

  "输入文本": "Input",
  "结果": "Result",
  "算法": "Algorithm",
  "计算中…": "Hashing…",
  "按字节哈希（UTF-8）": "Hashes UTF-8 bytes",

  "编码": "Encode",
  "解码": "Decode",
  "Base64": "Base64",
  "URL": "URL",
  "解码失败：内容不是合法的编码": "Decode failed: invalid input",

  "长度": "Length",
  "重量": "Weight",
  "温度": "Temperature",
  "数据": "Data",
  "米": "Meter",
  "千米": "Kilometer",
  "厘米": "Centimeter",
  "英尺": "Foot",
  "英寸": "Inch",
  "英里": "Mile",
  "千克": "Kilogram",
  "克": "Gram",
  "磅": "Pound",
  "盎司": "Ounce",
  "摄氏度": "Celsius",
  "华氏度": "Fahrenheit",
  "开尔文": "Kelvin",
  "字节": "Byte",
  "千字节": "KB",
  "兆字节": "MB",
  "吉字节": "GB",

  "现在": "Now",
  "秒": "sec",
  "毫秒": "ms",
  "日期时间": "Date & time",
  "转时间戳": "To timestamp",
  "转日期": "To date",
  "本地时间": "Local time",

  "开始取色": "Start picking",
  "停止": "Stop",
  "取色中，把鼠标移到目标颜色上": "Picking — move the cursor over a color",
  "十六进制": "Hex",
  "复制": "Copy",
  "已复制": "Copied",
  "清空": "Clear",
  "粘贴": "Paste",
  "失败": "Failed",
  "完成": "Done",
  "关闭": "Close",
  "窗口操作失败：{msg}": "Window action failed: {msg}",
  "预览模式：取色需要桌面外壳": "Preview mode: picking needs the desktop shell",
};

const EN: Dict = { ...COMMON_EN, ...TOOLS_EN };

export function useI18n() {
  const prefs = useSyncExternalStore(subscribe, getPrefs, getPrefs);
  const t = useCallback((zh: string, vars?: Vars) => translate(zh, vars, prefs.locale, EN), [prefs.locale]);
  const td = useCallback((text: string) => translateDynamic(text, prefs.locale, BACKEND_EN), [prefs.locale]);
  return { ...prefs, t, td, tag: localeTag(prefs.locale) };
}

/* ---------------- 偏好控件 ---------------- */

const NEXT_THEME: Record<ThemeMode, ThemeMode> = {
  dark: "light",
  light: "system",
  system: "dark",
};

function MoonIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function SystemIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="3" y="4" width="18" height="13" rx="1" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  );
}

export function PreferencePanel({ variant = "inline" }: { variant?: "inline" | "popover" }) {
  const { theme, locale, t } = useI18n();
  const themes: ThemeMode[] = ["dark", "light", "system"];
  return (
    <div className={variant === "popover" ? "pref-pop" : "pref-inline"}>
      <div className="pref-section">
        <span className="grow">{t("外观")}</span>
        <div className="pref-seg">
          {themes.map((m) => (
            <button key={m} className={theme === m ? "on" : ""} onClick={() => setTheme(m)}>
              {m === "dark" ? t("黑夜") : m === "light" ? t("白昼") : t("跟随系统")}
            </button>
          ))}
        </div>
      </div>
      <div className="pref-section">
        <span className="grow">{t("语言")}</span>
        <div className="pref-seg">
          <button className={locale === "zh" ? "on" : ""} onClick={() => setLocale("zh")}>中文</button>
          <button className={locale === "en" ? "on" : ""} onClick={() => setLocale("en")}>English</button>
        </div>
      </div>
    </div>
  );
}

export function PreferenceControls() {
  const { theme, locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const label = theme === "dark" ? t("外观：黑夜") : theme === "light" ? t("外观：白昼") : t("外观：跟随系统");

  return (
    <div className="pref-group" ref={ref}>
      <button className="pref-btn" title={label} aria-label={label} onClick={() => setTheme(NEXT_THEME[theme])}>
        {theme === "dark" ? <MoonIcon /> : theme === "light" ? <SunIcon /> : <SystemIcon />}
      </button>
      <button
        className="pref-btn mono"
        title={t("切换语言")}
        aria-label={t("切换语言")}
        onClick={() => setLocale(locale === "zh" ? "en" : "zh")}
      >
        {locale === "zh" ? "中" : "EN"}
      </button>
      <button className="pref-btn" title={t("外观")} aria-label={t("外观")} onClick={() => setOpen((v) => !v)}>
        <SlidersIcon />
      </button>
      {open && <PreferencePanel variant="popover" />}
    </div>
  );
}

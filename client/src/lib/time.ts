export function formatShanghai(iso?: string | null, opts?: { dateOnly?: boolean; label?: boolean }) {
  if (!iso) return "";
  const d = new Date(iso);
  const text = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    ...(opts?.dateOnly
      ? {}
      : { hour: "2-digit", minute: "2-digit", hour12: false }),
  }).format(d);
  return opts?.label === false ? text : `${text}（上海时间）`;
}

export function toDatetimeLocal(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** datetime-local 按上海时间解释后转为 ISO */
export function fromDatetimeLocal(value: string) {
  if (!value) return "";
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return new Date(value).toISOString();
  const utc = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+08:00`);
  return new Date(utc).toISOString();
}

export function remaining(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return { done: true, label: "已到点", parts: { d: 0, h: 0, m: 0, s: 0 } };
  const s = Math.floor(ms / 1000);
  const parts = {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
  const bits = [];
  if (parts.d) bits.push(`${parts.d} 天`);
  bits.push(`${parts.h} 时 ${String(parts.m).padStart(2, "0")} 分`);
  return { done: false, label: bits.join(" "), parts };
}

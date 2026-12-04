import { useEffect } from "react";
import { X } from "lucide-react";
import { remaining } from "../lib/time";
import { useState } from "react";

export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm leading-relaxed text-stone ${className}`}>
      松遇是独立校园项目，由学生团队运营，并非东南大学官方网站或官方活动，也不使用东南大学校标。全站免费。
    </p>
  );
}

export function DevBanner({
  devMode,
  devAllowTestEmails,
}: {
  devMode?: boolean;
  devAllowTestEmails?: boolean;
}) {
  if (!devMode) return null;
  return (
    <div className="bg-[#151E49] px-4 py-2 text-center text-sm text-[#f6f3ec]">
      当前为开发模式：验证码写入
      <a className="mx-1 underline decoration-[#AD986E]" href="/dev/inbox">
        开发收件箱
      </a>
      ，不会发送真实邮件。
      {devAllowTestEmails ? " 已开启测试邮箱后缀，此为开发开关，上线须关闭。" : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  error,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && !error ? <span className="block text-xs text-stone">{hint}</span> : null}
      {error ? (
        <span className="block text-xs text-clay" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function ErrorText({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p className="rounded-2xl border border-clay/20 bg-[#f8eeee] px-4 py-3 text-sm text-clay" role="alert">
      {children}
    </p>
  );
}

export function Modal({
  open,
  title,
  eyebrow,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button className="absolute inset-0 bg-[rgba(35,24,21,0.36)] backdrop-blur-sm" aria-label="关闭" onClick={onClose} />
      <div role="dialog" aria-modal="true" className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-auto rounded-t-[30px] bg-card p-6 shadow-2xl sm:rounded-[30px] sm:p-8">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {eyebrow ? <div className="eyebrow mb-2">{eyebrow}</div> : null}
            <h2 className="serif text-2xl font-medium">{title}</h2>
          </div>
          <button className="rounded-full p-2 text-stone hover:bg-paper" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 text-stone">{children}</div>
        {footer ? <div className="mt-6 flex flex-wrap gap-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Countdown({ to, label }: { to?: string | null; label?: string }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!to) return null;
  const r = remaining(to);
  void now;
  return (
    <div className="card px-5 py-4">
      {label ? <div className="eyebrow mb-2">{label}</div> : null}
      <div className="serif text-2xl text-ink" aria-live="polite">
        {r.done ? "已到点" : r.label}
      </div>
    </div>
  );
}

export function StatusPill({
  kind,
  children,
}: {
  kind: "ok" | "wait" | "no" | "info";
  children: React.ReactNode;
}) {
  const map = {
    ok: "bg-[#e7efe6] text-pine-deep",
    wait: "bg-[#f3ecdc] text-[#6a5a38]",
    no: "bg-[#f8eeee] text-clay",
    info: "bg-[#eceaf3] text-navy",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${map[kind]}`}>
      {children}
    </span>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ErrorText } from "../components/Ui";
import { Pin, PinOff } from "lucide-react";

type Question = {
  id: string;
  type: string;
  text: string;
  hint?: string;
  options?: string[];
  min?: number;
  max?: number;
  unit?: string;
  minSelect?: number;
  maxSelect?: number;
  allowUnlimited?: boolean;
  left?: string;
  right?: string;
  section: string;
};

type Section = { id: string; title: string; epigraph: string; source: string; questionIds: string[] };
type Rec = { value: any; is_important?: boolean };

export default function Survey() {
  const { refresh } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [answers, setAnswers] = useState<Record<string, Rec>>({});
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [total, setTotal] = useState(12);

  useEffect(() => {
    api<{ questions: Question[]; sections: Section[]; answers: Record<string, Rec>; completed: number; total: number }>("/api/survey").then((d) => {
      setQuestions(d.questions);
      setSections(d.sections);
      setAnswers(d.answers || {});
      setCompleted(d.completed);
      setTotal(d.total);
    });
  }, []);

  const qmap = useMemo(() => Object.fromEntries(questions.map((q) => [q.id, q])), [questions]);
  const section = sections[step];
  const sectionQuestions = (section?.questionIds || []).map((id) => qmap[id]).filter(Boolean);
  const pct = total ? Math.round((completed / total) * 100) : 0;

  const setRec = (id: string, patch: Partial<Rec>) => {
    setAnswers((prev) => ({ ...prev, [id]: { value: prev[id]?.value ?? null, is_important: prev[id]?.is_important, ...patch } }));
  };

  const save = async (submit = false) => {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const r = await api<any>("/api/survey", { method: "PUT", body: JSON.stringify({ answers, submit }) });
      setCompleted(r.completed);
      setTotal(r.total);
      setAnswers(r.answers);
      setFieldErrors({});
      await refresh();
      setInfo(submit ? "🎉 12 道核心问卷已完成！以后每期活动你都可以直接一键报名，无需重复填写。" : "已暂存，随时可以回来继续。");
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.data?.errors) setFieldErrors(err.data.errors);
        if (err.data?.answers) setAnswers(err.data.answers);
        if (err.data?.completed != null) setCompleted(err.data.completed);
      } else setError("保存失败");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="eyebrow">CONCISE MATCHING SURVEY</div>
      <h1 className="serif mt-1 text-4xl">12 题核心匹配问卷</h1>
      <p className="mt-2 text-stone">
        只需约 2 分钟完成，一次填写长期复用。把你特别在意的题目点亮「设为重要」，AI 算法在计算契合度时会自动为你提高 1.8 倍权重。
      </p>
      <div className="mt-5">
        <div className="mb-1 flex justify-between text-xs text-stone">
          <span>已完成 {completed} / {total}</span>
          <span>{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={completed} aria-valuemax={total}>
          <div className="h-full bg-pine transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="mt-6 flex gap-2 overflow-auto pb-2">
        {sections.map((s, i) => (
          <button
            key={s.id}
            className={`rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap ${i === step ? "bg-pine text-white" : "bg-white text-stone"}`}
            onClick={() => setStep(i)}
          >
            {i + 1}. {s.title}
          </button>
        ))}
      </div>

      {section && (
        <div className="mt-6">
          <blockquote className="serif text-xl text-ink">
            {section.epigraph}
            <span className="mt-1 block text-sm text-gold">{section.source}</span>
          </blockquote>
        </div>
      )}

      <div className="mt-6 space-y-6">
        {sectionQuestions.map((q, idx) => (
          <article key={q.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-medium">
                <span className="mr-2 text-gold">{String(idx + 1 + sections.slice(0, step).reduce((n, s) => n + s.questionIds.length, 0)).padStart(2, "0")}</span>
                {q.text}
              </h2>
              <button
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${answers[q.id]?.is_important ? "bg-[#f3ecdc] text-[#6a5a38]" : "bg-paper text-stone"}`}
                onClick={() => setRec(q.id, { is_important: !answers[q.id]?.is_important })}
                type="button"
              >
                {answers[q.id]?.is_important ? <Pin size={14} /> : <PinOff size={14} />}
                {answers[q.id]?.is_important ? "重要加权" : "设为重要"}
              </button>
            </div>
            {q.hint ? <p className="mt-1 text-xs text-stone">{q.hint}</p> : null}
            <div className="mt-4">
              <QuestionInput q={q} rec={answers[q.id]} onChange={(value) => setRec(q.id, { value })} />
            </div>
            {fieldErrors[q.id] ? <p className="mt-2 text-xs text-clay">{fieldErrors[q.id]}</p> : null}
          </article>
        ))}
      </div>

      <ErrorText>{error}</ErrorText>
      {info ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#e7efe6] px-4 py-3 text-sm text-pine-deep">
          <span>{info}</span>
          {completed >= total ? (
            <Link to="/app" className="btn btn-primary py-1.5 px-4 text-xs">
              去报名活动 →
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        {step > 0 && (
          <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>
            上一段
          </button>
        )}
        <button className="btn btn-ghost" disabled={busy} onClick={() => save(false)}>
          暂存
        </button>
        {step < sections.length - 1 ? (
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={async () => {
              await save(false);
              setStep(step + 1);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            保存并下一段
          </button>
        ) : (
          <button className="btn btn-primary" disabled={busy} onClick={() => save(true)}>
            提交全部问卷
          </button>
        )}
      </div>
    </div>
  );
}

function QuestionInput({ q, rec, onChange }: { q: Question; rec?: Rec; onChange: (v: any) => void }) {
  const value = rec?.value;
  if (q.type === "single") {
    return (
      <div className="flex flex-col gap-2">
        {q.options!.map((opt) => (
          <label key={opt} className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 ${value === opt ? "border-pine bg-[#e7efe6]" : "border-line bg-white"}`}>
            <input type="radio" name={q.id} checked={value === opt} onChange={() => onChange(opt)} />
            <span>{opt}</span>
          </label>
        ))}
      </div>
    );
  }
  if (q.type === "multi") {
    const selected: string[] = Array.isArray(value) ? value : [];
    const toggle = (opt: string) => {
      if (selected.includes(opt)) onChange(selected.filter((x) => x !== opt));
      else if (selected.length < (q.maxSelect || 99)) onChange([...selected, opt]);
    };
    return (
      <div>
        <p className="mb-2 text-xs text-stone">
          请选择 {q.minSelect}–{q.maxSelect} 项，已选 {selected.length} 项
        </p>
        <div className="flex flex-wrap gap-2">
          {q.options!.map((opt) => {
            const on = selected.includes(opt);
            return (
              <button
                type="button"
                key={opt}
                onClick={() => toggle(opt)}
                className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-pine bg-[#e7efe6] text-pine-deep" : "border-line bg-white"}`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  if (q.type === "likert") {
    return (
      <div>
        <div className="mb-2 flex justify-between text-xs text-stone">
          <span>{q.left}</span>
          <span>{q.right}</span>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button
              type="button"
              key={n}
              onClick={() => onChange(n)}
              className={`rounded-2xl border py-3 text-sm ${value === n ? "border-pine bg-pine text-white" : "border-line bg-white"}`}
              aria-label={`${n}，1 表示${q.left}，7 表示${q.right}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (q.type === "number") {
    return (
      <div className="flex items-center gap-3">
        <input
          type="number"
          min={q.min}
          max={q.max}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        />
        <span className="text-sm text-stone">{q.unit}</span>
      </div>
    );
  }
  if (q.type === "range") {
    const v = value || { min: q.min, max: q.max, unlimited: false };
    return (
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(v.unlimited)} onChange={(e) => onChange({ ...v, unlimited: e.target.checked })} />
          不限
        </label>
        {!v.unlimited && (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              最小
              <input type="number" min={q.min} max={q.max} value={v.min ?? q.min} onChange={(e) => onChange({ ...v, min: Number(e.target.value) })} />
            </label>
            <label className="text-sm">
              最大
              <input type="number" min={q.min} max={q.max} value={v.max ?? q.max} onChange={(e) => onChange({ ...v, max: Number(e.target.value) })} />
            </label>
          </div>
        )}
      </div>
    );
  }
  return null;
}

import { useState } from "react";
import { api, ApiError } from "../lib/api";
import { ErrorText, Field } from "../components/Ui";

const REASONS = ["骚扰或不当言行", "虚假资料或冒充身份", "疑似诈骗或索要财物", "其他安全顾虑"];

export default function Feedback() {
  const [content, setContent] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const [detail, setDetail] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="mx-auto max-w-xl space-y-10">
      <section>
        <div className="eyebrow">FEEDBACK</div>
        <h1 className="serif mt-1 text-4xl">反馈意见</h1>
        <p className="mt-2 text-stone">关于问卷、场次或体验，都可以写给我们。这不是紧急求助通道。</p>
        <form
          className="mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const r = await api<{ message: string }>("/api/me/feedback", { method: "POST", body: JSON.stringify({ content }) });
              setMsg(r.message);
              setContent("");
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "提交失败");
            }
          }}
        >
          <Field label="你的意见">
            <textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} required />
          </Field>
          <ErrorText>{error}</ErrorText>
          {msg ? <p className="text-sm text-pine-deep">{msg}</p> : null}
          <button className="btn btn-primary">提交反馈</button>
        </form>
      </section>

      <section>
        <div className="eyebrow">REPORT</div>
        <h2 className="serif text-3xl">举报与安全</h2>
        <p className="mt-2 text-stone">若有人让你感到不适、不安全，或存在欺诈，请在这里告诉组织者。第一次见面请选择公共场所。</p>
        <form
          className="mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const r = await api<{ message: string }>("/api/sessions/reports", {
                method: "POST",
                body: JSON.stringify({ reason, detail }),
              });
              setMsg(r.message);
              setDetail("");
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "提交失败");
            }
          }}
        >
          <Field label="原因">
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="说明">
            <textarea rows={4} value={detail} onChange={(e) => setDetail(e.target.value)} />
          </Field>
          <button className="btn btn-clay">提交举报</button>
        </form>
      </section>
    </div>
  );
}

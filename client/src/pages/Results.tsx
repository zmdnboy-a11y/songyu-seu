import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { formatShanghai } from "../lib/time";
import { StatusPill } from "../components/Ui";
import { Mail, MailOpen, ShieldAlert } from "lucide-react";

type Result = {
  id: number;
  sessionId: number;
  sessionTitle: string;
  publishedAt: string;
  status: "matched" | "unmatched";
  statusLabel: string;
  score: number | null;
  reasonText: string;
  topics: string[];
  cautions: string[];
  partner: null | {
    nickname: string;
    major: string;
    grade: string;
    campus: string;
    contactType: string;
    contactValue: string;
  };
};

const CONTACT_LABEL: Record<string, string> = {
  wechat: "微信",
  qq: "QQ",
  phone: "手机",
  email: "邮箱",
  other: "其他",
};

export default function Results() {
  const [results, setResults] = useState<Result[]>([]);
  useEffect(() => {
    api<{ results: Result[] }>("/api/results").then((d) => setResults(d.results));
  }, []);
  return (
    <div>
      <div className="eyebrow">LETTERS</div>
      <h1 className="serif mt-1 text-4xl">结果信</h1>
      <p className="mt-2 text-stone">只对你本人可见。没有公开榜单，也不会展示未匹配者的资料。</p>
      <div className="mt-6 space-y-4">
        {results.map((r) => (
          <Link key={r.id} to={`/app/results/${r.sessionId}`} className="card flex items-start gap-4 p-5 hover:bg-white">
            {r.status === "matched" ? <MailOpen className="mt-1 text-pine" /> : <Mail className="mt-1 text-stone" />}
            <div className="min-w-0 flex-1">
              <div className="font-medium">{r.sessionTitle}</div>
              <div className="mt-1 flex flex-wrap gap-2">
                <StatusPill kind={r.status === "matched" ? "ok" : "wait"}>{r.statusLabel}</StatusPill>
                {r.score != null ? <StatusPill kind="info">匹配指数 {r.score}</StatusPill> : null}
              </div>
              <p className="mt-2 text-xs text-stone">{formatShanghai(r.publishedAt)}</p>
            </div>
          </Link>
        ))}
        {!results.length ? <p className="text-stone">还没有揭晓过的信件。报名并等待揭晓后，会显示在这里。</p> : null}
      </div>
    </div>
  );
}

export function ResultLetter() {
  const { sessionId } = useParams();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    api<{ result: Result }>(`/api/results/${sessionId}`)
      .then((d) => setResult(d.result))
      .catch((e) => setError(e.message));
  }, [sessionId]);

  if (error) return <p className="text-clay">{error}</p>;
  if (!result) return <p className="text-stone">正在打开信件…</p>;

  const ok = result.status === "matched";

  return (
    <article className="mx-auto max-w-2xl">
      <div className="eyebrow">A LETTER FOR YOU</div>
      <h1 className="serif mt-2 text-4xl">{result.sessionTitle}</h1>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusPill kind={ok ? "ok" : "wait"}>{ok ? "匹配成功" : "本场未匹配成功"}</StatusPill>
        {ok && result.score != null ? <StatusPill kind="info">匹配指数 {result.score} / 100</StatusPill> : null}
      </div>
      <p className="mt-2 text-xs text-stone">{formatShanghai(result.publishedAt)}</p>

      <div className="card mt-8 p-6 sm:p-8">
        {ok && result.partner ? (
          <div className="border-b border-line pb-5">
            <div className="serif text-3xl text-ink">{result.partner.nickname}</div>
            <p className="mt-2 text-stone">
              {result.partner.major} · {result.partner.grade} · {result.partner.campus}
            </p>
          </div>
        ) : (
          <p className="serif text-2xl leading-relaxed text-ink">这一场没有遇见合适的人。这不是对你的评价，下一封信也值得等待。</p>
        )}

        <section className="mt-6">
          <h2 className="eyebrow">匹配说明</h2>
          <p className="mt-3 leading-relaxed text-ink">{result.reasonText}</p>
        </section>

        {result.topics?.length ? (
          <section className="mt-6">
            <h2 className="eyebrow">推荐话题</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-stone">
              {result.topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {result.cautions?.length ? (
          <section className="mt-6">
            <h2 className="eyebrow">需要留意</h2>
            <ul className="mt-3 space-y-2">
              {result.cautions.map((t) => (
                <li key={t} className="flex gap-2 text-stone">
                  <ShieldAlert className="mt-0.5 shrink-0 text-gold" size={16} />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {ok && result.partner ? (
          <section className="mt-6 rounded-2xl bg-[#e7efe6] p-4">
            <h2 className="eyebrow">联系方式</h2>
            <p className="mt-2 text-ink">
              {CONTACT_LABEL[result.partner.contactType] || "联系方式"}：{result.partner.contactValue}
            </p>
            <p className="mt-2 text-sm text-stone">请自行联系。若决定见面，请选择公共场所，并把行程告诉信任的朋友。</p>
          </section>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/app/results" className="btn btn-ghost">
          返回信件列表
        </Link>
        {ok ? (
          <button className="btn btn-ghost text-clay" onClick={() => setReportOpen(true)}>
            举报这位对象
          </button>
        ) : null}
      </div>
      {reportOpen ? <ReportForm sessionId={result.sessionId} onClose={() => setReportOpen(false)} /> : null}
    </article>
  );
}

function ReportForm({ sessionId, onClose }: { sessionId: number; onClose: () => void }) {
  const [reason, setReason] = useState("骚扰或不当言行");
  const [detail, setDetail] = useState("");
  const [msg, setMsg] = useState("");
  const reasons = ["骚扰或不当言行", "虚假资料或冒充身份", "疑似诈骗或索要财物", "其他安全顾虑"];
  return (
    <div className="card mt-6 p-5">
      <h3 className="font-medium">提交举报</h3>
      <select className="mt-3" value={reason} onChange={(e) => setReason(e.target.value)}>
        {reasons.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      <textarea className="mt-3" rows={4} placeholder="补充你希望组织者知道的情况" value={detail} onChange={(e) => setDetail(e.target.value)} />
      {msg ? <p className="mt-2 text-sm text-pine-deep">{msg}</p> : null}
      <div className="mt-3 flex gap-3">
        <button className="btn btn-ghost" onClick={onClose}>
          取消
        </button>
        <button
          className="btn btn-clay"
          onClick={async () => {
            const r = await api<{ message: string }>("/api/sessions/reports", {
              method: "POST",
              body: JSON.stringify({ sessionId, reason, detail }),
            });
            setMsg(r.message);
          }}
        >
          提交举报
        </button>
      </div>
    </div>
  );
}

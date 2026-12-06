import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Heart, Mail, MailOpen, ShieldAlert, Sparkles, X } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { formatShanghai } from "../lib/time";
import { ErrorText, StatusPill } from "../components/Ui";
import { ProfileCardView, PublicProfileData } from "../components/ProfileCard";

type Result = {
  id: number;
  sessionId: number;
  sessionTitle: string;
  publishedAt: string;
  status: "matched" | "unmatched";
  roundStatus?: "pending" | "confirmed" | "declined" | "unmatched" | "pool_matched";
  myDecision?: "pending" | "accepted" | "rejected" | "none";
  contactUnlocked?: boolean;
  inPool?: boolean;
  statusLabel: string;
  score: number | null;
  reasonText: string;
  topics: string[];
  cautions: string[];
  partner: null | PublicProfileData;
};

export default function Results() {
  const [results, setResults] = useState<Result[]>([]);
  useEffect(() => {
    api<{ results: Result[] }>("/api/results").then((d) => setResults(d.results));
  }, []);

  return (
    <div>
      <div className="eyebrow">ROUND 1 & LETTERS</div>
      <h1 className="serif mt-1 text-4xl">匹配结果与确认信</h1>
      <p className="mt-2 text-stone">
        第一轮匹配成功后，双方可先查看对方主页并确认是否同意；双方同意立即解锁微信号，选择「不太合适」或未命中则自动进入「公共心动互选池」。
      </p>
      <div className="mt-6 space-y-4">
        {results.map((r) => (
          <Link key={r.id} to={`/app/results/${r.sessionId}`} className="card flex items-start gap-4 p-5 hover:bg-white">
            {r.status === "matched" ? <MailOpen className="mt-1 text-pine" /> : <Mail className="mt-1 text-gold" />}
            <div className="min-w-0 flex-1">
              <div className="font-medium">{r.sessionTitle}</div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <StatusPill
                  kind={
                    r.contactUnlocked
                      ? "ok"
                      : r.roundStatus === "pending"
                        ? "wait"
                        : "info"
                  }
                >
                  {r.statusLabel}
                </StatusPill>
                {r.score != null ? <StatusPill kind="info">AI 契合指数 {r.score}</StatusPill> : null}
              </div>
              <p className="mt-2 text-xs text-stone">{formatShanghai(r.publishedAt)}</p>
            </div>
          </Link>
        ))}
        {!results.length ? (
          <div className="card p-6 text-stone">
            还没有已发布结果的场次。报名活动并等待组织者发布第一轮匹配后，结果会第一时间出现在这里。
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ResultLetter() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const load = () => {
    api<{ result: Result }>(`/api/results/${sessionId}`)
      .then((d) => setResult(d.result))
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const respondRound1 = async (decision: "accept" | "reject") => {
    if (decision === "reject") {
      const okConfirm = window.confirm("确认选择「不太合适」吗？选择后本轮配对将礼貌解除，你和对方都会自动进入本场「公共心动互选池」自由寻找新对象。");
      if (!okConfirm) return;
    }
    setBusy(true);
    setError("");
    setActionMsg("");
    try {
      const r = await api<{ message: string; enteredPool: boolean; result: Result }>(`/api/results/${sessionId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setResult(r.result);
      setActionMsg(r.message);
      if (r.enteredPool) {
        setTimeout(() => navigate(`/app/pool?sessionId=${sessionId}`), 1100);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "提交确认失败");
    } finally {
      setBusy(false);
    }
  };

  if (error && !result) return <ErrorText>{error}</ErrorText>;
  if (!result) return <p className="text-stone">正在打开信件…</p>;

  const hasPartner = result.status === "matched" && Boolean(result.partner);
  const isPending = result.roundStatus === "pending";

  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <div>
        <div className="eyebrow">A LETTER FOR YOU</div>
        <h1 className="serif mt-2 text-4xl">{result.sessionTitle}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <StatusPill kind={result.contactUnlocked ? "ok" : isPending ? "wait" : "info"}>
            {result.statusLabel}
          </StatusPill>
          {result.score != null ? <StatusPill kind="info">契合指数 {result.score} / 100</StatusPill> : null}
        </div>
        <p className="mt-2 text-xs text-stone">{formatShanghai(result.publishedAt)}</p>
      </div>

      <ErrorText>{error}</ErrorText>
      {actionMsg ? (
        <div className="rounded-2xl bg-[#e7efe6] px-4 py-3 text-sm font-medium text-pine-deep">{actionMsg}</div>
      ) : null}

      <div className="card p-6 sm:p-8 space-y-6">
        {hasPartner && result.partner ? (
          <>
            {/* 对方的实时个人主页卡片（未双向确认前不显示微信号） */}
            <ProfileCardView
              profile={result.partner}
              compatibilityScore={result.score}
              showContact={Boolean(result.contactUnlocked)}
            />

            {/* 第一轮双向确认操作面板 */}
            {isPending ? (
              <div className="rounded-2xl border border-gold/40 bg-[#fbf6ea] p-5 space-y-3">
                <div className="font-medium text-ink">
                  {result.myDecision === "accepted"
                    ? "✓ 你已确认同意，正在等待对方回应"
                    : "第一轮双向确认：觉得这位同学还可以认识一下吗？"}
                </div>
                <p className="text-xs leading-relaxed text-stone">
                  保护双方隐私：此时暂不公开微信号。<strong>当你们双方都点击「同意匹配」后，微信号将立即在此处解锁</strong>；如果你觉得不太合适选择「否」，系统会自动将你转入本场「公共心动互选池」自由浏览并互选其他同学。
                </p>
                {result.myDecision !== "accepted" ? (
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => respondRound1("accept")}
                      className="btn btn-primary"
                    >
                      <Heart size={16} />
                      同意匹配 · 期待解锁微信号
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => respondRound1("reject")}
                      className="btn btn-ghost text-clay"
                    >
                      <X size={16} />
                      不太合适（选择否，进入心动互选池）
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-pine-deep">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Check size={15} /> 已送出你的同意意向，请耐心等待对方确认（若临时改变主意也可转入互选池）
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => respondRound1("reject")}
                      className="underline text-stone hover:text-clay"
                    >
                      撤回并转入互选池
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </>
        ) : (
          <div className="space-y-4">
            <h2 className="serif text-2xl leading-relaxed text-ink">
              本场「公共心动互选池」已为你敞开
            </h2>
            <p className="leading-relaxed text-stone">{result.reasonText}</p>
            <div className="pt-2">
              <Link to={`/app/pool?sessionId=${result.sessionId}`} className="btn btn-primary">
                <Sparkles size={17} />
                立即进入本场「公共心动互选池」 →
              </Link>
            </div>
          </div>
        )}

        {hasPartner ? (
          <section className="border-t border-line pt-5">
            <h2 className="eyebrow">AI 匹配手记</h2>
            <p className="mt-2 leading-relaxed text-ink">{result.reasonText}</p>
          </section>
        ) : null}

        {result.topics?.length ? (
          <section className="border-t border-line pt-5">
            <h2 className="eyebrow">推荐破冰话题</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone">
              {result.topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {result.cautions?.length ? (
          <section className="border-t border-line pt-5">
            <h2 className="eyebrow">温馨提示</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {result.cautions.map((t) => (
                <li key={t} className="flex gap-2 text-stone">
                  <ShieldAlert className="mt-0.5 shrink-0 text-gold" size={16} />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/app/results" className="btn btn-ghost">
          返回信件列表
        </Link>
        <Link to={`/app/pool?sessionId=${result.sessionId}`} className="btn btn-ghost">
          查看本场心动互选池
        </Link>
        {hasPartner ? (
          <button className="btn btn-ghost text-clay" onClick={() => setReportOpen(true)}>
            举报这位对象
          </button>
        ) : null}
      </div>
      {reportOpen ? <ReportForm sessionId={result.sessionId} targetUserId={result.partner?.id} onClose={() => setReportOpen(false)} /> : null}
    </article>
  );
}

function ReportForm({
  sessionId,
  targetUserId,
  onClose,
}: {
  sessionId: number;
  targetUserId?: number;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("骚扰或不当言行");
  const [detail, setDetail] = useState("");
  const [msg, setMsg] = useState("");
  const reasons = ["骚扰或不当言行", "虚假资料或冒充身份", "疑似诈骗或索要财物", "其他安全顾虑"];
  return (
    <div className="card p-5">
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
              body: JSON.stringify({ sessionId, targetUserId, reason, detail }),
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

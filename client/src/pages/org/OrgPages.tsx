import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../../lib/api";
import { ErrorText, Field, Modal, StatusPill } from "../../components/Ui";
import { formatShanghai, fromDatetimeLocal, toDatetimeLocal } from "../../lib/time";
import { useAuth } from "../../lib/auth";

type Session = {
  id: number;
  title: string;
  description: string;
  signupOpensAt: string;
  signupClosesAt: string;
  revealStartsAt: string;
  revealEndsAt?: string | null;
  status: string;
  signupCount: number;
  maxParticipants?: number | null;
};

export function OrgHome() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");

  const load = () =>
    api<{ sessions: Session[] }>("/api/org/sessions")
      .then((d) => setSessions(d.sessions))
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  if (user && user.role !== "organizer") {
    return <p className="text-clay">这一页只有组织者可以进入。</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">ORGANIZER</div>
          <h1 className="serif mt-1 text-4xl">组织者后台</h1>
          <p className="mt-2 text-stone">创建或关闭场次，查看报名人数，手动揭晓，处理举报。这里不会展开未匹配者的问卷或联系方式。</p>
        </div>
        <div className="flex gap-2">
          <Link to="/app/org/reports" className="btn btn-ghost">
            处理举报
          </Link>
          <Link to="/app/org/new" className="btn btn-primary">
            新建场次
          </Link>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mt-8 space-y-3">
        {sessions.map((s) => (
          <Link key={s.id} to={`/app/org/sessions/${s.id}`} className="card block p-5 hover:bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium">{s.title}</div>
              <StatusPill kind={s.status === "open" ? "ok" : s.status === "published" ? "info" : s.status === "cancelled" ? "no" : "wait"}>
                {s.status === "open" ? "报名中" : s.status === "closed" ? "已截止，待揭晓" : s.status === "published" ? "已揭晓" : s.status === "cancelled" ? "已取消" : s.status}
              </StatusPill>
            </div>
            <p className="mt-2 text-sm text-stone">已报名 {s.signupCount} 人 · 截止 {formatShanghai(s.signupClosesAt)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function OrgSessionForm() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [opens, setOpens] = useState(toDatetimeLocal(new Date().toISOString()));
  const [closes, setCloses] = useState("");
  const [reveal, setReveal] = useState("");
  const [max, setMax] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="serif text-3xl">新建场次</h1>
      <p className="mt-2 text-sm text-stone">时间按上海时间填写。</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          try {
            const r = await api<{ session: Session }>("/api/org/sessions", {
              method: "POST",
              body: JSON.stringify({
                title,
                description,
                signupOpensAt: fromDatetimeLocal(opens),
                signupClosesAt: fromDatetimeLocal(closes),
                revealStartsAt: fromDatetimeLocal(reveal),
                revealEndsAt: fromDatetimeLocal(reveal),
                maxParticipants: max ? Number(max) : null,
              }),
            });
            navigate(`/app/org/sessions/${r.session.id}`);
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "创建失败");
          }
        }}
      >
        <Field label="标题">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <Field label="说明">
          <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="报名开始（上海时间）">
          <input type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} required />
        </Field>
        <Field label="报名截止（上海时间）">
          <input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} required />
        </Field>
        <Field label="揭晓时间（上海时间）">
          <input type="datetime-local" value={reveal} onChange={(e) => setReveal(e.target.value)} required />
        </Field>
        <Field label="人数上限（可选）">
          <input type="number" min={2} value={max} onChange={(e) => setMax(e.target.value)} />
        </Field>
        <ErrorText>{error}</ErrorText>
        <button className="btn btn-primary">创建</button>
      </form>
    </div>
  );
}

export function OrgSessionDetail() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [info, setInfo] = useState("");

  const load = () =>
    api(`/api/org/sessions/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, [id]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <p className="text-stone">加载中…</p>;
  const s = data.session as Session;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/app/org" className="text-sm text-stone">
          ← 返回列表
        </Link>
        <h1 className="serif mt-2 text-3xl">{s.title}</h1>
        <p className="mt-2 text-stone">{s.description}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <StatusPill kind={s.status === "published" ? "info" : s.status === "open" ? "ok" : "wait"}>
            {s.status === "open" ? "报名中" : s.status === "closed" ? "已截止，待揭晓" : s.status === "published" ? "已揭晓" : s.status}
          </StatusPill>
        </div>
        <p className="mt-3 text-sm text-stone">
          报名 {formatShanghai(s.signupOpensAt)} 至 {formatShanghai(s.signupClosesAt)}
          <br />
          揭晓 {formatShanghai(s.revealStartsAt)}
        </p>
      </div>

      <div className="card p-5">
        <h2 className="font-medium">报名概览</h2>
        <p className="mt-2 text-stone">当前有效报名 {data.signupCount} 人。下列仅显示昵称、年级、校区与专业介绍，不含问卷答案或联系方式。</p>
        <ul className="mt-4 divide-y divide-line">
          {data.signups?.map((u: any, i: number) => (
            <li key={i} className="flex justify-between py-2 text-sm">
              <span>{u.nickname}</span>
              <span className="text-stone">
                {u.major} · {u.grade} · {u.campus}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {data.overview ? (
        <div className="card p-5">
          <h2 className="font-medium">本场结果概览</h2>
          <p className="mt-2 text-stone">
            成功配对 {data.overview.pairCount} 对，未匹上 {data.overview.unmatchedCount} 人。
          </p>
          <ul className="mt-4 space-y-2">
            {data.overview.pairs?.map((p: any, i: number) => (
              <li key={i} className="text-sm">
                {p.nicknames?.join(" 与 ")} · 匹配指数 {p.score}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="card p-5">
          <h2 className="font-medium">揭晓匹配</h2>
          <p className="mt-2 text-sm text-stone">可以等到揭晓时间自动运算，也可以现在手动触发。触发后会立即向报名者公布结果信，不可重复运算。</p>
          {s.status !== "published" && s.status !== "cancelled" ? (
            <button className="btn btn-primary mt-4" onClick={() => setConfirm(true)}>
              立即匹配并揭晓
            </button>
          ) : null}
        </div>
      )}

      {s.status !== "published" && s.status !== "cancelled" ? (
        <button
          className="btn btn-ghost text-clay"
          onClick={async () => {
            if (!window.confirm("确认取消本场？已报名的人将不会收到结果。")) return;
            await api(`/api/org/sessions/${s.id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
            load();
          }}
        >
          取消本场
        </button>
      ) : null}

      {info ? <p className="text-sm text-pine-deep">{info}</p> : null}

      <Modal
        open={confirm}
        title="现在揭晓本场？"
        eyebrow="MATCH"
        onClose={() => setConfirm(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
              再等等
            </button>
            <button
              className="btn btn-primary"
              onClick={async () => {
                try {
                  const r = await api<{ message: string; pairCount: number; unmatchedCount: number }>(`/api/org/sessions/${s.id}/match`, { method: "POST" });
                  setInfo(`${r.message} 成功 ${r.pairCount} 对，未匹上 ${r.unmatchedCount} 人。`);
                  setConfirm(false);
                  load();
                } catch (e) {
                  setError(e instanceof ApiError ? e.message : "匹配失败");
                  setConfirm(false);
                }
              }}
            >
              确认揭晓
            </button>
          </>
        }
      >
        <p>系统将按硬过滤与问卷评分进行批量匹配，不保证每人都有结果。揭晓后不能再跑一次。</p>
      </Modal>
    </div>
  );
}

export function OrgReports() {
  const [reports, setReports] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const load = () => api<{ reports: any[] }>("/api/org/reports").then((d) => setReports(d.reports));
  useEffect(() => {
    load();
  }, []);
  return (
    <div>
      <Link to="/app/org" className="text-sm text-stone">
        ← 返回后台
      </Link>
      <h1 className="serif mt-2 text-3xl">举报处理</h1>
      <div className="mt-6 space-y-3">
        {reports.map((r) => (
          <article key={r.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium">{r.reason}</div>
              <StatusPill kind={r.status === "open" ? "wait" : "ok"}>{r.status === "open" ? "待处理" : r.status}</StatusPill>
            </div>
            <p className="mt-2 text-sm text-stone">
              举报人 {r.reporterNickname}
              {r.targetNickname ? ` · 对象 ${r.targetNickname}` : ""} · {formatShanghai(r.createdAt)}
            </p>
            <p className="mt-2 text-sm">{r.detail || "无补充说明"}</p>
            {r.status === "open" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <input placeholder="处理备注" value={note} onChange={(e) => setNote(e.target.value)} />
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    await api(`/api/org/reports/${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "handled", note }) });
                    load();
                  }}
                >
                  标记已处理
                </button>
                {r.targetUserId ? (
                  <button
                    className="btn btn-clay"
                    onClick={async () => {
                      if (!window.confirm("确认限制该账号登录？")) return;
                      await api(`/api/org/reports/${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "handled", ban: true, note }) });
                      load();
                    }}
                  >
                    处理并限制账号
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-xs text-stone">{r.note}</p>
            )}
          </article>
        ))}
        {!reports.length ? <p className="text-stone">暂无举报。</p> : null}
      </div>
    </div>
  );
}

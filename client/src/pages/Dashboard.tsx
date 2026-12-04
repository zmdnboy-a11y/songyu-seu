import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Countdown, ErrorText, Modal, StatusPill } from "../components/Ui";
import { formatShanghai } from "../lib/time";

type Session = {
  id: number;
  title: string;
  description: string;
  signupClosesAt: string;
  revealStartsAt: string;
  status: string;
  signupCount: number;
  joined: boolean;
  maxParticipants?: number | null;
};

export default function Dashboard() {
  const { user, survey, refresh } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [announcements, setAnnouncements] = useState<{ id: number; title: string; body: string }[]>([]);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [s, a] = await Promise.all([
      api<{ sessions: Session[] }>("/api/sessions"),
      api<{ announcements: any[] }>("/api/sessions/announcements"),
    ]);
    setSessions(s.sessions);
    setAnnouncements(a.announcements);
  };

  useEffect(() => {
    load().catch((e) => setError(e.message));
    if (!sessionStorage.getItem("songyu-notice-seen")) setNotice(true);
  }, []);

  const current = sessions.find((s) => s.status === "open" || s.status === "closed") || sessions[0];

  const act = async (session: Session, join: boolean) => {
    setBusy(true);
    setError("");
    try {
      await api(`/api/sessions/${session.id}/${join ? "join" : "leave"}`, { method: "POST" });
      await load();
      setConfirm(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "操作失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="eyebrow">HOME</div>
        <h1 className="serif mt-1 text-4xl">你好，{user?.nickname}</h1>
        <p className="mt-2 text-stone">填完问卷，再决定要不要参加下一场。结果只对你本人可见。</p>
      </div>

      {current && (current.status === "open" || current.status === "closed") ? (
        <Countdown to={current.status === "open" ? current.signupClosesAt : current.revealStartsAt} label={current.status === "open" ? "SIGNUP CLOSES" : "REVEAL"} />
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <div className="eyebrow">问卷</div>
          <h2 className="mt-2 serif text-2xl">{survey?.complete ? "已经填完" : `已完成 ${survey?.completed ?? 0} / ${survey?.total ?? 30}`}</h2>
          <p className="mt-2 text-sm text-stone">{survey?.complete ? "如想法有变，仍可回去修改。" : "完成全部 30 题后才能报名。"}</p>
          <Link to="/app/survey" className="btn btn-primary mt-4">
            {survey?.complete ? "查看或修改" : "继续填写"}
          </Link>
        </div>
        <div className="card p-5">
          <div className="eyebrow">本场</div>
          {current ? (
            <>
              <h2 className="mt-2 serif text-2xl">{current.title}</h2>
              <p className="mt-2 text-sm text-stone">
                {current.status === "open" ? "报名中" : current.status === "closed" ? "已截止，待揭晓" : current.status === "published" ? "已揭晓" : current.status}
                · 已有 {current.signupCount} 人报名
              </p>
              <p className="mt-1 text-xs text-stone">截止 {formatShanghai(current.signupClosesAt)}</p>
              {current.status === "open" ? (
                <button
                  className={`btn mt-4 ${current.joined ? "btn-ghost" : "btn-primary"}`}
                  onClick={() => (current.joined ? act(current, false) : setConfirm(current))}
                >
                  {current.joined ? "退出本场" : "参加本场"}
                </button>
              ) : current.status === "published" ? (
                <Link to={`/app/results/${current.id}`} className="btn btn-primary mt-4">
                  查看结果信
                </Link>
              ) : (
                <StatusPill kind="wait">等待揭晓</StatusPill>
              )}
            </>
          ) : (
            <p className="mt-2 text-stone">暂时没有开放的场次。</p>
          )}
        </div>
        <div className="card p-5">
          <div className="eyebrow">安全</div>
          <h2 className="mt-2 serif text-2xl">见面请去公共场所</h2>
          <p className="mt-2 text-sm text-stone">把行程告诉信任的朋友。不舒服可以结束，也可以举报。</p>
          <Link to="/app/feedback" className="btn btn-ghost mt-4">
            反馈或举报
          </Link>
        </div>
      </div>

      <ErrorText>{error}</ErrorText>

      <section>
        <h2 className="serif text-2xl">全部场次</h2>
        <div className="mt-4 space-y-3">
          {sessions.map((s) => (
            <div key={s.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-medium">{s.title}</div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <StatusPill kind={s.status === "open" ? "ok" : s.status === "published" ? "info" : s.status === "closed" ? "wait" : "no"}>
                    {s.status === "open" ? "报名中" : s.status === "closed" ? "已截止，待揭晓" : s.status === "published" ? "已揭晓" : s.status}
                  </StatusPill>
                  {s.joined ? <StatusPill kind="ok">已报名</StatusPill> : <StatusPill kind="info">未报名</StatusPill>}
                </div>
                <p className="mt-2 text-sm text-stone">{s.description}</p>
                <p className="mt-1 text-xs text-stone">
                  报名截止 {formatShanghai(s.signupClosesAt)} · 揭晓 {formatShanghai(s.revealStartsAt)}
                </p>
              </div>
              <div className="shrink-0">
                {s.status === "open" && (
                  <button className={`btn ${s.joined ? "btn-ghost" : "btn-primary"}`} onClick={() => (s.joined ? act(s, false) : setConfirm(s))}>
                    {s.joined ? "退出" : "报名"}
                  </button>
                )}
                {s.status === "published" && (
                  <Link to={`/app/results/${s.id}`} className="btn btn-primary">
                    拆信
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={notice}
        title={announcements[0]?.title || "欢迎来到松遇"}
        eyebrow="NOTICE"
        onClose={() => {
          sessionStorage.setItem("songyu-notice-seen", "1");
          setNotice(false);
        }}
        footer={
          <button
            className="btn btn-primary"
            onClick={() => {
              sessionStorage.setItem("songyu-notice-seen", "1");
              setNotice(false);
            }}
          >
            我知道了
          </button>
        }
      >
        <p className="whitespace-pre-wrap">{announcements[0]?.body || "请先完成问卷，再决定是否报名。本站非官方，免费开放。"}</p>
      </Modal>

      <Modal
        open={Boolean(confirm)}
        title="确认参加这一场？"
        eyebrow="SESSION"
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>
              再看看
            </button>
            <button className="btn btn-primary" disabled={busy} onClick={() => confirm && act(confirm, true)}>
              确认报名
            </button>
          </>
        }
      >
        <p>确认后，你会进入本场名单。在报名截止前，仍可以退出。匹配不保证成功；揭晓后结果只对你可见。</p>
        {!survey?.complete ? <p className="text-clay">你的问卷尚未完成，可能无法报名。</p> : null}
      </Modal>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PenLine, Sparkles } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Countdown, ErrorText, Field, Modal, StatusPill } from "../components/Ui";
import { UserAvatar } from "../components/ProfileCard";
import { formatShanghai } from "../lib/time";

type Session = {
  id: number;
  title: string;
  description: string;
  signupClosesAt: string;
  revealStartsAt: string;
  status: string;
  signupCount: number;
  poolCount?: number;
  joined: boolean;
  avoidNote?: string;
  inPool?: boolean;
  maxParticipants?: number | null;
};

export default function Dashboard() {
  const { user, survey } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [announcements, setAnnouncements] = useState<{ id: number; title: string; body: string }[]>([]);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Session | null>(null);
  const [avoidNote, setAvoidNote] = useState("");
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
      await api(`/api/sessions/${session.id}/${join ? "join" : "leave"}`, {
        method: "POST",
        body: join ? JSON.stringify({ avoidNote }) : undefined,
      });
      await load();
      setConfirm(null);
      setAvoidNote("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "操作失败");
    } finally {
      setBusy(false);
    }
  };

  const hasRichProfile = Boolean(user?.bio?.trim() || (user?.photos && user.photos.length > 0) || user?.contact_value?.trim());

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar avatarUrl={user?.avatarUrl} nickname={user?.nickname} size="lg" />
          <div>
            <div className="eyebrow">SONGYU 2.0 · CAMPUS MATCH</div>
            <h1 className="serif mt-1 text-3xl sm:text-4xl">你好，{user?.nickname}</h1>
            <p className="mt-1 text-sm text-stone">
              个人主页与问卷长期保留，每期新活动只需一键报名；支持第一轮双向确认与公共心动互选池。
            </p>
          </div>
        </div>
        <Link to="/app/profile" className="btn btn-ghost py-2 text-xs">
          <PenLine size={15} />
          编辑我的展示主页
        </Link>
      </div>

      {current && (current.status === "open" || current.status === "closed") ? (
        <Countdown
          to={current.status === "open" ? current.signupClosesAt : current.revealStartsAt}
          label={current.status === "open" ? "距离本期报名截止" : "距离第一轮匹配揭晓"}
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {/* 卡片1：个人主页与12题问卷状态 */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="eyebrow">STEP 1 · 建档复用</div>
            <h2 className="mt-2 serif text-2xl">
              {survey?.complete ? "档案与问卷已就绪" : `问卷已完成 ${survey?.completed ?? 0} / ${survey?.total ?? 12}`}
            </h2>
            <p className="mt-2 text-sm text-stone">
              {survey?.complete
                ? hasRichProfile
                  ? "你的个人主页与 12 题问卷均已完善，随时可一键报名任何场次。"
                  : "问卷已完成！建议在「我的主页」补充几句自我介绍、照片与微信号，提升互选成功率。"
                : "完成 12 道核心问卷（约 2 分钟）后即可一键报名参加活动。"}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={survey?.complete ? "/app/profile" : "/app/survey"} className="btn btn-primary text-sm">
              {survey?.complete ? (hasRichProfile ? "修改个人主页" : "补充主页与微信") : "去完成 12 题问卷"}
            </Link>
            {survey?.complete ? (
              <Link to="/app/survey" className="btn btn-ghost text-sm">
                改问卷
              </Link>
            ) : null}
          </div>
        </div>

        {/* 卡片2：本期活动一键报名 */}
        <div className="card p-5 flex flex-col justify-between">
          {current ? (
            <>
              <div>
                <div className="eyebrow">STEP 2 · 本期活动</div>
                <h2 className="mt-2 serif text-2xl">{current.title}</h2>
                <p className="mt-2 text-sm text-stone">
                  {current.status === "open"
                    ? "火热报名中"
                    : current.status === "closed"
                      ? "报名已截止，等待揭晓"
                      : current.status === "published"
                        ? "第一轮已发布 · 互选进行中"
                        : current.status}
                  · 已报名 {current.signupCount} 人
                </p>
                <p className="mt-1 text-xs text-stone">截止 {formatShanghai(current.signupClosesAt)}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {current.status === "open" ? (
                  <button
                    className={`btn ${current.joined ? "btn-ghost" : "btn-primary"}`}
                    onClick={() => {
                      if (current.joined) act(current, false);
                      else {
                        setAvoidNote(current.avoidNote || "");
                        setConfirm(current);
                      }
                    }}
                  >
                    {current.joined ? "已报名（点击可退出）" : "一键报名本场"}
                  </button>
                ) : current.status === "published" ? (
                  <>
                    <Link to={`/app/results/${current.id}`} className="btn btn-primary text-sm">
                      第一轮结果确认
                    </Link>
                    <Link to={`/app/pool?sessionId=${current.id}`} className="btn btn-ghost text-sm">
                      心动互选池
                    </Link>
                  </>
                ) : (
                  <StatusPill kind="wait">等待第一轮揭晓</StatusPill>
                )}
              </div>
            </>
          ) : (
            <p className="mt-2 text-stone">暂时没有开放的场次。</p>
          )}
        </div>

        {/* 卡片3：心动互选池快捷入口 */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="eyebrow">STEP 3 · 心动互选池</div>
            <h2 className="mt-2 serif text-2xl">两轮制不留遗憾</h2>
            <p className="mt-2 text-sm text-stone">
              第一轮匹配先看主页确认是否同意；若未配上或选择「不太合适」，自动进入公共互选池，点击头像看主页、双向心动秒解锁微信号！
            </p>
          </div>
          <Link to="/app/pool" className="btn btn-ghost mt-4 text-sm">
            <Sparkles size={16} />
            进入心动互选池
          </Link>
        </div>
      </div>

      <ErrorText>{error}</ErrorText>

      <section>
        <h2 className="serif text-2xl">全部活动场次</h2>
        <div className="mt-4 space-y-3">
          {sessions.map((s) => (
            <div key={s.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-medium">{s.title}</div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <StatusPill kind={s.status === "open" ? "ok" : s.status === "published" ? "info" : s.status === "closed" ? "wait" : "no"}>
                    {s.status === "open"
                      ? "报名中"
                      : s.status === "closed"
                        ? "已截止，待揭晓"
                        : s.status === "published"
                          ? "第一轮已发布 · 互选池开放"
                          : s.status}
                  </StatusPill>
                  {s.joined ? <StatusPill kind="ok">已报名</StatusPill> : <StatusPill kind="info">未报名</StatusPill>}
                  {s.status === "published" && s.poolCount ? (
                    <StatusPill kind="wait">互选池 {s.poolCount} 人在线</StatusPill>
                  ) : null}
                </div>
                <p className="mt-2 text-sm text-stone">{s.description}</p>
                <p className="mt-1 text-xs text-stone">
                  报名截止 {formatShanghai(s.signupClosesAt)} · 第一轮发布 {formatShanghai(s.revealStartsAt)}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {s.status === "open" && (
                  <button
                    className={`btn ${s.joined ? "btn-ghost" : "btn-primary"}`}
                    onClick={() => {
                      if (s.joined) act(s, false);
                      else {
                        setAvoidNote(s.avoidNote || "");
                        setConfirm(s);
                      }
                    }}
                  >
                    {s.joined ? "退出" : "一键报名"}
                  </button>
                )}
                {s.status === "published" && s.joined && (
                  <>
                    <Link to={`/app/results/${s.id}`} className="btn btn-primary">
                      查看结果
                    </Link>
                    <Link to={`/app/pool?sessionId=${s.id}`} className="btn btn-ghost">
                      互选池
                    </Link>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={notice}
        title={announcements[0]?.title || "欢迎来到松遇 2.0"}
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
        <p className="whitespace-pre-wrap">{announcements[0]?.body || "一次建档长期有效，欢迎参加本期活动。"}</p>
      </Modal>

      <Modal
        open={Boolean(confirm)}
        title={`报名「${confirm?.title || ""}」`}
        eyebrow="ONE-CLICK SIGNUP"
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>
              再看看
            </button>
            <button className="btn btn-primary" disabled={busy || !survey?.complete} onClick={() => confirm && act(confirm, true)}>
              {busy ? "报名中…" : "确认一键报名"}
            </button>
          </>
        }
      >
        <p className="text-sm">
          系统将自动使用你在「我的主页」填写的实时资料与 12 题核心问卷参与 AI 匹配，无需重复上传个人信息。
        </p>
        <Field
          label="本期熟人避嫌备注（选填）"
          hint="例如输入「同专业」或某位认识同学的昵称（逗号分隔），AI 将在第一轮自动为你避开"
        >
          <input
            placeholder="可留空，如：同专业, 某某"
            maxLength={100}
            value={avoidNote}
            onChange={(e) => setAvoidNote(e.target.value)}
          />
        </Field>
        {!survey?.complete ? (
          <p className="text-clay text-sm">
            你尚未完成 12 道核心问卷，请先 <Link to="/app/survey" className="underline">点此完成问卷</Link> 再报名。
          </p>
        ) : null}
      </Modal>
    </div>
  );
}

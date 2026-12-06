import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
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
  poolCount?: number;
  maxParticipants?: number | null;
};

function OrgGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user && user.role !== "organizer") {
    return <p className="text-clay">这一页只有组织者可以进入。普通参与者看不到他人报名数据。</p>;
  }
  return <>{children}</>;
}

function OrgNav() {
  return (
    <div className="mt-4 flex flex-wrap gap-2 text-sm">
      <Link to="/app/org" className="btn btn-ghost py-1.5">
        场次管理
      </Link>
      <Link to="/app/org/registrations" className="btn btn-ghost py-1.5">
        报名数据
      </Link>
      <Link to="/app/org/usage" className="btn btn-ghost py-1.5">
        AI 用量
      </Link>
      <Link to="/app/org/reports" className="btn btn-ghost py-1.5">
        举报处理
      </Link>
      <Link to="/app/org/new" className="btn btn-primary py-1.5">
        新建一期活动
      </Link>
    </div>
  );
}

export function OrgHome() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState("");

  const load = () =>
    Promise.all([
      api<{ sessions: Session[] }>("/api/org/sessions"),
      api("/api/org/stats"),
    ])
      .then(([s, st]) => {
        setSessions(s.sessions);
        setStats(st);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  return (
    <OrgGate>
      <div>
        <div className="eyebrow">ORGANIZER · 松遇 2.0</div>
        <h1 className="serif mt-1 text-4xl">活动与 AI 匹配后台</h1>
        <p className="mt-2 text-stone">定期发布一周 CP 场次、一键运行第一轮 AI 匹配、管理公共心动互选池流转与接口用量。</p>
        <OrgNav />
        <ErrorText>{error}</ErrorText>

        {stats ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["注册同学", stats.counts.users, "人"],
              ["有效报名", stats.counts.activeSignups, "人次"],
              ["报名中活动", stats.counts.openSessions, "场"],
              ["累计促成配对", stats.counts.matchedPairs, "对"],
            ].map(([label, value, unit]) => (
              <div key={String(label)} className="card p-4">
                <div className="text-xs text-stone">{label}</div>
                <div className="serif mt-1 text-3xl">
                  {value}
                  <span className="ml-1 text-sm text-stone">{unit}</span>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {stats?.ai ? (
          <div className="card mt-4 p-4 text-sm text-stone">
            <span className="font-medium text-ink">AI 引擎状态：</span>
            {stats.ai.enabled ? `已就绪（${stats.ai.providerLabel || stats.ai.provider} · ${stats.ai.model}）` : "关闭（未配置密钥）"}
            <span className="mx-2">·</span>
            {stats.ai.note}
          </div>
        ) : null}

        <div className="mt-8 space-y-3">
          {sessions.map((s) => (
            <Link key={s.id} to={`/app/org/sessions/${s.id}`} className="card block p-5 hover:bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">{s.title}</div>
                <div className="flex gap-2">
                  <StatusPill kind={s.status === "open" ? "ok" : s.status === "published" ? "info" : s.status === "cancelled" ? "no" : "wait"}>
                    {s.status === "open"
                      ? "报名中"
                      : s.status === "closed"
                        ? "已截止，待揭晓"
                        : s.status === "published"
                          ? "第一轮已发布 · 互选进行中"
                          : s.status === "cancelled"
                            ? "已取消"
                            : s.status}
                  </StatusPill>
                  {s.status === "published" && s.poolCount ? (
                    <StatusPill kind="wait">互选池 {s.poolCount} 人</StatusPill>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-sm text-stone">已报名 {s.signupCount} 人 · 截止 {formatShanghai(s.signupClosesAt)}</p>
            </Link>
          ))}
        </div>
      </div>
    </OrgGate>
  );
}

export function OrgRegistrations() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [campus, setCampus] = useState(searchParams.get("campus") || "");
  const [grade, setGrade] = useState(searchParams.get("grade") || "");
  const [survey, setSurvey] = useState(searchParams.get("survey") || "");
  const [sessionId, setSessionId] = useState(searchParams.get("sessionId") || "");

  const load = () => {
    const params = new URLSearchParams();
    if (sessionId) params.set("sessionId", sessionId);
    if (q.trim()) params.set("q", q.trim());
    if (campus) params.set("campus", campus);
    if (grade) params.set("grade", grade);
    if (survey) params.set("survey", survey);
    setSearchParams(params, { replace: true });
    return api(`/api/org/registrations?${params.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    api<{ sessions: Session[] }>("/api/org/sessions").then((d) => setSessions(d.sessions)).catch(() => {});
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <OrgGate>
      <div>
        <Link to="/app/org" className="text-sm text-stone">
          ← 返回后台
        </Link>
        <h1 className="serif mt-2 text-3xl">报名数据</h1>
        <p className="mt-2 text-sm text-stone">{data?.note || "仅组织者可见。不含微信号、邮箱与问卷答案。"}</p>
        <OrgNav />
        <ErrorText>{error}</ErrorText>

        <form
          className="card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <Field label="搜索昵称 / 专业 / MBTI / 场次">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="关键词" />
          </Field>
          <Field label="场次">
            <select value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
              <option value="">全部场次</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="校区">
            <select value={campus} onChange={(e) => setCampus(e.target.value)}>
              <option value="">全部校区</option>
              {["九龙湖", "四牌楼", "丁家桥", "多个校区往返"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="年级">
            <input value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="如：本科三年级" />
          </Field>
          <Field label="问卷状态">
            <select value={survey} onChange={(e) => setSurvey(e.target.value)}>
              <option value="">全部</option>
              <option value="complete">已完成</option>
              <option value="incomplete">未完成</option>
            </select>
          </Field>
          <div className="flex items-end">
            <button className="btn btn-primary" type="submit">
              筛选
            </button>
          </div>
        </form>

        {data?.counts ? (
          <div className="mt-4 flex flex-wrap gap-3 text-sm text-stone">
            <span>共 {data.counts.total} 人</span>
            <span>· 问卷已完成 {data.counts.surveyComplete}</span>
            <span>· 未完成 {data.counts.surveyIncomplete}</span>
          </div>
        ) : null}

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-stone">
              <tr>
                <th className="px-2 py-2 font-medium">昵称</th>
                <th className="px-2 py-2 font-medium">场次</th>
                <th className="px-2 py-2 font-medium">年级 / 校区</th>
                <th className="px-2 py-2 font-medium">专业 / MBTI</th>
                <th className="px-2 py-2 font-medium">12题问卷</th>
                <th className="px-2 py-2 font-medium">报名时间</th>
              </tr>
            </thead>
            <tbody>
              {data?.registrations?.map((r: any, i: number) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-2 py-2">{r.nickname}</td>
                  <td className="px-2 py-2">
                    <Link to={`/app/org/sessions/${r.sessionId}`} className="text-pine-deep">
                      {r.sessionTitle}
                    </Link>
                  </td>
                  <td className="px-2 py-2 text-stone">
                    {r.grade} · {r.campus}
                  </td>
                  <td className="px-2 py-2">
                    {r.major} {r.mbti ? `(${r.mbti})` : ""}
                  </td>
                  <td className="px-2 py-2">
                    <StatusPill kind={r.surveyComplete ? "ok" : "wait"}>{r.surveyLabel}</StatusPill>
                  </td>
                  <td className="px-2 py-2 text-stone">{formatShanghai(r.joinedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data?.registrations?.length ? <p className="mt-4 text-stone">暂无符合条件的报名。</p> : null}
        </div>
      </div>
    </OrgGate>
  );
}

export function OrgUsage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/org/usage")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <OrgGate>
      <div>
        <Link to="/app/org" className="text-sm text-stone">
          ← 返回后台
        </Link>
        <h1 className="serif mt-2 text-3xl">AI 接口用量</h1>
        <p className="mt-2 text-sm text-stone">支持 DeepSeek / Kimi / 豆包 / 通义千问等国产大模型，记录每次调用的 token 与费用估算。</p>
        <OrgNav />
        <ErrorText>{error}</ErrorText>

        {data?.ai ? (
          <div className="card mt-6 p-4 text-sm">
            <div className="font-medium">
              当前状态：{data.ai.enabled ? `已配置（${data.ai.providerLabel || data.ai.provider} · ${data.ai.model}）` : "未配置 / 关闭"}
            </div>
            <p className="mt-1 text-stone">{data.ai.note}</p>
            <p className="mt-2 text-xs text-stone">{data.costNote}</p>
          </div>
        ) : null}

        {data?.totals ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-4">
              <div className="text-xs text-stone">调用次数</div>
              <div className="serif text-3xl">{data.totals.calls}</div>
              <div className="text-xs text-stone">成功 {data.totals.success} · 失败 {data.totals.failed}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-stone">Token 合计</div>
              <div className="serif text-3xl">{data.totals.totalTokens}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-stone">估算费用 (USD)</div>
              <div className="serif text-3xl">${Number(data.totals.estimatedCostUsd || 0).toFixed(4)}</div>
            </div>
          </div>
        ) : null}

        <div className="card mt-6 p-5">
          <h2 className="font-medium">调用明细</h2>
          {!data?.calls?.length ? (
            <p className="mt-3 text-stone">暂无调用记录。配置 DEEPSEEK_API_KEY（或 KIMI_API_KEY / DOUBAO_API_KEY）并运行 AI 匹配后会显示在这里。</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {data.calls.map((c: any) => (
                <li key={c.id} className="rounded-2xl border border-line px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{c.model || "未知模型"}</span>
                    <StatusPill kind={c.success ? "ok" : "no"}>{c.statusLabel}</StatusPill>
                  </div>
                  <p className="mt-1 text-stone">
                    {formatShanghai(c.createdAt)}
                    {c.sessionTitle ? ` · ${c.sessionTitle}` : ""} · {c.purpose}
                  </p>
                  <p className="mt-1 text-stone">
                    输入 {c.promptTokens} / 输出 {c.completionTokens} token · 估算 ${Number(c.estimatedCostUsd || 0).toFixed(6)}
                  </p>
                  {!c.success && c.errorMessage ? <p className="mt-1 text-clay">{c.errorMessage}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </OrgGate>
  );
}

export function OrgSessionForm() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("东南集市 · 第27期一周CP");
  const [description, setDescription] = useState(
    "完善个人主页与 12 题问卷即可一键报名！第一轮 AI 匹配发布后双方确认即解锁微信号；未匹配或选择「不太合适」自动进入公共心动互选池。",
  );
  const [opens, setOpens] = useState(toDatetimeLocal(new Date().toISOString()));
  const [closes, setCloses] = useState("");
  const [reveal, setReveal] = useState("");
  const [max, setMax] = useState("");
  const [error, setError] = useState("");

  return (
    <OrgGate>
      <div className="mx-auto max-w-xl">
        <h1 className="serif text-3xl">新建一期活动</h1>
        <p className="mt-2 text-sm text-stone">时间按上海时间填写。到达揭晓时间将自动运行第一轮匹配并开启公共心动互选池。</p>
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
                  maxParticipants: max ? Number(max) : null,
                }),
              });
              navigate(`/app/org/sessions/${r.session.id}`);
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "创建失败");
            }
          }}
        >
          <Field label="活动标题">
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <Field label="活动说明">
            <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <Field label="报名开始">
            <input type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} required />
          </Field>
          <Field label="报名截止">
            <input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} required />
          </Field>
          <Field label="第一轮揭晓 & 互选池开启时间">
            <input type="datetime-local" value={reveal} onChange={(e) => setReveal(e.target.value)} required />
          </Field>
          <Field label="人数上限（可选）" hint="留空表示不限制">
            <input type="number" min={2} value={max} onChange={(e) => setMax(e.target.value)} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <button className="btn btn-primary" type="submit">
            创建活动场次
          </button>
        </form>
      </div>
    </OrgGate>
  );
}

export function OrgSessionDetail() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [info, setInfo] = useState("");
  const [mode, setMode] = useState<"deterministic" | "ai_assisted">("ai_assisted");
  const [filter, setFilter] = useState("");

  const load = () =>
    api<any>(`/api/org/sessions/${id}`)
      .then((d) => {
        setData(d);
        if (!d?.aiStatus?.enabled) setMode("deterministic");
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const filteredSignups = useMemo(() => {
    const list = data?.signups || [];
    const q = filter.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u: any) => [u.nickname, u.major, u.grade, u.campus, u.mbti].join(" ").toLowerCase().includes(q));
  }, [data, filter]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <p className="text-stone">加载中…</p>;
  const s = data.session as Session;
  const aiEnabled = Boolean(data.aiStatus?.enabled);

  return (
    <OrgGate>
      <div className="space-y-6">
        <div>
          <Link to="/app/org" className="text-sm text-stone">
            ← 返回列表
          </Link>
          <h1 className="serif mt-2 text-3xl">{s.title}</h1>
          <p className="mt-2 text-stone">{s.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusPill kind={s.status === "published" ? "info" : s.status === "open" ? "ok" : "wait"}>
              {s.status === "open"
                ? "报名中"
                : s.status === "closed"
                  ? "已截止，待揭晓"
                  : s.status === "published"
                    ? "第一轮已发布 · 心动互选进行中"
                    : s.status}
            </StatusPill>
          </div>
          <p className="mt-3 text-sm text-stone">
            报名 {formatShanghai(s.signupOpensAt)} 至 {formatShanghai(s.signupClosesAt)}
            <br />
            第一轮揭晓 {formatShanghai(s.revealStartsAt)}
          </p>
          <OrgNav />
        </div>

        {data.overview ? (
          <div className="card p-5 space-y-4">
            <h2 className="font-medium">本场两轮制实时概览</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
              <div className="rounded-2xl bg-paper p-3.5">
                <div className="text-xs text-stone">第一轮 AI 配对</div>
                <div className="serif mt-1 text-2xl">{data.overview.pairCount} 对</div>
                <div className="mt-1 text-xs text-stone">
                  已双向确认 {data.overview.confirmedPairCount ?? 0} 对 · 待确认 {data.overview.pendingPairCount ?? 0} 对
                </div>
              </div>
              <div className="rounded-2xl bg-paper p-3.5">
                <div className="text-xs text-stone">第一轮未命中直入池</div>
                <div className="serif mt-1 text-2xl">{data.overview.unmatchedCount} 人</div>
              </div>
              <div className="rounded-2xl bg-paper p-3.5">
                <div className="text-xs text-stone">当前公共互选池在线</div>
                <div className="serif mt-1 text-2xl">{data.overview.inPoolActiveCount ?? 0} 人</div>
              </div>
              <div className="rounded-2xl bg-[#e7efe6] p-3.5">
                <div className="text-xs text-pine-deep">互选池新达成 CP</div>
                <div className="serif mt-1 text-2xl text-pine-deep">{data.overview.poolMatchedPairCount ?? 0} 对</div>
              </div>
            </div>

            {data.overview.pendingPairCount > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/30 bg-[#fbf6ea] p-4 text-sm">
                <span className="text-stone">
                  当前还有 {data.overview.pendingPairCount} 对第一轮配对尚未完成双向确认。若已临近互选截止，可一键将未确认同学释放进入公共互选池：
                </span>
                <button
                  type="button"
                  className="btn btn-ghost py-1.5 text-xs"
                  onClick={async () => {
                    if (!window.confirm("确认截止第一轮确认，并将尚未完成双向确认的同学全部转入公共心动互选池吗？")) return;
                    const r = await api<{ message: string }>(`/api/org/sessions/${s.id}/close-round1`, { method: "POST" });
                    setInfo(r.message);
                    load();
                  }}
                >
                  截止第一轮 · 未确认者转入互选池
                </button>
              </div>
            ) : null}

            <ul className="divide-y divide-line pt-2">
              {data.overview.pairs?.map((p: any, i: number) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    {p.nicknames?.join(" × ")} · 契合指数 {p.score}
                  </span>
                  <StatusPill
                    kind={
                      p.pairStatus === "confirmed"
                        ? "ok"
                        : p.pairStatus === "pending"
                          ? "wait"
                          : "info"
                    }
                  >
                    {p.pairStatus === "confirmed"
                      ? "双方已同意解锁"
                      : p.pairStatus === "pending"
                        ? "待双向确认"
                        : "已转入心动互选池"}
                  </StatusPill>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="card p-5">
            <h2 className="font-medium">发布第一轮匹配 & 开启公共心动互选池</h2>
            <p className="mt-2 text-sm text-stone">
              触发后：第一轮配对成功的同学将看到对方个人主页并确认是否同意（双方同意后解锁微信号，选否则双双进入互选池）；第一轮未配对成功的同学将直接进入本场「公共心动互选池」。
            </p>
            <fieldset className="mt-4 space-y-2 text-sm">
              <legend className="font-medium text-ink">选择匹配引擎</legend>
              <label className={`flex items-start gap-3 rounded-2xl px-3 py-3 ${aiEnabled ? "bg-white/80" : "bg-[#f3ecdc]/60"}`}>
                <input
                  type="radio"
                  name="match-mode"
                  className="mt-1"
                  checked={mode === "ai_assisted"}
                  onChange={() => setMode("ai_assisted")}
                  disabled={!aiEnabled}
                />
                <span>
                  <span className="font-medium">
                    AI 深度语义辅助 + 全局最大权匹配{aiEnabled ? `（推荐 · ${data.aiStatus?.providerLabel || ""}）` : "（未配置密钥）"}
                  </span>
                  <span className="mt-1 block text-stone">
                    严格执行硬过滤，由国产大模型（DeepSeek / Kimi / 豆包）深度阅读双方个人简介与理想型生成走心推荐信，再经全局最大权图算法求最优配对。
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-2xl bg-white/70 px-3 py-3">
                <input
                  type="radio"
                  name="match-mode"
                  className="mt-1"
                  checked={mode === "deterministic"}
                  onChange={() => setMode("deterministic")}
                />
                <span>
                  <span className="font-medium">全局最大权确定性匹配</span>
                  <span className="mt-1 block text-stone">硬过滤 + 12题加权评分 + 增广路径全局最大权求解。无需消耗 API Token。</span>
                </span>
              </label>
            </fieldset>
            {s.status !== "published" && s.status !== "cancelled" ? (
              <button className="btn btn-primary mt-4" onClick={() => setConfirm(true)}>
                立即运行第一轮匹配并开启互选池
              </button>
            ) : null}
          </div>
        )}

        <div className="card p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-medium">本场报名名单</h2>
              <p className="mt-2 text-stone">
                当前有效报名 {data.signupCount} 人
                {data.signupStats
                  ? ` · 问卷已完成 ${data.signupStats.surveyComplete} · 未完成 ${data.signupStats.surveyIncomplete}`
                  : ""}
              </p>
            </div>
            <input
              className="max-w-xs"
              placeholder="筛选本场报名"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <ul className="mt-4 divide-y divide-line">
            {filteredSignups.map((u: any, i: number) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  {u.nickname} {u.mbti ? <span className="text-xs text-stone">({u.mbti})</span> : null}
                </span>
                <span className="text-stone">
                  {u.major} · {u.grade} · {u.campus}
                </span>
                <StatusPill kind={u.surveyComplete ? "ok" : "wait"}>{u.surveyLabel || (u.surveyComplete ? "问卷已完成" : "问卷未完成")}</StatusPill>
              </li>
            ))}
          </ul>
        </div>

        {info ? <p className="rounded-2xl bg-[#e7efe6] px-4 py-3 text-sm text-pine-deep">{info}</p> : null}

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

        <Modal
          open={confirm}
          title="现在发布第一轮匹配并开启互选池？"
          eyebrow="ROUND 1 MATCH"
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
                    const r = await api<{
                      message: string;
                      pairCount: number;
                      unmatchedCount: number;
                      mode: string;
                    }>(`/api/org/sessions/${s.id}/match`, {
                      method: "POST",
                      body: JSON.stringify({ mode }),
                    });
                    setInfo(`${r.message} 第一轮成对 ${r.pairCount} 对，直接入互选池 ${r.unmatchedCount} 人。`);
                    setConfirm(false);
                    load();
                  } catch (e) {
                    setError(e instanceof ApiError ? e.message : "匹配失败");
                    setConfirm(false);
                  }
                }}
              >
                确认发布
              </button>
            </>
          }
        >
          <p>
            当前选择：<strong>{mode === "ai_assisted" ? "AI 深度语义辅助匹配" : "全局最大权确定性匹配"}</strong>。
            发布后，第一轮成对者将进入双向确认环节，未成对者立即进入本场公共心动互选池。
          </p>
        </Modal>
      </div>
    </OrgGate>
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
    <OrgGate>
      <div>
        <Link to="/app/org" className="text-sm text-stone">
          ← 返回后台
        </Link>
        <h1 className="serif mt-2 text-3xl">处理举报</h1>
        <OrgNav />
        <div className="mt-6 space-y-4">
          {reports.map((r) => (
            <article key={r.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">{r.reason}</div>
                <StatusPill kind={r.status === "open" ? "wait" : "ok"}>{r.status === "open" ? "待处理" : "已处理"}</StatusPill>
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
    </OrgGate>
  );
}

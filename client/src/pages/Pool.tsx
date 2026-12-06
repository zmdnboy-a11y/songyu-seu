import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Heart, LayoutGrid, PenLine, RefreshCw, Shuffle, Sparkles, X } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { ErrorText, Modal, StatusPill } from "../components/Ui";
import { ProfileCardView, PublicProfileData, UserAvatar } from "../components/ProfileCard";

type PoolSessionSummary = {
  id: number;
  title: string;
  revealStartsAt: string;
  activePoolCount: number;
  userStage: "in_pool" | "pool_matched" | "round1_pending" | "round1_confirmed" | "not_in_pool";
};

type Candidate = PublicProfileData & {
  id: number;
  compatibilityScore: number;
  myAction: "like" | "pass" | null;
  myGreeting: string;
  likedMe: boolean;
  theirGreeting: string;
};

type PoolDetail = {
  session: { id: number; title: string };
  inPool: boolean;
  stage: "in_pool" | "pool_matched" | "round1_pending" | "round1_confirmed";
  message?: string;
  mutualMatch: null | {
    matchedAt: string;
    greeting: string;
    partner: PublicProfileData;
  };
  incomingLikes: Candidate[];
  candidates: Candidate[];
  stats?: {
    totalCandidates: number;
    unseenCount: number;
    myLikesCount: number;
    likedMeCount: number;
  };
};

export default function Pool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sessions, setSessions] = useState<PoolSessionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(
    searchParams.get("sessionId") ? Number(searchParams.get("sessionId")) : null,
  );
  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [viewMode, setViewMode] = useState<"swipe" | "grid">("grid");
  const [campusFilter, setCampusFilter] = useState<string>("");
  const [cardIdx, setCardIdx] = useState(0);
  const [greeting, setGreeting] = useState("");
  const [inspectCand, setInspectCand] = useState<Candidate | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSessions = async () => {
    try {
      const d = await api<{ sessions: PoolSessionSummary[] }>("/api/pool/sessions");
      setSessions(d.sessions);
      if (!selectedId && d.sessions.length > 0) {
        const preferred =
          d.sessions.find((s) => s.userStage === "in_pool" || s.userStage === "pool_matched") || d.sessions[0];
        setSelectedId(preferred.id);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "加载活动列表失败");
    }
  };

  const loadPool = async (sid: number) => {
    setError("");
    try {
      const d = await api<PoolDetail>(`/api/pool/${sid}`);
      setPool(d);
      setCardIdx(0);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "加载心动互选池失败");
    }
  };

  useEffect(() => {
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId) {
      setSearchParams({ sessionId: String(selectedId) }, { replace: true });
      loadPool(selectedId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const filteredCandidates = useMemo(() => {
    const all = pool?.candidates || [];
    if (!campusFilter) return all;
    return all.filter((c) => c.campus === campusFilter);
  }, [pool, campusFilter]);

  const swipeDeck = useMemo(() => {
    const unseen = filteredCandidates.filter((c) => !c.myAction);
    return unseen.length > 0 ? unseen : filteredCandidates;
  }, [filteredCandidates]);

  const activeCard = swipeDeck[cardIdx % Math.max(1, swipeDeck.length)] || null;

  const sendChoice = async (target: Candidate, action: "like" | "pass", customGreeting = "") => {
    if (!selectedId) return;
    setBusy(true);
    setError("");
    try {
      const r = await api<{ ok: boolean; mutual: boolean; message: string }>(`/api/pool/${selectedId}/choice`, {
        method: "POST",
        body: JSON.stringify({
          targetUserId: target.id,
          action,
          greeting: action === "like" ? customGreeting.trim() : "",
        }),
      });
      setToast(r.message);
      setGreeting("");
      setInspectCand(null);
      await loadPool(selectedId);
      if (action === "pass") {
        setCardIdx((i) => i + 1);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">MUTUAL CRUSH POOL</div>
          <h1 className="serif mt-1 text-4xl">公共心动互选池</h1>
          <p className="mt-2 text-stone">
            点击任意同学头像即可查看实时个人主页，或切换随机滑卡偶遇；一旦双向心动互选成功，立即向双方公示微信号！
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/profile" className="btn btn-ghost py-2 text-xs">
            <PenLine size={15} />
            实时修改我的展示主页
          </Link>
          {selectedId ? (
            <button type="button" onClick={() => loadPool(selectedId)} className="btn btn-ghost py-2 text-xs">
              <RefreshCw size={15} />
              刷新池内动态
            </button>
          ) : null}
        </div>
      </div>

      {/* 场次切换栏 */}
      {sessions.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className={`rounded-full px-4 py-1.5 text-sm whitespace-nowrap transition ${
                selectedId === s.id ? "bg-pine text-white font-medium" : "bg-white border border-line text-stone"
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>
      ) : (
        <div className="card p-6 text-stone">
          你还没有已发布第一轮结果的报名场次。请先在 <Link to="/app" className="text-pine-deep underline">活动首页</Link> 报名当前开放的活动！
        </div>
      )}

      <ErrorText>{error}</ErrorText>
      {toast ? (
        <div className="rounded-2xl bg-[#e7efe6] px-4 py-3 text-sm font-medium text-pine-deep">{toast}</div>
      ) : null}

      {/* 状态1：在第一轮待确认或已在第一轮锁死 */}
      {pool && !pool.inPool ? (
        <div className="card p-6 sm:p-8 space-y-4">
          <StatusPill kind={pool.stage === "round1_confirmed" ? "ok" : "wait"}>
            {pool.stage === "round1_confirmed" ? "第一轮已完成双向确认" : "第一轮匹配待你确认"}
          </StatusPill>
          <p className="leading-relaxed text-ink">{pool.message}</p>
          <Link to={`/app/results/${pool.session.id}`} className="btn btn-primary">
            前往查看第一轮匹配结果信 →
          </Link>
        </div>
      ) : null}

      {/* 状态2：已在互选池达成双向互选！直接展示对方完整名片与微信号 */}
      {pool?.stage === "pool_matched" && pool.mutualMatch ? (
        <div className="card p-6 sm:p-8 space-y-5 border-pine/40">
          <div className="flex items-center gap-2 text-pine-deep font-semibold">
            <Sparkles size={20} />
            <span>恭喜！你们在本场「公共心动互选池」达成了双向心动互选！</span>
          </div>
          <ProfileCardView
            profile={pool.mutualMatch.partner}
            showContact={true}
            theirGreeting={pool.mutualMatch.greeting}
          />
        </div>
      ) : null}

      {/* 状态3：正在互选池活跃浏览 */}
      {pool?.stage === "in_pool" ? (
        <div className="space-y-6">
          {/* 顶部：谁对我心动了！点击头像立刻回选 */}
          {pool.incomingLikes.length > 0 ? (
            <div className="card border-clay/30 bg-[#fdf7f6] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-clay">
                  💌 有 {pool.incomingLikes.length} 位同学对你发送了心动信号！点击头像查看主页，点击「同意互选」即刻解锁微信号：
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-4">
                {pool.incomingLikes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setInspectCand(c)}
                    className="flex items-center gap-3 rounded-2xl border border-clay/25 bg-white px-3.5 py-2.5 text-left shadow-xs hover:border-clay"
                  >
                    <UserAvatar avatarUrl={c.avatarUrl} nickname={c.nickname} size="md" />
                    <div>
                      <div className="text-sm font-medium text-ink">{c.nickname}</div>
                      <div className="text-xs text-stone">
                        {c.campus} · {c.grade}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 视图切换（头像墙 vs 随机滑卡）与校区筛选 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium ${
                  viewMode === "grid" ? "bg-pine text-white" : "text-stone"
                }`}
              >
                <LayoutGrid size={14} />
                头像广场（点击看主页）
              </button>
              <button
                type="button"
                onClick={() => setViewMode("swipe")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium ${
                  viewMode === "swipe" ? "bg-pine text-white" : "text-stone"
                }`}
              >
                <Shuffle size={14} />
                随机滑卡偶遇
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {["", "九龙湖", "四牌楼", "丁家桥"].map((cp) => (
                <button
                  key={cp || "all"}
                  type="button"
                  onClick={() => setCampusFilter(cp)}
                  className={`rounded-full px-3 py-1 ${
                    campusFilter === cp ? "bg-[#efe8da] font-medium text-ink" : "bg-white text-stone border border-line"
                  }`}
                >
                  {cp || "全部校区"}
                </button>
              ))}
            </div>
          </div>

          {filteredCandidates.length === 0 ? (
            <div className="card p-8 text-center text-stone space-y-3">
              <p className="serif text-2xl text-ink">当前筛选条件下暂无其他待互选同学</p>
              <p className="text-sm">随着第一轮确认陆续结束，选择「不太合适」的同学会持续汇入池中，稍后再来看看吧～</p>
            </div>
          ) : viewMode === "grid" ? (
            /* 模式A：头像网格广场（点击头像弹窗查看完整实时主页） */
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCandidates.map((c) => (
                <article
                  key={c.id}
                  onClick={() => setInspectCand(c)}
                  className="card cursor-pointer p-5 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
                >
                  <div className="flex items-start gap-3.5">
                    <UserAvatar avatarUrl={c.avatarUrl} nickname={c.nickname} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-ink truncate">{c.nickname}</span>
                        {c.mbti ? (
                          <span className="rounded-full bg-[#eceaf3] px-2 py-0.5 text-[11px] text-navy">{c.mbti}</span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-stone truncate">
                        {c.campus} · {c.grade}
                      </p>
                      <p className="text-xs text-stone truncate">{c.major}</p>
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-stone min-h-[2.4rem]">
                    {c.bio?.trim() || c.idealType?.trim() || "点击头像查看 TA 的完整兴趣标签与主页介绍"}
                  </p>

                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                    <span className="text-pine-deep font-medium">契合度 {c.compatibilityScore}%</span>
                    {c.likedMe ? (
                      <span className="rounded-full bg-[#f8eeee] px-2.5 py-0.5 font-medium text-clay">💗 对你心动 · 点此回选</span>
                    ) : c.myAction === "like" ? (
                      <span className="rounded-full bg-[#e7efe6] px-2.5 py-0.5 text-pine-deep">✓ 已发送心动</span>
                    ) : (
                      <span className="text-gold font-medium">查看主页 →</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            /* 模式B：随机大卡滑动偶遇 */
            activeCard && (
              <div className="mx-auto max-w-xl card p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between text-xs text-stone">
                  <span>偶遇卡片 {(cardIdx % swipeDeck.length) + 1} / {swipeDeck.length}</span>
                  <button
                    type="button"
                    onClick={() => setCardIdx((i) => i + 1)}
                    className="text-pine-deep hover:underline"
                  >
                    换一位看看 →
                  </button>
                </div>

                <ProfileCardView
                  profile={activeCard}
                  compatibilityScore={activeCard.compatibilityScore}
                  likedMe={activeCard.likedMe}
                  theirGreeting={activeCard.theirGreeting}
                />

                <div className="border-t border-line pt-4 space-y-3">
                  <input
                    maxLength={40}
                    placeholder="选填：附带一句温和的打招呼留言（最多40字）…"
                    value={greeting}
                    onChange={(e) => setGreeting(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendChoice(activeCard, "pass")}
                      className="btn btn-ghost"
                    >
                      <X size={16} />
                      跳过 / 下一位
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendChoice(activeCard, "like", greeting)}
                      className="btn btn-primary"
                    >
                      <Heart size={16} />
                      {activeCard.likedMe ? "同意互选 · 立即解锁微信" : activeCard.myAction === "like" ? "更新心动留言" : "发送心动"}
                    </button>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      ) : null}

      {/* 点击头像弹出的完整实时个人主页详情 Modal */}
      <Modal
        open={Boolean(inspectCand)}
        title={inspectCand ? `${inspectCand.nickname} 的个人主页` : "个人主页"}
        eyebrow="CAMPUS PROFILE"
        onClose={() => {
          setInspectCand(null);
          setGreeting("");
        }}
      >
        {inspectCand ? (
          <div className="space-y-5">
            <ProfileCardView
              profile={inspectCand}
              compatibilityScore={inspectCand.compatibilityScore}
              likedMe={inspectCand.likedMe}
              theirGreeting={inspectCand.theirGreeting}
            />
            <div className="border-t border-line pt-4 space-y-3">
              <input
                maxLength={40}
                placeholder="选填：给 TA 留一句打招呼的话（如：你也常去李文正自习呀～）"
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => sendChoice(inspectCand, "like", greeting)}
                  className="btn btn-primary flex-1"
                >
                  <Heart size={16} />
                  {inspectCand.likedMe
                    ? "💗 同意互选 · 立即解锁双方微信号"
                    : inspectCand.myAction === "like"
                      ? "✓ 已心动（点击可更新附言）"
                      : "💗 对 TA 心动"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => sendChoice(inspectCand, "pass")}
                  className="btn btn-ghost"
                >
                  暂不考虑
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

import { Link } from "react-router-dom";
import { Disclaimer, Countdown } from "../components/Ui";
import { useAuth } from "../lib/auth";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

function PineLake() {
  return (
    <svg viewBox="0 0 640 360" className="h-auto w-full" role="img" aria-label="九龙湖与松树的装饰插画">
      <rect width="640" height="360" fill="#eef1e6" />
      <path d="M0 220 C 120 180, 220 250, 340 210 C 460 170, 540 230, 640 200 L640 360 L0 360 Z" fill="#c9d4bf" />
      <path d="M0 250 C 160 220, 280 280, 420 240 C 520 214, 580 260, 640 246 L640 360 L0 360 Z" fill="#b7c6b0" />
      <ellipse cx="420" cy="250" rx="180" ry="28" fill="#9aaf96" opacity="0.55" />
      <path d="M120 220 L150 150 L180 220 Z" fill="#3f5740" />
      <path d="M136 170 L164 170 L150 128 Z" fill="#587558" />
      <rect x="147" y="220" width="6" height="22" fill="#5c584f" />
      <path d="M500 200 L540 110 L580 200 Z" fill="#3f5740" />
      <path d="M518 150 L562 150 L540 86 Z" fill="#587558" />
      <rect x="536" y="200" width="8" height="30" fill="#5c584f" />
      <path d="M80 300 C 200 280, 300 320, 420 290" fill="none" stroke="#ad986e" strokeWidth="1.4" opacity="0.7" />
    </svg>
  );
}

export default function Home() {
  const { user, config } = useAuth();
  const [nextReveal, setNextReveal] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api<{ sessions: { status: string; revealStartsAt: string }[] }>("/api/sessions")
      .then((d) => {
        const open = d.sessions.find((s) => s.status === "open" || s.status === "closed");
        setNextReveal(open?.revealStartsAt || null);
      })
      .catch(() => {});
  }, [user]);

  return (
    <div>
      <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <div className="eyebrow mb-3">SOUTHEAST UNIVERSITY · 东南集市 × 松遇 2.0</div>
          <h1 className="serif text-5xl leading-tight font-medium sm:text-6xl">
            松遇
            <span className="mt-2 block text-3xl text-gold sm:text-4xl">东大校园 AI 匹配与心动互选</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-stone">
            一次定制个人主页与 12 题核心问卷，以后每期「一周 CP」一键报名。第一轮 AI 全局最优精配确认，第二轮公共心动互选池自由偶遇，双向心动即刻解锁微信号。
          </p>
          <Disclaimer className="mt-4" />
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? "/app" : "/register"} className="btn btn-primary">
              {user ? "进入活动主页" : "用校园邮箱注册"}
            </Link>
            <Link to="/about" className="btn btn-ghost">
              了解匹配机制
            </Link>
          </div>
        </div>
        <div className="card overflow-hidden">
          <PineLake />
          <div className="px-5 py-4 text-sm text-stone">插画取六朝松与九龙湖的意象，独立校园学生项目，不使用学校官方标识。</div>
        </div>
      </section>

      {user && nextReveal ? (
        <div className="mx-auto max-w-5xl px-4">
          <Countdown to={nextReveal} label="NEXT REVEAL" />
        </div>
      ) : null}

      <section className="mx-auto max-w-5xl px-4 py-16">
        <div className="eyebrow mb-3">HOW IT WORKS · 2.0</div>
        <h2 className="serif text-3xl">四步闭环，让每次活动简单又走心</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [
              "一次建档长期复用",
              "上传头像、生活照、个人简介与 12 道核心问卷。随时实时修改生效，以后每期活动无需重复填表。",
            ],
            [
              "一键报名本期活动",
              "定期开启「一周 CP」或主题专场，支持填写熟人/同专业避嫌备注，截止前随时可自由进出。",
            ],
            [
              "第一轮 AI 精配与确认",
              "结合问卷与个人简介全局最优匹配。先看对方主页点「同意」，双方均同意才解锁微信号。",
            ],
            [
              "公共心动互选池兜底",
              "第一轮未配上或任一方选「不太合适」，自动进入互选池！点击头像看实时主页或滑卡，双向心动秒解锁微信。",
            ],
          ].map(([t, d], i) => (
            <div key={t} className="card p-5">
              <div className="serif text-gold text-2xl">{String(i + 1).padStart(2, "0")}</div>
              <h3 className="mt-2 font-medium">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-16">
        <div className="eyebrow mb-3">FAQ</div>
        <h2 className="serif text-3xl">常见问题说明</h2>
        <div className="mt-8 space-y-4">
          {[
            ["这是东南大学官方的吗？", "不是。松遇由学生团队运营，是独立校园项目，不使用校标或官方名义。"],
            ["每次参加新的一周 CP 都要重新填问卷上传照片吗？", "完全不用！你在「我的主页」上传的头像、生活照、简介和 12 题问卷会永久保存，下期活动点一下「一键报名」即可，且在互选池期间修改资料会实时更新。"],
            ["我的微信号会被公开公示吗？", "绝对不会！第一轮匹配发布时只向对方展示你的个人主页（不含微信号），必须双方都点「同意匹配」，或者在公共心动互选池里双向心动成功，微信号才会仅对你们彼此两人解锁。"],
            ["如果第一轮匹配的对象我觉得不太合适怎么办？", "在第一轮确认页直接点击「不太合适（否）」即可，系统会礼貌解除该配对，并自动把你们转入本场「公共心动互选池」，通过点击头像或随机滑卡挑选真正心仪的对象。"],
            ["线下见面安全吗？", "请把第一次见面放在食堂、图书馆、咖啡馆等人多的公共场所，并把行程告诉信任的朋友。站内随时可提交举报。"],
          ].map(([q, a]) => (
            <details key={q} className="card px-5 py-4">
              <summary className="cursor-pointer font-medium">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-stone">{a}</p>
            </details>
          ))}
        </div>
        {config?.devMode ? (
          <p className="mt-6 text-sm text-stone">
            当前站点处于开发模式。测试邮箱与开发收件箱是开发开关，上线前应关闭并改用真实 SMTP。
          </p>
        ) : null}
      </section>
    </div>
  );
}

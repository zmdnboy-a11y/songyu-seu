import { Link } from "react-router-dom";
import { Disclaimer } from "../components/Ui";
import { useAuth } from "../lib/auth";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Countdown } from "../components/Ui";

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
          <div className="eyebrow mb-3">SOUTHEAST UNIVERSITY · UNOFFICIAL</div>
          <h1 className="serif text-5xl leading-tight font-medium sm:text-6xl">
            松遇
            <span className="mt-2 block text-3xl text-gold sm:text-4xl">东南大学校园匹配</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-stone">
            用学校邮箱进来，认真填一份问卷，报名某一场。到点拆开一封写明白「为什么是你们」的结果信。不做左右滑。
          </p>
          <Disclaimer className="mt-4" />
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? "/app" : "/register"} className="btn btn-primary">
              {user ? "进入主页" : "用校园邮箱注册"}
            </Link>
            <Link to="/about" className="btn btn-ghost">
              先了解一下
            </Link>
          </div>
        </div>
        <div className="card overflow-hidden">
          <PineLake />
          <div className="px-5 py-4 text-sm text-stone">插画取六朝松与九龙湖的意象，不是校标，也没有使用学校官方标识。</div>
        </div>
      </section>

      {user && nextReveal ? (
        <div className="mx-auto max-w-5xl px-4">
          <Countdown to={nextReveal} label="NEXT REVEAL" />
        </div>
      ) : null}

      <section className="mx-auto max-w-5xl px-4 py-16">
        <div className="eyebrow mb-3">HOW IT WORKS</div>
        <h2 className="serif text-3xl">五步，认真遇见一个人</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["用学校邮箱注册", "验证码确认你来自东大。支持 @seu.edu.cn 与校友 @aa.seu.edu.cn。"],
            ["填完 30 道问卷", "可以随时保存，下次继续。重要的题可以标记，供匹配加权。"],
            ["报名某一场", "看清截止与揭晓时间。忙的时候可以不参加，截止前也能退出。"],
            ["统一批量匹配", "不保证每人都有结果。组织者可以开专场，不必只等某一天。"],
            ["拆开结果信", "成功则看到原因、话题、须留意和联系方式；未命中也会收到一封说明。"],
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
        <h2 className="serif text-3xl">先把常见疑问说清楚</h2>
        <div className="mt-8 space-y-4">
          {[
            ["这是东南大学官方的吗？", "不是。松遇由学生团队运营，是独立校园项目，严禁把校标或官方名义用在本站上。"],
            ["谁可以注册？", "持有东南大学学校邮箱的在校生、教师与校友。默认允许 @seu.edu.cn；毕业生常用的校友邮箱 @aa.seu.edu.cn 也已开放，其他后缀可再扩展。"],
            ["一定能匹配成功吗？", "不能保证。每场按问卷和硬条件批量运算，人数、意向或条件对不上时，会有人收不到配对，但会收到说明信。"],
            ["别人能翻看我的资料吗？", "不能。未匹配的资料不可公开浏览。联系方式只在匹配成功后对对象可见；若你没填，则默认展示邮箱。"],
            ["线下见面安全吗？", "请把第一次见面放在人多的公共场所，并把行程告诉信任的朋友。站内提供举报入口。不舒服可以随时离开。"],
            ["要钱吗？", "不要。松遇免费，没有付费墙。"],
          ].map(([q, a]) => (
            <details key={q} className="card px-5 py-4">
              <summary className="cursor-pointer font-medium">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-stone">{a}</p>
            </details>
          ))}
        </div>
        {config?.devMode ? (
          <p className="mt-6 text-sm text-stone">
            当前站点处于开发模式。测试邮箱与开发收件箱是开发开关，上线前应关闭，并改用真实 SMTP。
          </p>
        ) : null}
      </section>
    </div>
  );
}

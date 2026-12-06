import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Home, Mail, ScrollText, UserRound, Shield, LogOut, MessageSquareWarning, Sparkles } from "lucide-react";
import { Logo } from "./Logo";
import { DevBanner, Disclaimer, Modal } from "./Ui";
import { UserAvatar } from "./ProfileCard";
import { useAuth } from "../lib/auth";
import { useState } from "react";

export function PublicLayout() {
  const { config } = useAuth();
  return (
    <div className="paper-bg min-h-screen">
      <DevBanner devMode={config?.devMode} devAllowTestEmails={config?.devAllowTestEmails} />
      <header className="sticky top-0 z-20 border-b border-line/70 bg-[#F6F3EC]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" aria-label="松遇首页">
            <Logo size="sm" />
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/about" className="hidden text-stone sm:inline hover:text-ink">
              关于松遇
            </Link>
            <Link to="/login" className="btn btn-ghost py-2">
              登录
            </Link>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="mt-16 bg-navy text-[#f3eee4]">
        <div className="mx-auto max-w-5xl space-y-4 px-4 py-10">
          <Logo size="sm" />
          <Disclaimer className="text-[#cfc6b6]" />
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#d9d2c4]">
            <Link to="/">首页</Link>
            <Link to="/about">关于松遇</Link>
            <Link to="/terms">用户协议</Link>
            <Link to="/privacy">隐私声明</Link>
            <Link to="/login">登录</Link>
            <Link to="/app/org" className="text-[#cfc6b6] hover:text-[#f3eee4]">
              组织者
            </Link>
          </div>
          <p className="text-xs text-[#9aa0b8]">© {new Date().getFullYear()} 松遇 2.0 · 东南大学学生团队</p>
        </div>
      </footer>
    </div>
  );
}

const nav = [
  { to: "/app", label: "活动首页", icon: Home, end: true },
  { to: "/app/pool", label: "心动互选", icon: Sparkles, end: false },
  { to: "/app/results", label: "结果信", icon: Mail, end: false },
  { to: "/app/survey", label: "12题问卷", icon: ScrollText, end: false },
  { to: "/app/profile", label: "我的主页", icon: UserRound, end: false },
];

export function AppLayout() {
  const { user, config, logout, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [outOpen, setOutOpen] = useState(false);

  if (loading) {
    return <div className="paper-bg flex min-h-screen items-center justify-center text-stone">加载中…</div>;
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    navigate(`/login?next=${next}`, { replace: true });
    return null;
  }

  const items = [
    ...nav,
    ...(user.role === "organizer" ? [{ to: "/app/org", label: "组织者", icon: Shield, end: false }] : []),
    { to: "/app/feedback", label: "反馈", icon: MessageSquareWarning, end: false },
  ];

  return (
    <div className="paper-bg min-h-screen pb-20 md:pb-0">
      <DevBanner devMode={config?.devMode} devAllowTestEmails={config?.devAllowTestEmails} />
      <div className="mx-auto flex max-w-6xl">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line p-5 md:flex">
          <Link to="/app" className="mb-8">
            <Logo size="sm" />
          </Link>
          <nav className="flex flex-1 flex-col gap-1">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm ${isActive ? "bg-[#efe8da] text-ink font-medium" : "text-stone hover:bg-white/60"}`
                }
              >
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <button
            className="mt-4 flex items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm text-stone hover:bg-white/60"
            onClick={() => setOutOpen(true)}
          >
            <LogOut size={18} />
            退出登录
          </button>
          <Link to="/app/profile" className="mt-3 flex items-center gap-3 rounded-2xl bg-white/70 px-3 py-2 hover:bg-white">
            <UserAvatar avatarUrl={user.avatarUrl} nickname={user.nickname} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{user.nickname}</div>
              <div className="truncate text-xs text-stone">{user.role === "organizer" ? "组织者" : user.campus}</div>
            </div>
          </Link>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line/70 bg-[#F6F3EC]/90 px-4 py-3 backdrop-blur md:hidden">
            <Logo size="sm" />
            <Link to="/app/profile" className="flex items-center gap-2 text-sm text-stone">
              <UserAvatar avatarUrl={user.avatarUrl} nickname={user.nickname} size="sm" />
              <span>{user.nickname}</span>
            </Link>
          </header>
          <main className="px-4 py-6 md:px-10 md:py-10">
            <Outlet />
          </main>
          <div className="px-4 pb-8 md:px-10">
            <Disclaimer />
          </div>
        </div>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-[#F6F3EC]/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5 text-xs">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2 ${isActive ? "text-pine-deep font-medium" : "text-stone"}`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <Modal
        open={outOpen}
        title="要退出登录吗？"
        eyebrow="ACCOUNT"
        onClose={() => setOutOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setOutOpen(false)}>
              再想想
            </button>
            <button
              className="btn btn-clay"
              onClick={async () => {
                await logout();
                navigate("/");
              }}
            >
              退出登录
            </button>
          </>
        }
      >
        <p>退出后需要重新用学校邮箱登录。你的个人主页与已保存的问卷会长期保留，下次登录无需重填。</p>
      </Modal>
    </div>
  );
}

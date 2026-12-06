import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { compressImageFile } from "../lib/image";
import { Disclaimer, ErrorText, Field, Modal } from "../components/Ui";
import { Logo } from "../components/Logo";
import { AVATAR_COLOR_LIST, UserAvatar } from "../components/ProfileCard";

const GRADES = [
  "本科一年级", "本科二年级", "本科三年级", "本科四年级", "本科五年级及以上",
  "硕士一年级", "硕士二年级", "硕士三年级及以上",
  "博士一年级", "博士二年级", "博士三年级", "博士四年级", "博士五年级及以上",
  "已毕业（本科）", "已毕业（硕士）", "已毕业（博士）", "不方便透露",
];
const CAMPUSES = ["九龙湖", "四牌楼", "丁家桥", "多个校区往返"];
const MBTIS = [
  "", "INFP", "INFJ", "INTP", "INTJ",
  "ENFP", "ENFJ", "ENTP", "ENTJ",
  "ISFP", "ISFJ", "ISTP", "ISTJ",
  "ESFP", "ESFJ", "ESTP", "ESTJ", "暂不确定",
];

function domainHint(config: ReturnType<typeof useAuth>["config"]) {
  if (!config) return "";
  const main = config.allowedEmailDomains.map((d) => "@" + d).join("、");
  const test =
    config.devAllowTestEmails && config.devTestEmailDomains.length
      ? ` 开发模式也允许：${config.devTestEmailDomains.map((d) => "@" + d).join("、")}（这是开发开关）。`
      : "";
  return `请使用东南大学校园邮箱。当前允许 ${main}。${test}`;
}

export function Login() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [agreeOpen, setAgreeOpen] = useState(false);

  const safeNext = (() => {
    const raw = searchParams.get("next") || "";
    return raw.startsWith("/app") ? raw : "/app";
  })();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!agreed) {
      setError("请先阅读并同意用户协议与隐私声明");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password, agreed: true }) });
      await refresh();
      navigate(safeNext);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "登录失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Logo />
      <h1 className="serif mt-6 text-3xl">欢迎回来</h1>
      <p className="mt-2 text-sm text-stone">用学校邮箱登录。一次完善个人主页，后续每期活动均可一键参加。</p>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <Field label="学校邮箱">
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="密码">
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <label className="flex items-start gap-3 rounded-2xl bg-white/80 px-3 py-3 text-sm">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <span>
            我已阅读并同意
            <button type="button" className="mx-1 text-pine-deep underline" onClick={() => setAgreeOpen(true)}>
              《用户协议》和《隐私声明》
            </button>
          </span>
        </label>
        <ErrorText>{error}</ErrorText>
        <button className="btn btn-primary w-full" disabled={busy || !agreed}>
          {busy ? "登录中…" : "登录"}
        </button>
      </form>
      <div className="mt-5 flex justify-between text-sm">
        <Link to="/forgot" className="text-stone hover:text-ink">
          忘记密码
        </Link>
        <Link to="/register" className="text-pine-deep">
          还没有账号？注册
        </Link>
      </div>
      <Disclaimer className="mt-8" />
      <Modal open={agreeOpen} title="请先阅读" eyebrow="AGREEMENT" onClose={() => setAgreeOpen(false)}>
        <p>
          完整文本见 <Link to="/terms">用户协议</Link> 与 <Link to="/privacy">隐私声明</Link>。要点：年满 18 岁；本站非官方；微信号等联系方式仅在双方均同意确认或心动互选成功后对彼此可见；线下见面请去公共场所。
        </p>
      </Modal>
    </div>
  );
}

export function Register() {
  const { refresh, config } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("pine");
  const [nickname, setNickname] = useState("");
  const [major, setMajor] = useState("");
  const [grade, setGrade] = useState("本科一年级");
  const [campus, setCampus] = useState("九龙湖");
  const [mbti, setMbti] = useState("");
  const [contactValue, setContactValue] = useState("");
  const [bio, setBio] = useState("");
  const [idealType, setIdealType] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const hint = useMemo(() => domainHint(config), [config]);

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 360, 0.8);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "头像读取失败");
    } finally {
      e.target.value = "";
    }
  };

  const sendCode = async () => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const r = await api<{ message: string }>("/api/auth/send-code", {
        method: "POST",
        body: JSON.stringify({ email, purpose: "register" }),
      });
      setInfo(r.message);
      setStep(2);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "发送失败");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== password2) {
      setError("两次密码不一致");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          code,
          password,
          avatarUrl,
          nickname,
          major,
          grade,
          campus,
          mbti,
          bio,
          idealType,
          contactType: "wechat",
          contactValue,
          agreed: true,
        }),
      });
      await refresh();
      navigate("/app/survey");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "注册失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Logo />
      <h1 className="serif mt-6 text-3xl">创建你的松遇个人主页</h1>
      <p className="mt-2 text-sm text-stone">{hint}</p>
      <div className="mt-6 flex gap-2 text-xs text-stone">
        {["验证邮箱", "设置密码", "定制主页名片"].map((t, i) => (
          <span key={t} className={`rounded-full px-3 py-1 ${step === i + 1 ? "bg-pine text-white" : "bg-white"}`}>
            {i + 1}. {t}
          </span>
        ))}
      </div>

      {step === 1 && (
        <form
          className="mt-8 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            sendCode();
          }}
        >
          <Field label="学校邮箱" hint={hint}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <ErrorText>{error}</ErrorText>
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "发送中…" : "发送验证码"}
          </button>
        </form>
      )}

      {step === 2 && (
        <form
          className="mt-8 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (password !== password2) return setError("两次密码不一致");
            setError("");
            setStep(3);
          }}
        >
          {info ? <p className="rounded-2xl bg-[#e7efe6] px-4 py-3 text-sm text-pine-deep">{info}</p> : null}
          {config?.devMode ? (
            <p className="text-sm text-stone">
              开发模式：请到 <Link to="/dev/inbox">开发收件箱</Link> 查看验证码。
            </p>
          ) : null}
          <Field label="6 位验证码">
            <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
          </Field>
          <Field label="密码" hint="至少 8 位，须同时包含字母和数字">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <Field label="确认密码">
            <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} required />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
              上一步
            </button>
            <button className="btn btn-primary flex-1">下一步：设置个人主页</button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="mt-8 space-y-4" onSubmit={submit}>
          <div className="card flex items-center gap-4 p-4">
            <UserAvatar avatarUrl={avatarUrl} nickname={nickname || "松"} size="lg" />
            <div className="space-y-2">
              <label className="btn btn-ghost cursor-pointer py-1.5 px-3 text-xs">
                <Camera size={14} />
                上传头像
                <input type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
              </label>
              <div className="flex items-center gap-1.5">
                {AVATAR_COLOR_LIST.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setAvatarUrl(c.key)}
                    className={`h-5 w-5 rounded-full border-2 ${avatarUrl === c.key ? "border-ink" : "border-transparent"}`}
                    style={{ backgroundColor: c.bg }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="昵称" hint="1–20 字">
              <input value={nickname} onChange={(e) => setNickname(e.target.value)} required maxLength={20} />
            </Field>
            <Field label="专业介绍" hint="如：建筑学 / 电子科学">
              <input value={major} onChange={(e) => setMajor(e.target.value)} required maxLength={20} placeholder="例如：建筑学" />
            </Field>
            <Field label="年级">
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                {GRADES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Field>
            <Field label="主要校区">
              <select value={campus} onChange={(e) => setCampus(e.target.value)}>
                {CAMPUSES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="微信号（推荐填写）" hint="仅双方确认同意或互选成功后才解锁">
              <input value={contactValue} onChange={(e) => setContactValue(e.target.value)} placeholder="留空则默认展示邮箱" />
            </Field>
            <Field label="MBTI（选填）">
              <select value={mbti} onChange={(e) => setMbti(e.target.value)}>
                {MBTIS.map((m) => (
                  <option key={m} value={m}>
                    {m || "暂不选择"}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="一句话自我介绍（选填，随时可在「我的主页」补充生活照与详情）">
            <textarea
              rows={2}
              maxLength={300}
              placeholder="写写你的日常爱好或性格特点，以后参加每期活动都会自动复用这份主页～"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </Field>

          <Field label="希望遇见什么样的同学（选填，供 AI 匹配重点参考）">
            <input
              maxLength={200}
              placeholder="例如：温柔真诚、周末愿意一起散步探店或泡图书馆"
              value={idealType}
              onChange={(e) => setIdealType(e.target.value)}
            />
          </Field>

          <label className="flex items-start gap-3 rounded-2xl bg-white/80 px-3 py-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              我已阅读并同意 <Link to="/terms">《用户协议》</Link> 和 <Link to="/privacy">《隐私声明》</Link>，并确认已年满 18 岁。
            </span>
          </label>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(2)}>
              上一步
            </button>
            <button className="btn btn-primary flex-1" disabled={busy || !agreed}>
              {busy ? "提交中…" : "完成注册并进入 12 题问卷 →"}
            </button>
          </div>
        </form>
      )}
      <p className="mt-6 text-sm">
        已有账号？ <Link to="/login">登录</Link>
      </p>
    </div>
  );
}

export function Forgot() {
  const { config } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ message: string }>("/api/auth/send-code", {
        method: "POST",
        body: JSON.stringify({ email, purpose: "reset" }),
      });
      setInfo(r.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "发送失败");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== password2) return setError("两次密码不一致");
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ email, code, password }) });
      navigate("/login");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "重置失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="serif text-3xl">重置密码</h1>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <Field label="学校邮箱">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <button type="button" className="btn btn-ghost" onClick={send} disabled={busy}>
          发送验证码
        </button>
        {info ? <p className="text-sm text-pine-deep">{info}</p> : null}
        {config?.devMode ? (
          <p className="text-sm text-stone">
            开发模式：请到 <Link to="/dev/inbox">开发收件箱</Link> 查看验证码。
          </p>
        ) : null}
        <Field label="验证码">
          <input value={code} onChange={(e) => setCode(e.target.value)} required maxLength={6} />
        </Field>
        <Field label="新密码" hint="至少 8 位，须同时包含字母和数字">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Field label="确认新密码">
          <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} required />
        </Field>
        <ErrorText>{error}</ErrorText>
        <button className="btn btn-primary w-full" disabled={busy}>
          重置密码
        </button>
      </form>
    </div>
  );
}

export function DevInbox() {
  const { config } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const r = await api<{ messages: any[]; warning: string }>("/api/dev/inbox");
      setMessages(r.messages);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "无法打开收件箱");
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!config?.devMode && !messages.length && error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="rounded-2xl bg-[#151E49] px-4 py-3 text-sm text-[#f6f3ec]">开发开关 · 此页仅在开发模式可用，上线必须关闭。</div>
      <h1 className="serif mt-6 text-3xl">开发收件箱</h1>
      <p className="mt-2 text-sm text-stone">没有配置 SMTP 时，注册、改密、注销的验证码会写到这里。</p>
      <button className="btn btn-ghost mt-4" onClick={load}>
        刷新
      </button>
      <ErrorText>{error}</ErrorText>
      <div className="mt-6 space-y-4">
        {messages.map((m) => (
          <article key={m.id} className="card p-5">
            <div className="text-xs text-stone">{m.created_at}</div>
            <div className="mt-1 font-medium">{m.subject}</div>
            <div className="text-sm text-stone">至 {m.to_email}</div>
            {m.code ? (
              <div className="mt-3 rounded-xl bg-[#e7efe6] px-3 py-2 text-lg font-semibold tracking-widest text-pine-deep">
                验证码 {m.code}
              </div>
            ) : null}
            <pre className="mt-3 whitespace-pre-wrap text-sm text-stone">{m.body}</pre>
          </article>
        ))}
        {!messages.length ? <p className="text-stone">还没有邮件。</p> : null}
      </div>
    </div>
  );
}

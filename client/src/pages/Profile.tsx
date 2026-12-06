import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { compressImageFile } from "../lib/image";
import { ErrorText, Field, Modal } from "../components/Ui";
import { AVATAR_COLOR_LIST, ProfileCardView, UserAvatar } from "../components/ProfileCard";

const GRADES = [
  "本科一年级", "本科二年级", "本科三年级", "本科四年级", "本科五年级及以上",
  "硕士一年级", "硕士二年级", "硕士三年级及以上",
  "博士一年级", "博士二年级", "博士三年级", "博士四年级", "博士五年级及以上",
  "已毕业（本科）", "已毕业（硕士）", "已毕业（博士）", "不方便透露",
];
const CAMPUSES = ["九龙湖", "四牌楼", "丁家桥", "多个校区往返"];
const CAMPUS_PREFS = [
  { value: "any", label: "跨校区均可，遇到合适的人最重要" },
  { value: "same_first", label: "同校区优先，合适也愿意跨校区约饭" },
  { value: "same_only", label: "仅限同校区，方便日常自习与见面" },
];
const MBTIS = [
  "", "INFP", "INFJ", "INTP", "INTJ",
  "ENFP", "ENFJ", "ENTP", "ENTJ",
  "ISFP", "ISFJ", "ISTP", "ISTJ",
  "ESFP", "ESFJ", "ESTP", "ESTJ", "暂不确定",
];
const CONTACTS = [
  { value: "wechat", label: "微信" },
  { value: "qq", label: "QQ" },
  { value: "phone", label: "手机" },
  { value: "email", label: "邮箱" },
  { value: "other", label: "其他" },
];

export default function Profile() {
  const { user, config, refresh, logout } = useAuth();
  const navigate = useNavigate();

  const [nickname, setNickname] = useState(user?.nickname || "");
  const [major, setMajor] = useState(user?.major || "");
  const [grade, setGrade] = useState(user?.grade || "本科一年级");
  const [campus, setCampus] = useState(user?.campus || "九龙湖");
  const [campusPref, setCampusPref] = useState(user?.campusPref || "any");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "pine");
  const [photos, setPhotos] = useState<string[]>(user?.photos || []);
  const [bio, setBio] = useState(user?.bio || "");
  const [idealType, setIdealType] = useState(user?.idealType || "");
  const [mbti, setMbti] = useState(user?.mbti || "");
  const [heightCm, setHeightCm] = useState<string>(user?.heightCm ? String(user.heightCm) : "");
  const [hometown, setHometown] = useState(user?.hometown || "");
  const [contactType, setContactType] = useState(user?.contact_type || "wechat");
  const [contactValue, setContactValue] = useState(user?.contact_value || "");

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [pwOpen, setPwOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  if (!user) return null;

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const dataUrl = await compressImageFile(file, 360, 0.8);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "头像处理失败");
    } finally {
      e.target.value = "";
    }
  };

  const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError("");
    try {
      const remain = Math.max(0, 3 - photos.length);
      const next: string[] = [];
      for (const f of files.slice(0, remain)) {
        next.push(await compressImageFile(f, 720, 0.78));
      }
      setPhotos((prev) => [...prev, ...next].slice(0, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : "照片处理失败");
    } finally {
      e.target.value = "";
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMsg("");
    setBusy(true);
    try {
      await api("/api/me", {
        method: "PATCH",
        body: JSON.stringify({
          nickname,
          major,
          grade,
          campus,
          campusPref,
          avatarUrl,
          photos,
          bio,
          idealType,
          mbti,
          heightCm: heightCm === "" ? null : Number(heightCm),
          hometown,
          contactType,
          contactValue,
        }),
      });
      await refresh();
      setMsg("已实时保存！你在第一轮确认页与「心动互选池」中的展示主页已同步更新，后续每期活动无需重填。");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="eyebrow">MY HOMEPAGE & PROFILE</div>
      <h1 className="serif mt-1 text-4xl">我的个人主页</h1>
      <p className="mt-2 text-stone">
        一次完善长期有效，以后报名每期一周 CP 无需重复填表。修改后将在「第一轮匹配确认」与「公共心动互选池」中<strong>实时生效</strong>；微信号仅在双向心动确认后才会解锁。
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* 左侧表单编辑区 */}
        <form className="space-y-5 lg:col-span-7" onSubmit={save}>
          <div className="card space-y-4 p-5">
            <h2 className="font-medium text-ink">1. 头像与生活照（互选池点击头像可见）</h2>
            <div className="flex flex-wrap items-center gap-4">
              <UserAvatar avatarUrl={avatarUrl} nickname={nickname} size="xl" />
              <div className="space-y-2">
                <label className="btn btn-ghost cursor-pointer py-2 text-xs">
                  <Camera size={15} />
                  上传自定义头像
                  <input type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-stone">或选配色头像：</span>
                  {AVATAR_COLOR_LIST.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      title={c.label}
                      onClick={() => setAvatarUrl(c.key)}
                      className={`h-6 w-6 rounded-full border-2 ${avatarUrl === c.key ? "border-ink scale-110" : "border-transparent"}`}
                      style={{ backgroundColor: c.bg }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-stone">
                <span>生活照 / 日常照（选填，最多 3 张，提升互选成功率）</span>
                <span>{photos.length} / 3</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {photos.map((src, idx) => (
                  <div key={idx} className="group relative aspect-square overflow-hidden rounded-2xl border border-line">
                    <img src={src} alt={`生活照 ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1.5 right-1.5 rounded-full bg-black/65 p-1.5 text-white hover:bg-clay"
                      aria-label="删除照片"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                {photos.length < 3 ? (
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line bg-paper/60 text-xs text-stone hover:border-pine hover:text-pine-deep">
                    <Plus size={20} />
                    <span>添加照片</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={onPickPhoto} />
                  </label>
                ) : null}
              </div>
            </div>
          </div>

          <div className="card space-y-4 p-5">
            <h2 className="font-medium text-ink">2. 校园身份与基本资料</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="昵称">
                <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} required />
              </Field>
              <Field label="专业 / 学院简称" hint="1–20 字，如：建筑学 / 吴健雄学院">
                <input value={major} onChange={(e) => setMajor(e.target.value)} maxLength={20} required />
              </Field>
              <Field label="年级">
                <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                  {GRADES.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </Field>
              <Field label="常驻校区">
                <select value={campus} onChange={(e) => setCampus(e.target.value)}>
                  {CAMPUSES.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="跨校区匹配偏好" hint="AI 第一轮匹配将严格尊重你的校区要求">
              <select value={campusPref} onChange={(e) => setCampusPref(e.target.value)}>
                {CAMPUS_PREFS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="MBTI（选填）">
                <select value={mbti} onChange={(e) => setMbti(e.target.value)}>
                  {MBTIS.map((m) => (
                    <option key={m} value={m}>
                      {m || "不展示"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="身高 cm（选填）">
                <input
                  type="number"
                  min={140}
                  max={220}
                  placeholder="如 175"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                />
              </Field>
              <Field label="家乡（选填）">
                <input
                  placeholder="如 江苏苏州"
                  maxLength={20}
                  value={hometown}
                  onChange={(e) => setHometown(e.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="card space-y-4 p-5">
            <h2 className="font-medium text-ink">3. 自我介绍与理想型（AI 深度匹配核心参考）</h2>
            <Field
              label="个人简介 · 关于我"
              hint={`展示在你的个人主页卡片上，写写日常爱好、性格特点或最近喜欢的事（${bio.length}/300）`}
            >
              <textarea
                rows={4}
                maxLength={300}
                placeholder="例如：常驻九龙湖，傍晚喜欢绕湖慢跑或去桃园吃晚饭；性格慢热但熟了很能接梗，周末爱看展和拍胶片…"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </Field>
            <Field
              label="理想型描述 · 希望遇见什么样的同学"
              hint={`AI 红娘在第一轮匹配时会重点结合这段话为你寻找契合对象（${idealType.length}/200）`}
            >
              <textarea
                rows={3}
                maxLength={200}
                placeholder="例如：希望对方情绪稳定、真诚坦率，周末愿意一起约图书馆或者出去探店散步…"
                value={idealType}
                onChange={(e) => setIdealType(e.target.value)}
              />
            </Field>
          </div>

          <div className="card space-y-4 p-5">
            <h2 className="font-medium text-ink">4. 双向心动专用联系方式（未互选前严格保密）</h2>
            <Field
              label="留给配对对象的微信号 / 联系方式"
              hint="仅在「第一轮双方都点击同意」或「心动互选池达成双向互选」后才对彼此解锁；其他任何人及管理员均不可见。"
            >
              <div className="grid grid-cols-3 gap-2">
                <select value={contactType} onChange={(e) => setContactType(e.target.value)}>
                  {CONTACTS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  className="col-span-2"
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  placeholder="强烈建议填写微信号，方便活动联系"
                />
              </div>
            </Field>
            <Field label="登录学校邮箱" hint="仅用于登录与接收揭晓提醒，不会对外公开。">
              <input value={user.email} disabled />
            </Field>
          </div>

          <ErrorText>{error}</ErrorText>
          {msg ? <p className="rounded-2xl bg-[#e7efe6] px-4 py-3 text-sm text-pine-deep">{msg}</p> : null}

          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "保存中…" : "保存并实时更新我的主页"}
            </button>
            <Link to="/app/pool" className="btn btn-ghost">
              去心动互选池看看 →
            </Link>
          </div>
        </form>

        {/* 右侧实时主页卡片预览 */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 space-y-4">
            <div className="card p-6">
              <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
                <span className="eyebrow">LIVE PREVIEW</span>
                <span className="text-xs text-stone">对方点击你头像时看到的主页</span>
              </div>
              <ProfileCardView
                profile={{
                  nickname: nickname || "你的昵称",
                  major,
                  grade,
                  campus,
                  avatarUrl,
                  photos,
                  bio,
                  idealType,
                  mbti,
                  heightCm: heightCm ? Number(heightCm) : null,
                  hometown,
                  contactType,
                  contactValue,
                }}
                showContact={false}
              />
            </div>

            <div className="card flex flex-wrap gap-3 p-4">
              <button type="button" className="btn btn-ghost py-2 text-xs" onClick={() => setPwOpen(true)}>
                修改登录密码
              </button>
              <button type="button" className="btn btn-ghost py-2 text-xs text-clay" onClick={() => setDelOpen(true)}>
                注销账号
              </button>
            </div>
          </div>
        </div>
      </div>

      <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} email={user.email} devMode={Boolean(config?.devMode)} />
      <DeleteModal
        open={delOpen}
        onClose={() => setDelOpen(false)}
        email={user.email}
        devMode={Boolean(config?.devMode)}
        onDone={async () => {
          await logout();
          navigate("/");
        }}
      />
    </div>
  );
}

function PasswordModal({ open, onClose, email, devMode }: { open: boolean; onClose: () => void; email: string; devMode: boolean }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  return (
    <Modal open={open} title="修改密码" eyebrow="SECURITY" onClose={onClose}>
      <p>将向 {email} 发送验证码。{devMode ? <Link to="/dev/inbox">开发模式请查收件箱。</Link> : null}</p>
      <button
        className="btn btn-ghost"
        onClick={async () => {
          try {
            const r = await api<{ message: string }>("/api/auth/send-code", { method: "POST", body: JSON.stringify({ email, purpose: "password" }) });
            setInfo(r.message);
          } catch (e) {
            setError(e instanceof ApiError ? e.message : "发送失败");
          }
        }}
      >
        发送验证码
      </button>
      <Field label="验证码">
        <input value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <Field label="新密码" hint="至少 8 位，须同时包含字母和数字">
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      {info ? <p className="text-sm text-pine-deep">{info}</p> : null}
      <button
        className="btn btn-primary"
        onClick={async () => {
          setError("");
          try {
            await api("/api/me/password", { method: "POST", body: JSON.stringify({ code, password }) });
            onClose();
          } catch (e) {
            setError(e instanceof ApiError ? e.message : "修改失败");
          }
        }}
      >
        确认修改
      </button>
    </Modal>
  );
}

function DeleteModal({
  open,
  onClose,
  email,
  devMode,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  email: string;
  devMode: boolean;
  onDone: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  return (
    <Modal open={open} title="注销账号不可恢复" eyebrow="DELETE ACCOUNT" onClose={onClose}>
      <p className="text-clay">注销后将无法登录。问卷与历史记录仅保留匿名统计。请输入当前邮箱并获取验证码以确认。</p>
      {devMode ? (
        <p>
          开发模式：验证码见 <Link to="/dev/inbox">收件箱</Link>。
        </p>
      ) : null}
      <Field label="当前邮箱">
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={email} />
      </Field>
      <button
        className="btn btn-ghost"
        onClick={async () => {
          try {
            const r = await api<{ message: string }>("/api/auth/send-code", { method: "POST", body: JSON.stringify({ email, purpose: "delete" }) });
            setInfo(r.message);
          } catch (e) {
            setError(e instanceof ApiError ? e.message : "发送失败");
          }
        }}
      >
        发送验证码
      </button>
      <Field label="验证码">
        <input value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      {info ? <p className="text-sm text-pine-deep">{info}</p> : null}
      <button
        className="btn btn-clay"
        onClick={async () => {
          try {
            await api("/api/me/delete", { method: "POST", body: JSON.stringify({ email: typed, code }) });
            onDone();
          } catch (e) {
            setError(e instanceof ApiError ? e.message : "注销失败");
          }
        }}
      >
        确认注销
      </button>
    </Modal>
  );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ErrorText, Field, Modal } from "../components/Ui";

const GRADES = [
  "本科一年级", "本科二年级", "本科三年级", "本科四年级", "本科五年级及以上",
  "硕士一年级", "硕士二年级", "硕士三年级及以上",
  "博士一年级", "博士二年级", "博士三年级", "博士四年级", "博士五年级及以上",
  "已毕业（本科）", "已毕业（硕士）", "已毕业（博士）", "不方便透露",
];
const CAMPUSES = ["九龙湖", "四牌楼", "丁家桥", "多个校区往返"];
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
  const [grade, setGrade] = useState(user?.grade || "");
  const [campus, setCampus] = useState(user?.campus || "九龙湖");
  const [contactType, setContactType] = useState(user?.contact_type || "wechat");
  const [contactValue, setContactValue] = useState(user?.contact_value || "");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [pwOpen, setPwOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  if (!user) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("/api/me", {
        method: "PATCH",
        body: JSON.stringify({ nickname, major, grade, campus, contactType, contactValue }),
      });
      await refresh();
      setMsg("已保存。你可随时更新将展示给匹配对象的信息。");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "保存失败");
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="eyebrow">PROFILE</div>
      <h1 className="serif mt-1 text-4xl">个人资料</h1>
      <form className="mt-8 space-y-4" onSubmit={save}>
        <Field label="昵称">
          <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} required />
        </Field>
        <Field label="学校邮箱" hint="邮箱用于登录，当前不可修改。">
          <input value={user.email} disabled />
        </Field>
        <Field label="学校" hint="由邮箱域名绑定，当前不可修改。">
          <input value="东南大学" disabled />
        </Field>
        <Field label="专业介绍" hint="1–20 字">
          <input value={major} onChange={(e) => setMajor(e.target.value)} maxLength={20} required />
        </Field>
        <Field label="年级">
          <select value={grade} onChange={(e) => setGrade(e.target.value)}>
            {GRADES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </Field>
        <Field label="校区">
          <select value={campus} onChange={(e) => setCampus(e.target.value)}>
            {CAMPUSES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </Field>
        <Field label="留给匹配对象的联系方式" hint="匹配成功后，对方会看到这里的联系方式；不填写时默认展示邮箱。">
          <div className="grid grid-cols-3 gap-2">
            <select value={contactType} onChange={(e) => setContactType(e.target.value)}>
              {CONTACTS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <input className="col-span-2" value={contactValue} onChange={(e) => setContactValue(e.target.value)} placeholder="可不填" />
          </div>
        </Field>
        <ErrorText>{error}</ErrorText>
        {msg ? <p className="text-sm text-pine-deep">{msg}</p> : null}
        <button className="btn btn-primary">保存修改</button>
      </form>

      <div className="mt-10 space-y-3">
        <button className="btn btn-ghost" onClick={() => setPwOpen(true)}>
          修改密码
        </button>
        <button className="btn btn-ghost text-clay" onClick={() => setDelOpen(true)}>
          注销账号
        </button>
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

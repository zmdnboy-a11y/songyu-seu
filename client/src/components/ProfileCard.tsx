import { useState } from "react";
import { Check, Copy, MapPin, Sparkles, UserCheck } from "lucide-react";

export type PublicProfileData = {
  id?: number;
  nickname: string;
  major: string;
  grade: string;
  campus: string;
  avatarUrl?: string;
  photos?: string[];
  bio?: string;
  idealType?: string;
  mbti?: string;
  heightCm?: number | null;
  hometown?: string;
  interests?: string[];
  weekend?: string[];
  intent?: string;
  contactType?: string;
  contactValue?: string;
};

const PRESET_BG: Record<string, string> = {
  pine: "bg-[#587558] text-white",
  gold: "bg-[#ad986e] text-white",
  navy: "bg-[#2c3a6e] text-white",
  clay: "bg-[#9e524e] text-white",
  sage: "bg-[#4d7c73] text-white",
  plum: "bg-[#6f5478] text-white",
};

export const AVATAR_COLOR_LIST = [
  { key: "pine", label: "六朝松绿", bg: "#587558" },
  { key: "gold", label: "梧桐暖金", bg: "#ad986e" },
  { key: "navy", label: "夜湖深蓝", bg: "#2c3a6e" },
  { key: "clay", label: "大礼堂砖红", bg: "#9e524e" },
  { key: "sage", label: "梅庵青碧", bg: "#4d7c73" },
  { key: "plum", label: "晚霞烟紫", bg: "#6f5478" },
];

const CONTACT_LABEL: Record<string, string> = {
  wechat: "微信号",
  qq: "QQ号",
  phone: "手机号",
  email: "学校邮箱",
  other: "联系方式",
};

export function isImageUrl(v?: string) {
  if (!v) return false;
  return v.startsWith("data:image/") || v.startsWith("https://") || v.startsWith("http://");
}

export function UserAvatar({
  avatarUrl,
  nickname,
  size = "md",
  className = "",
}: {
  avatarUrl?: string;
  nickname?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const dims = {
    sm: "h-9 w-9 text-sm",
    md: "h-12 w-12 text-base",
    lg: "h-16 w-16 text-xl",
    xl: "h-20 w-20 text-2xl",
  }[size];

  if (isImageUrl(avatarUrl)) {
    return (
      <img
        src={avatarUrl}
        alt={nickname || "头像"}
        className={`${dims} shrink-0 rounded-full object-cover border border-line ${className}`}
      />
    );
  }

  const colorCls = PRESET_BG[avatarUrl || "pine"] || PRESET_BG.pine;
  const ch = (nickname || "松").trim().slice(0, 1);
  return (
    <div className={`${dims} ${colorCls} shrink-0 flex items-center justify-center rounded-full font-medium shadow-xs ${className}`}>
      {ch}
    </div>
  );
}

export function ProfileCardView({
  profile,
  compatibilityScore,
  showContact = false,
  likedMe = false,
  theirGreeting = "",
}: {
  profile: PublicProfileData;
  compatibilityScore?: number | null;
  showContact?: boolean;
  likedMe?: boolean;
  theirGreeting?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  const copyContact = async () => {
    if (!profile.contactValue) return;
    try {
      await navigator.clipboard.writeText(profile.contactValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="space-y-5">
      {/* 头部身份栏 */}
      <div className="flex items-start gap-4">
        <UserAvatar avatarUrl={profile.avatarUrl} nickname={profile.nickname} size="xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="serif text-2xl font-medium text-ink">{profile.nickname || "未命名同学"}</h3>
            {profile.mbti ? (
              <span className="rounded-full bg-[#eceaf3] px-2.5 py-0.5 text-xs font-medium text-navy">
                {profile.mbti}
              </span>
            ) : null}
            {compatibilityScore != null ? (
              <span className="rounded-full bg-[#e7efe6] px-2.5 py-0.5 text-xs font-medium text-pine-deep">
                契合度 {compatibilityScore}%
              </span>
            ) : null}
            {likedMe ? (
              <span className="rounded-full bg-[#f8eeee] px-2.5 py-0.5 text-xs font-medium text-clay">
                💗 对你心动
              </span>
            ) : null}
          </div>

          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone">
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} className="text-gold" />
              {profile.campus || "九龙湖"}
            </span>
            <span>·</span>
            <span>{profile.grade || "年级保密"}</span>
            {profile.major ? (
              <>
                <span>·</span>
                <span>{profile.major}</span>
              </>
            ) : null}
          </p>

          {(profile.heightCm || profile.hometown || profile.intent) && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs text-stone">
              {profile.heightCm ? <span className="rounded-full bg-paper px-2.5 py-0.5">{profile.heightCm} cm</span> : null}
              {profile.hometown ? <span className="rounded-full bg-paper px-2.5 py-0.5">来自 {profile.hometown}</span> : null}
              {profile.intent ? <span className="rounded-full bg-paper px-2.5 py-0.5">{profile.intent}</span> : null}
            </div>
          )}
        </div>
      </div>

      {theirGreeting ? (
        <div className="rounded-2xl border border-clay/20 bg-[#fdf6f5] px-4 py-3 text-sm text-ink">
          <span className="font-medium text-clay">TA 给你的心动附言：</span>“{theirGreeting}”
        </div>
      ) : null}

      {/* 生活照展示墙 */}
      {profile.photos && profile.photos.length > 0 ? (
        <div className="grid grid-cols-3 gap-2.5">
          {profile.photos.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setZoomPhoto(src)}
              className="group relative aspect-square overflow-hidden rounded-2xl border border-line bg-paper"
            >
              <img
                src={src}
                alt={`${profile.nickname}的生活照 ${idx + 1}`}
                className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      ) : null}

      {/* 自我介绍 */}
      <div className="rounded-2xl bg-paper/75 p-4">
        <div className="text-xs font-medium text-gold">关于我 · 自我介绍</div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">
          {profile.bio?.trim() || "这位同学还没有填写长简介，但已完成核心匹配问卷。"}
        </p>
      </div>

      {/* 理想型 */}
      {profile.idealType?.trim() ? (
        <div className="rounded-2xl bg-paper/75 p-4">
          <div className="flex items-center gap-1 text-xs font-medium text-pine-deep">
            <Sparkles size={13} />
            希望遇见什么样的你
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{profile.idealType}</p>
        </div>
      ) : null}

      {/* 兴趣与周末偏好胶囊 */}
      {((profile.interests && profile.interests.length > 0) || (profile.weekend && profile.weekend.length > 0)) && (
        <div className="space-y-2">
          {profile.interests && profile.interests.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {profile.interests.map((tag) => (
                <span key={tag} className="rounded-full border border-line bg-white px-2.5 py-1 text-xs text-ink">
                  # {tag}
                </span>
              ))}
            </div>
          ) : null}
          {profile.weekend && profile.weekend.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {profile.weekend.map((w) => (
                <span key={w} className="rounded-full bg-[#f3ecdc]/80 px-2.5 py-1 text-xs text-[#6a5a38]">
                  ✦ {w}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* 双向确认/互选成功后解锁微信号卡片 */}
      {showContact && profile.contactValue ? (
        <div className="rounded-2xl border border-pine/30 bg-[#e7efe6] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-pine-deep">
                <UserCheck size={15} />
                已达成双向心动 · 联系方式已解锁
              </div>
              <p className="mt-1.5 text-base font-semibold text-ink">
                {CONTACT_LABEL[profile.contactType || "wechat"] || "联系方式"}：{profile.contactValue}
              </p>
            </div>
            <button type="button" onClick={copyContact} className="btn btn-primary py-2 px-4 text-xs">
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "已复制" : "一键复制"}
            </button>
          </div>
          <p className="mt-2 text-xs text-stone">
            去加好友时可以备注「松遇一周CP」哦～ 首次线下见面建议约在校园食堂、图书馆或咖啡馆等公共场所。
          </p>
        </div>
      ) : null}

      {/* 点击放大查看生活照 */}
      {zoomPhoto ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <img src={zoomPhoto} alt="放大预览" className="max-h-[85vh] max-w-full rounded-2xl object-contain" />
        </div>
      ) : null}
    </div>
  );
}

/** 松遇共享常量 */

export const PRODUCT_NAME = "松遇";
export const TAGLINE = "东南大学校园匹配，免费，非官方，由学生团队运营。";
export const UNOFFICIAL_DISCLAIMER =
  "松遇是独立校园项目，由学生团队运营，并非东南大学官方网站或官方活动，也不使用东南大学校标。";

export const DEFAULT_EMAIL_DOMAINS = ["seu.edu.cn", "aa.seu.edu.cn"];
export const DEFAULT_TEST_DOMAINS = ["songyu.test"];

export const GRADE_OPTIONS = [
  "本科一年级",
  "本科二年级",
  "本科三年级",
  "本科四年级",
  "本科五年级及以上",
  "硕士一年级",
  "硕士二年级",
  "硕士三年级及以上",
  "博士一年级",
  "博士二年级",
  "博士三年级",
  "博士四年级",
  "博士五年级及以上",
  "已毕业（本科）",
  "已毕业（硕士）",
  "已毕业（博士）",
  "不方便透露",
];

export const CAMPUS_OPTIONS = ["九龙湖", "四牌楼", "丁家桥", "多个校区往返"];

export const CONTACT_TYPES = [
  { value: "wechat", label: "微信" },
  { value: "qq", label: "QQ" },
  { value: "phone", label: "手机" },
  { value: "email", label: "邮箱" },
  { value: "other", label: "其他" },
];

export const SESSION_STATUSES = {
  open: "报名中",
  closed: "已截止，待揭晓",
  published: "已揭晓",
  cancelled: "已取消",
};

export const REPORT_REASONS = [
  "骚扰或不当言行",
  "虚假资料或冒充身份",
  "疑似诈骗或索要财物",
  "其他安全顾虑",
];

export const PASSWORD_RULE = "至少 8 位，须同时包含字母和数字";

export function passwordValid(password) {
  return typeof password === "string" && password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export function emailDomain(email) {
  const at = String(email || "").toLowerCase().trim().lastIndexOf("@");
  return at >= 0 ? String(email).toLowerCase().trim().slice(at + 1) : "";
}

export function isAllowedEmail(email, allowedDomains, { devMode = false, testDomains = [] } = {}) {
  const domain = emailDomain(email);
  if (!domain) return false;
  if (allowedDomains.map((d) => d.toLowerCase()).includes(domain)) return true;
  if (devMode && testDomains.map((d) => d.toLowerCase()).includes(domain)) return true;
  return false;
}

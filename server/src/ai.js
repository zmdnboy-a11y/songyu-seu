import { config } from "./config.js";
import { getDb, nowIso } from "./db.js";
import { emitMetric } from "./metrics.js";

/** List prices (USD / 1M tokens) covering domestic Chinese LLMs & OpenAI-compatible models. */
const MODEL_RATES = {
  "deepseek-chat": { input: 0.27, output: 1.1 },
  "deepseek-reasoner": { input: 0.55, output: 2.19 },
  "moonshot-v1-8k": { input: 0.25, output: 0.5 },
  "moonshot-v1-32k": { input: 0.5, output: 1.0 },
  "kimi-k2-0711-preview": { input: 0.6, output: 2.5 },
  "qwen-plus": { input: 0.12, output: 0.36 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4o": { input: 2.5, output: 10 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1": { input: 2.0, output: 8.0 },
};

export function aiConfigured() {
  return Boolean(config.ai.apiKey);
}

export function aiPublicStatus() {
  return {
    enabled: aiConfigured(),
    provider: config.ai.provider || "openai-compatible",
    providerLabel: config.ai.providerLabel || "OpenAI Compatible",
    baseUrl: config.ai.baseUrl,
    model: aiConfigured() ? config.ai.model : null,
    note: aiConfigured()
      ? `已接入 ${config.ai.providerLabel || "AI"}（模型：${config.ai.model}），支持语义深度匹配与专属推荐语生成。`
      : "未配置 AI 密钥（支持 DEEPSEEK_API_KEY / KIMI_API_KEY / DOUBAO_API_KEY / OPENAI_API_KEY）；当前使用全局最大权确定性算法。",
  };
}

export function estimateCostUsd(model, promptTokens, completionTokens) {
  const key = String(model || "").toLowerCase();
  let rates = MODEL_RATES[key];
  if (!rates) {
    if (key.includes("deepseek")) rates = MODEL_RATES["deepseek-chat"];
    else if (key.includes("moonshot") || key.includes("kimi")) rates = MODEL_RATES["moonshot-v1-32k"];
    else if (key.includes("doubao") || key.includes("ep-")) rates = { input: 0.12, output: 0.3 };
    else if (key.includes("qwen")) rates = MODEL_RATES["qwen-plus"];
    else rates = MODEL_RATES["gpt-4o-mini"];
  }
  const cost = (Number(promptTokens || 0) / 1e6) * rates.input + (Number(completionTokens || 0) / 1e6) * rates.output;
  return Math.round(cost * 1e8) / 1e8;
}

export function stripJsonFence(raw) {
  const s = String(raw || "").trim();
  const fenced = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : s;
}

export async function recordAiUsage({
  sessionId = null,
  actorId = null,
  purpose = "match",
  provider = config.ai.provider || "openai",
  model = "",
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  estimatedCostUsd = 0,
  success = false,
  errorMessage = "",
  requestId = null,
} = {}) {
  try {
    const db = await getDb();
    const info = await db
      .prepare(
        `INSERT INTO ai_usage (
          created_at, session_id, actor_id, purpose, provider, model,
          prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd,
          success, error_message, request_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        nowIso(),
        sessionId,
        actorId,
        purpose,
        provider,
        model,
        Number(promptTokens) || 0,
        Number(completionTokens) || 0,
        Number(totalTokens) || Number(promptTokens || 0) + Number(completionTokens || 0),
        Number(estimatedCostUsd) || 0,
        success ? 1 : 0,
        String(errorMessage || "").slice(0, 500),
        requestId,
      );
    return Number(info.lastInsertRowid);
  } catch (err) {
    console.warn("recordAiUsage skipped:", err?.message || err);
    return null;
  }
}

export async function chatCompletion({
  messages,
  temperature = 0.2,
  responseFormat = null,
  sessionId = null,
  actorId = null,
  purpose = "match",
} = {}) {
  if (!aiConfigured()) {
    const err = Object.assign(new Error("未配置 AI 密钥，无法调用大模型"), { status: 400, code: "AI_DISABLED" });
    throw err;
  }

  const startedAt = performance.now();
  const model = config.ai.model;
  const provider = config.ai.provider || "openai";
  const url = `${config.ai.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const body = {
    model,
    messages,
    temperature,
  };
  // Doubao / some gateways prefer plain prompt JSON when response_format is unsupported; DeepSeek/Kimi/OpenAI support json_object
  if (responseFormat && provider !== "doubao") {
    body.response_format = responseFormat;
  }

  let success = false;
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;
  let requestId = null;
  let errorMessage = "";
  let data = null;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.ai.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    requestId = res.headers.get("x-request-id");
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      errorMessage = data?.error?.message || data?.message || `HTTP ${res.status}`;
      throw Object.assign(new Error(`AI 接口调用失败：${errorMessage}`), { status: 502, code: "AI_HTTP" });
    }
    promptTokens = Number(data?.usage?.prompt_tokens || 0);
    completionTokens = Number(data?.usage?.completion_tokens || 0);
    totalTokens = Number(data?.usage?.total_tokens || promptTokens + completionTokens);
    success = true;
    emitMetric("songyu.ai.calls", 1, { outcome: "success", provider });
    return {
      content: stripJsonFence(data?.choices?.[0]?.message?.content || ""),
      model: data?.model || model,
      usage: { promptTokens, completionTokens, totalTokens },
      requestId,
      raw: data,
    };
  } catch (err) {
    if (!errorMessage) errorMessage = err.message || String(err);
    emitMetric("songyu.ai.calls", 1, { outcome: "error", provider });
    throw err;
  } finally {
    emitMetric("songyu.ai.duration_ms", Math.round(performance.now() - startedAt), { provider });
    const estimatedCostUsd = estimateCostUsd(model, promptTokens, completionTokens);
    try {
      await recordAiUsage({
        sessionId,
        actorId,
        purpose,
        provider,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd,
        success,
        errorMessage,
        requestId,
      });
    } catch (logErr) {
      console.error("recordAiUsage failed", logErr);
    }
  }
}

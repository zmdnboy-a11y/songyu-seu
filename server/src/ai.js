import { config } from "./config.js";
import { getDb, nowIso } from "./db.js";

/** Public OpenAI list prices (USD / 1M tokens). Labeled as estimates in the UI. */
const MODEL_RATES = {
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
    provider: "openai-compatible",
    model: aiConfigured() ? config.ai.model : null,
    note: aiConfigured()
      ? "已配置 API 密钥，组织者可选用 AI 辅助匹配。"
      : "未配置 OPENAI_API_KEY，AI 辅助匹配关闭；默认使用确定性算法。",
  };
}

export function estimateCostUsd(model, promptTokens, completionTokens) {
  const key = String(model || "").toLowerCase();
  const rates = MODEL_RATES[key] || MODEL_RATES["gpt-4o-mini"];
  const cost = (Number(promptTokens || 0) / 1e6) * rates.input + (Number(completionTokens || 0) / 1e6) * rates.output;
  return Math.round(cost * 1e8) / 1e8;
}

export async function recordAiUsage({
  sessionId = null,
  actorId = null,
  purpose = "match",
  provider = "openai",
  model = "",
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  estimatedCostUsd = 0,
  success = false,
  errorMessage = "",
  requestId = null,
} = {}) {
  // soft-fail missing ai_usage / permission issues so matching still works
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

/**
 * Call an OpenAI-compatible chat completions endpoint.
 * Never logs the API key. Records usage when meta is provided.
 */
export async function chatCompletion({
  messages,
  temperature = 0.2,
  responseFormat = null,
  sessionId = null,
  actorId = null,
  purpose = "match",
} = {}) {
  if (!aiConfigured()) {
    const err = Object.assign(new Error("未配置 OPENAI_API_KEY，无法调用 AI"), { status: 400, code: "AI_DISABLED" });
    throw err;
  }

  const model = config.ai.model;
  const url = `${config.ai.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const body = {
    model,
    messages,
    temperature,
  };
  if (responseFormat) body.response_format = responseFormat;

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
    return {
      content: data?.choices?.[0]?.message?.content || "",
      model: data?.model || model,
      usage: { promptTokens, completionTokens, totalTokens },
      requestId,
      raw: data,
    };
  } catch (err) {
    if (!errorMessage) errorMessage = err.message || String(err);
    throw err;
  } finally {
    const estimatedCostUsd = estimateCostUsd(model, promptTokens, completionTokens);
    try {
      await recordAiUsage({
        sessionId,
        actorId,
        purpose,
        provider: "openai",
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

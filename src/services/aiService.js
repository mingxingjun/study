/**
 * @file AI 服务 - 多服务商适配层
 * @description 统一的 AI 调用服务，支持 OpenAI 兼容接口（DeepSeek、智谱、通义千问等）
 *              和 Gemini 原生接口。提供出题、讲解、督学、计划生成、文档解析等便捷方法，
 *              并在调用失败时自动降级到 Mock 数据，保证应用可用性。
 */

import { aiProviders } from '../config/aiProviders';
import {
    quizMasterPrompt,
    explainerPrompt,
    supervisorPrompt,
    documentParsePrompt,
    imageToMarkdownPrompt,
    generateQuestionsPrompt,
    gradeAnswerPrompt,
    buildReParsePrompt
} from '../config/agentPrompts';
import { sampleKnowledgePoints } from '../mock/sampleData';
import { sampleQuestions } from '../mock/questions';

/** 默认最大输出 token 数 */
const DEFAULT_MAX_TOKENS = 4096;
/** 默认温度参数（0-1，值越大输出越随机） */
const DEFAULT_TEMPERATURE = 0.7;

/**
 * 各 Agent 的差异化生成参数
 * - 出题/生成类需要一定创造性，温度略高
 * - 批改/解析/文档解析类需要稳定、确定，温度较低
 * - 文档解析输出量大，maxTokens 最高
 * @type {Object.<string, {maxTokens: number, temperature: number}>}
 */
export const AGENT_GENERATION_CONFIG = {
    'quiz-master': { maxTokens: 4096, temperature: 0.7 },
    'explainer': { maxTokens: 4096, temperature: 0.3 },
    'supervisor': { maxTokens: 2048, temperature: 0.6 },
    'document-parser': { maxTokens: 32768, temperature: 0.2 },
    'question-generator': { maxTokens: 16384, temperature: 0.7 },
    'answer-grader': { maxTokens: 2048, temperature: 0.2 }
};

/**
 * 获取指定 Agent 的生成参数，支持覆盖
 * @param {string} agentId - Agent ID
 * @param {Object} overrides - 需要覆盖的参数 { maxTokens?, temperature? }
 * @returns {{maxTokens: number, temperature: number}}
 */
export const getAgentOptions = (agentId, overrides = {}) => {
    const defaults = AGENT_GENERATION_CONFIG[agentId] || {
        maxTokens: DEFAULT_MAX_TOKENS,
        temperature: DEFAULT_TEMPERATURE
    };
    return {
        maxTokens: overrides.maxTokens ?? defaults.maxTokens,
        temperature: overrides.temperature ?? defaults.temperature
    };
};

/** 429 速率限制时的最大重试次数（智谱官方建议 5 次指数退避） */
const MAX_RETRIES = 5;
/** 重试基础延迟（毫秒），实际延迟 = BASE * 2^attempt，即 1/2/4/8/16 秒 */
const RETRY_BASE_DELAY = 1000;
/** 单次重试最大延迟上限（毫秒），防止指数退避等待过久 */
const RETRY_MAX_DELAY = 30000;

/** AI 服务状态监听器集合，用于向 UI 暴露回退、重试、JSON 修复等事件 */
const statusListeners = new Set();
/** 最近一次 AI 服务状态 */
let lastAIStatus = { message: '', type: 'info', timestamp: 0 };

/**
 * 订阅 AI 服务状态变化
 * @param {Function} listener - 状态回调 (status) => void
 * @returns {Function} 取消订阅函数
 */
export const subscribeAIStatus = (listener) => {
    statusListeners.add(listener);
    if (lastAIStatus.message) {
        listener(lastAIStatus);
    }
    return () => statusListeners.delete(listener);
};

/**
 * 获取最近一次 AI 服务状态
 * @returns {{message: string, type: string, timestamp: number}}
 */
export const getLastAIStatus = () => lastAIStatus;

/**
 * 通知所有监听器 AI 服务状态变化
 * @param {string} message - 状态消息
 * @param {string} [type='info'] - 状态类型：info | warning | success
 */
const notifyAIStatus = (message, type = 'info') => {
    lastAIStatus = { message, type, timestamp: Date.now() };
    statusListeners.forEach((listener) => {
        try {
            listener(lastAIStatus);
        } catch (error) {
            console.warn('AI 状态监听器执行失败:', error);
        }
    });
};

// ==================== 辅助函数 ====================

/**
 * 根据 providerId 获取服务商配置
 * @param {string} providerId - 服务商唯一标识（如 'deepseek'、'gemini'）
 * @returns {Object|null} 服务商配置对象，未找到时返回 null
 */
export const getProviderById = (providerId) => {
    return aiProviders.find(provider => provider.id === providerId) || null;
};

/**
 * 根据 providerId + modelId 获取模型配置
 * @param {Object|null} provider - 服务商配置对象
 * @param {string} modelId - 模型 ID
 * @returns {Object|null} 模型配置对象，未找到时返回 null
 */
export const getModelById = (provider, modelId) => {
    if (!provider || !Array.isArray(provider.models)) return null;
    return provider.models.find(model => model.id === modelId) || null;
};

/**
 * 将 maxTokens 限制在模型允许的 maxOutput 范围内
 * 部分模型（如 GLM-4V-Flash maxOutput=1024）对 max_tokens 有严格上限，
 * 超出会被服务端拒绝（400 错误）。此函数在请求前自动 clamp，防御性处理。
 * @param {Object|null} provider - 服务商配置
 * @param {string} modelId - 模型 ID
 * @param {number} maxTokens - 请求的 maxTokens
 * @returns {number} clamp 后的 maxTokens
 */
const clampMaxTokens = (provider, modelId, maxTokens) => {
    const model = getModelById(provider, modelId);
    if (model && typeof model.maxOutput === 'number' && maxTokens > model.maxOutput) {
        console.warn(
            `max_tokens ${maxTokens} 超过模型 ${modelId} 上限 ${model.maxOutput}，已自动限制`
        );
        return model.maxOutput;
    }
    return maxTokens;
};

/**
 * 检查 Agent 配置是否有效（包含服务商、模型和密钥）
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @returns {boolean} 配置是否完整有效
 */
export const isAIConfigured = (agentConfig) => {
    if (!agentConfig) return false;
    const { providerId, modelId, apiKey } = agentConfig;
    return Boolean(providerId && modelId && apiKey);
};

// ==================== 核心调用函数 ====================

/**
 * 统一 AI 调用入口
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {Array<{role: string, content: string}>} messages - 消息数组，OpenAI 格式
 * @param {Object} options - 调用选项 { maxTokens, temperature, stream, onStreamChunk }
 * @param {number} [options.maxTokens=4096] - 最大输出 token 数
 * @param {number} [options.temperature=0.7] - 采样温度
 * @param {boolean} [options.stream=false] - 是否启用流式输出
 * @param {Function} [options.onStreamChunk] - 流式回调 (delta, fullContent) => void
 * @returns {Promise<string>} AI 返回的文本内容
 * @throws {Error} 当服务商未找到或请求失败时抛出
 */
export const callAI = async (agentConfig, messages, options = {}) => {
    const { providerId, modelId, apiKey } = agentConfig;
    const provider = getProviderById(providerId);

    if (!provider) {
        throw new Error(`未找到服务商配置: ${providerId}`);
    }

    const { isOpenAICompatible } = provider;
    if (provider.id === 'anthropic') {
        return await callAnthropic(provider, modelId, apiKey, messages, options);
    }
    if (isOpenAICompatible) {
        return await callOpenAICompatible(provider, modelId, apiKey, messages, options);
    }
    return await callGemini(provider, modelId, apiKey, messages, options);
};

// ==================== OpenAI 兼容接口实现 ====================

/**
 * 延迟工具函数
 * @param {number} ms - 延迟毫秒数
 * @returns {Promise<void>}
 */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * 计算指数退避延迟时间
 * 遵循智谱官方建议的 1/2/4/8/16 秒指数退避策略
 * @param {number} attempt - 当前重试次数（从 0 开始）
 * @param {number} [retryAfter] - 服务端返回的 Retry-After 值（秒），优先使用
 * @returns {number} 延迟毫秒数
 */
const calculateBackoffDelay = (attempt, retryAfter) => {
    // 优先使用服务端返回的 Retry-After 值
    if (retryAfter && retryAfter > 0) {
        return Math.min(retryAfter * 1000, RETRY_MAX_DELAY);
    }
    // 指数退避：1s, 2s, 4s, 8s, 16s
    const delay = RETRY_BASE_DELAY * Math.pow(2, attempt);
    return Math.min(delay, RETRY_MAX_DELAY);
};

/**
 * 判断错误状态码是否应该重试
 * 仅对 429（速率限制）和 5xx（服务端错误）进行重试
 * 4xx（除429）为客户端错误，重试无意义
 * @param {number} status - HTTP 状态码
 * @returns {boolean} 是否应该重试
 */
const shouldRetry = (status) => {
    return status === 429 || (status >= 500 && status < 600);
};

/**
 * 生成服务商特定的 429 错误提示
 * @param {string} providerId - 服务商 ID
 * @param {number} attempt - 已重试次数
 * @returns {string} 友好的错误提示
 */
const getRateLimitMessage = (providerId, attempt) => {
    const providerMessages = {
        zhipu: `智谱 GLM 速率限制：免费模型 QPS 有限，已自动重试 ${attempt} 次。建议稍等后重试或切换其他服务商。`,
        deepseek: `DeepSeek 并发限制：请减少同时发起的请求数，已自动重试 ${attempt} 次。`,
        siliconflow: `硅基流动速率限制：免费模型 RPM/TPM 固定，已自动重试 ${attempt} 次。建议等待冷却后重试。`,
        moonshot: `Kimi 速率限制：已自动重试 ${attempt} 次。建议降低请求频率。`,
        doubao: `豆包速率限制：已自动重试 ${attempt} 次。建议等待后重试。`,
        qwen: `通义千问速率限制：已自动重试 ${attempt} 次。建议稍等后重试。`,
        openai: `OpenAI 速率限制：已自动重试 ${attempt} 次。建议降低请求频率。`,
    };
    return providerMessages[providerId] || `AI 请求频率过快，已自动重试 ${attempt} 次，请稍后重试。`;
};

/**
 * 带指数退避重试的 fetch 封装
 * @param {string} url - 请求 URL
 * @param {Object} fetchOptions - fetch 配置项
 * @param {string} providerId - 服务商 ID（用于生成错误提示）
 * @returns {Promise<Response>} fetch 响应对象
 */
const fetchWithRetry = async (url, fetchOptions, providerId) => {
    let lastError = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        const response = await fetch(url, fetchOptions);

        // 请求成功或不可重试的错误，直接返回
        if (response.ok || !shouldRetry(response.status)) {
            return response;
        }

        // 可重试的错误（429 或 5xx）
        if (attempt < MAX_RETRIES) {
            // 尝试从 Retry-After 头获取服务端建议的等待时间
            const retryAfterHeader = response.headers.get('Retry-After');
            const retryAfter = retryAfterHeader ? parseInt(retryAfterHeader, 10) : null;

            const delay = calculateBackoffDelay(attempt, retryAfter);
            console.warn(
                `API 返回 ${response.status}，${delay / 1000}秒后第 ${attempt + 1}/${MAX_RETRIES} 次重试...`
            );
            notifyAIStatus(
                `检测到 ${response.status}，正在指数退避重试（第 ${attempt + 1}/${MAX_RETRIES} 次）...`,
                'warning'
            );
            await sleep(delay);
            lastError = new Error(getRateLimitMessage(providerId, attempt + 1));
            continue;
        }

        // 已达最大重试次数
        if (response.status === 429) {
            await response.text().catch(() => '');
            throw new Error(getRateLimitMessage(providerId, MAX_RETRIES));
        }
    }

    throw lastError || new Error('AI 请求失败，已达最大重试次数');
};

/**
 * 调用 OpenAI 兼容接口（含 429/5xx 指数退避自动重试）
 * @param {Object} provider - 服务商配置对象
 * @param {string} modelId - 模型 ID
 * @param {string} apiKey - API 密钥
 * @param {Array} messages - 消息数组
 * @param {Object} options - 调用选项
 * @returns {Promise<string>} AI 返回的文本内容
 */
const callOpenAICompatible = async (provider, modelId, apiKey, messages, options) => {
    const {
        maxTokens = DEFAULT_MAX_TOKENS,
        temperature = DEFAULT_TEMPERATURE,
        stream = false,
        onStreamChunk
    } = options;

    // 请求前 clamp：部分模型（如 GLM-4V-Flash 上限 1024）对 max_tokens 有严格限制
    const clampedMaxTokens = clampMaxTokens(provider, modelId, maxTokens);

    const url = `${provider.apiBaseUrl}/chat/completions`;

    // 非流式请求：对空响应也进行重试（429 恢复后可能返回空内容）
    if (!stream) {
        let lastError = null;
        let currentMaxTokens = clampedMaxTokens; // 重试时可能动态增大配额（仍受模型上限约束）
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            const requestBody = {
                model: modelId,
                messages,
                max_tokens: currentMaxTokens,
                temperature,
                stream: false
            };

            const response = await fetchWithRetry(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify(requestBody)
            }, provider.id);

            if (!response.ok) {
                const errorText = await response.text().catch(() => '未知错误');
                throw new Error(`OpenAI 兼容接口请求失败 (${response.status}): ${errorText}`);
            }

            const data = await response.json();
            const message = data.choices?.[0]?.message;
            const content = message?.content || '';
            // DeepSeek V4 系列默认开启思维链，思维链内容在 reasoning_content 字段
            const reasoningContent = message?.reasoning_content || '';

            // 内容非空，直接返回
            if (content.trim()) {
                return content;
            }

            // content 为空但有思维链：优先尝试从思维链中恢复答案
            if (reasoningContent.trim()) {
                // 第一层：正则提取（零成本，思维链中可能已包含 JSON）
                const extractedJson = extractJsonFromReasoning(reasoningContent);
                if (extractedJson) {
                    console.warn(
                        `AI 思维链占满输出配额（reasoning ${reasoningContent.length} 字符），` +
                        `已从思维链中正则恢复 JSON 答案`
                    );
                    notifyAIStatus('AI 思维链占满输出配额，已从思维链中恢复答案', 'success');
                    return extractedJson;
                }

                // 第二层：调用 AI 将思维链转化为标准 JSON（仅在首次重试时触发，避免重复调用消耗配额）
                if (attempt === 0) {
                    notifyAIStatus('AI 思维链占满输出配额，正在调用 AI 转化格式...', 'warning');
                    const convertedJson = await convertReasoningToJson(
                        provider, modelId, apiKey, reasoningContent
                    );
                    if (convertedJson) {
                        // 转化成功，再用正则提取一次（确保返回纯 JSON）
                        const finalJson = extractJsonFromReasoning(convertedJson) || convertedJson;
                        console.warn('AI 思维链占满输出配额，已通过 AI 转化恢复 JSON 答案');
                        notifyAIStatus('AI 思维链占满输出配额，已通过 AI 转化恢复答案', 'success');
                        return finalJson;
                    }
                }

                // 第三层：增大 max_tokens 重试（翻倍，上限 65536，且不超过模型 maxOutput）
                if (attempt < MAX_RETRIES) {
                    const delay = calculateBackoffDelay(attempt);
                    const newMaxTokens = clampMaxTokens(provider, modelId, Math.min(currentMaxTokens * 2, 65536));
                    console.warn(
                        `AI 思维链占满输出配额（reasoning ${reasoningContent.length} 字符），` +
                        `正则提取和 AI 转化均失败，max_tokens ${currentMaxTokens}→${newMaxTokens}，` +
                        `${delay / 1000}秒后第 ${attempt + 1}/${MAX_RETRIES} 次重试...`
                    );
                    notifyAIStatus('AI 思维链占满输出配额，正增大配额重试...', 'warning');
                    currentMaxTokens = newMaxTokens;
                    lastError = new Error('AI 思维链占满输出配额，已自动增大 max_tokens 重试');
                    await sleep(delay);
                    continue;
                }

                // 重试次数用尽，返回思维链原文（上层 parseJsonFromText 会尝试解析，失败则降级 Mock）
                console.warn('AI 思维链占满输出配额，已达最大重试次数，返回思维链原文供上层处理');
                notifyAIStatus('AI 思维链占满输出配额，返回思维链内容供参考', 'warning');
                return reasoningContent.trim();
            }

            // content 和 reasoning 都为空，重试
            if (attempt < MAX_RETRIES) {
                const delay = calculateBackoffDelay(attempt);
                console.warn(`AI 返回空内容，${delay / 1000}秒后第 ${attempt + 1}/${MAX_RETRIES} 次重试...`);
                notifyAIStatus('AI 返回空内容，正在自动重试...', 'warning');
                lastError = new Error('AI 返回内容为空，可能 API Key 无效、请求被拒绝或速率限制未完全恢复');
                await sleep(delay);
                continue;
            }

            throw lastError;
        }
        throw lastError || new Error('AI 返回内容为空');
    }

    // 流式请求
    const requestBody = {
        model: modelId,
        messages,
        max_tokens: clampedMaxTokens,
        temperature,
        stream: true
    };

    const response = await fetchWithRetry(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(requestBody)
    }, provider.id);

    if (!response.ok) {
        const errorText = await response.text().catch(() => '未知错误');
        throw new Error(`OpenAI 兼容接口请求失败 (${response.status}): ${errorText}`);
    }

    return await parseOpenAIStream(response, onStreamChunk);
};

/**
 * 解析 OpenAI 兼容接口的 SSE 流式响应
 * @param {Response} response - fetch 响应对象
 * @param {Function} onStreamChunk - 流式数据回调 (delta, fullContent) => void
 * @returns {Promise<string>} 完整的文本内容
 */
const parseOpenAIStream = async (response, onStreamChunk) => {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let buffer = '';

    // eslint-disable-next-line no-constant-condition
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        // 最后一行可能不完整，保留到 buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
            const delta = extractOpenAIDelta(line);
            if (delta) {
                fullContent += delta;
                if (onStreamChunk) onStreamChunk(delta, fullContent);
            }
        }
    }

    return fullContent;
};

/**
 * 从单行 SSE 数据中提取 OpenAI 增量文本
 * @param {string} line - SSE 数据行
 * @returns {string} 增量文本，无内容时返回空字符串
 */
const extractOpenAIDelta = (line) => {
    const trimmedLine = line.trim();
    if (!trimmedLine.startsWith('data:')) return '';

    const dataStr = trimmedLine.slice(5).trim();
    if (dataStr === '[DONE]') return '';

    try {
        const chunk = JSON.parse(dataStr);
        return chunk.choices?.[0]?.delta?.content || '';
    } catch (parseError) {
        console.warn('解析 OpenAI SSE 数据块失败:', parseError);
        return '';
    }
};

// ==================== Gemini 原生接口实现 ====================

/**
 * 调用 Gemini 原生接口
 * @param {Object} provider - 服务商配置对象
 * @param {string} modelId - 模型 ID
 * @param {string} apiKey - API 密钥
 * @param {Array} messages - 消息数组（OpenAI 格式，内部会转换）
 * @param {Object} options - 调用选项
 * @returns {Promise<string>} AI 返回的文本内容
 */
const callGemini = async (provider, modelId, apiKey, messages, options) => {
    const {
        maxTokens = DEFAULT_MAX_TOKENS,
        temperature = DEFAULT_TEMPERATURE,
        stream = false,
        onStreamChunk
    } = options;

    // 请求前 clamp：部分模型对 maxOutputTokens 有严格限制
    const clampedMaxTokens = clampMaxTokens(provider, modelId, maxTokens);

    // 流式与非流式使用不同的 action 端点
    const action = stream ? 'streamGenerateContent' : 'generateContent';
    const streamParam = stream ? '&alt=sse' : '';
    const url = `${provider.apiBaseUrl}/models/${modelId}:${action}?key=${apiKey}${streamParam}`;

    const { systemInstruction, contents } = convertMessagesToGeminiFormat(messages);
    const requestBody = {
        contents,
        generationConfig: {
            maxOutputTokens: clampedMaxTokens,
            temperature
        }
    };
    if (systemInstruction) {
        requestBody.systemInstruction = systemInstruction;
    }

    const response = await fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
    }, provider.id);

    if (!response.ok) {
        const errorText = await response.text().catch(() => '未知错误');
        throw new Error(`Gemini 接口请求失败 (${response.status}): ${errorText}`);
    }

    if (stream) {
        return await parseGeminiStream(response, onStreamChunk);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
};

/**
 * 将 OpenAI 格式的消息数组转换为 Gemini 格式
 * 支持：
 *   - 纯文本消息 content: string
 *   - 多模态消息 content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: 'data:...' } }]
 * @param {Array<{role: string, content: string|Array}>} messages - OpenAI 格式消息
 * @returns {{systemInstruction: Object|null, contents: Array}} Gemini 格式消息
 */
const convertMessagesToGeminiFormat = (messages) => {
    let systemInstruction = null;
    const contents = [];

    for (const message of messages) {
        if (message.role === 'system') {
            // system 消息一般不含图片，统一拼接为文本
            const text = Array.isArray(message.content)
                ? message.content.filter(i => i.type === 'text').map(i => i.text).join('\n')
                : message.content;
            systemInstruction = { parts: [{ text }] };
        } else {
            // OpenAI 的 assistant 角色对应 Gemini 的 model 角色
            const role = message.role === 'assistant' ? 'model' : 'user';

            if (Array.isArray(message.content)) {
                // 多模态消息：将 OpenAI 的 content 数组转换为 Gemini 的 parts 数组
                const parts = [];
                for (const item of message.content) {
                    if (item.type === 'text') {
                        parts.push({ text: item.text });
                    } else if (item.type === 'image_url' && item.image_url?.url) {
                        // 从 data URL 解析 mime_type 和 base64 data
                        // Gemini 使用 inline_data 字段，而非 OpenAI 的 image_url
                        const dataUrlMatch = item.image_url.url.match(/^data:([^;]+);base64,(.+)$/);
                        if (dataUrlMatch) {
                            parts.push({
                                inline_data: {
                                    mime_type: dataUrlMatch[1],
                                    data: dataUrlMatch[2]
                                }
                            });
                        }
                    }
                }
                contents.push({ role, parts });
            } else {
                // 纯文本消息（向后兼容）
                contents.push({
                    role,
                    parts: [{ text: message.content }]
                });
            }
        }
    }

    return { systemInstruction, contents };
};

/**
 * 解析 Gemini 的 SSE 流式响应
 * @param {Response} response - fetch 响应对象
 * @param {Function} onStreamChunk - 流式数据回调 (delta, fullContent) => void
 * @returns {Promise<string>} 完整的文本内容
 */
const parseGeminiStream = async (response, onStreamChunk) => {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let buffer = '';

    // eslint-disable-next-line no-constant-condition
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
            const delta = extractGeminiDelta(line);
            if (delta) {
                fullContent += delta;
                if (onStreamChunk) onStreamChunk(delta, fullContent);
            }
        }
    }

    return fullContent;
};

/**
 * 从单行 SSE 数据中提取 Gemini 增量文本
 * @param {string} line - SSE 数据行
 * @returns {string} 增量文本，无内容时返回空字符串
 */
const extractGeminiDelta = (line) => {
    const trimmedLine = line.trim();
    if (!trimmedLine.startsWith('data:')) return '';

    const dataStr = trimmedLine.slice(5).trim();
    try {
        const chunk = JSON.parse(dataStr);
        return chunk.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (parseError) {
        console.warn('解析 Gemini SSE 数据块失败:', parseError);
        return '';
    }
};

// ==================== Anthropic 原生接口实现 ====================

/**
 * 将 OpenAI 格式的消息数组转换为 Anthropic Messages 格式
 * @param {Array<{role: string, content: string|Array}>} messages
 * @returns {{system: string, messages: Array}}
 */
const convertMessagesToAnthropicFormat = (messages) => {
    const systemParts = [];
    const converted = [];

    for (const message of messages) {
        if (message.role === 'system') {
            const text = Array.isArray(message.content)
                ? message.content.filter(i => i.type === 'text').map(i => i.text).join('\n')
                : String(message.content || '');
            if (text.trim()) systemParts.push(text);
            continue;
        }

        const role = message.role === 'assistant' ? 'assistant' : 'user';
        let content;
        if (Array.isArray(message.content)) {
            content = [];
            for (const item of message.content) {
                if (item.type === 'text') {
                    content.push({ type: 'text', text: item.text });
                } else if (item.type === 'image_url' && item.image_url?.url) {
                    const dataUrlMatch = item.image_url.url.match(/^data:([^;]+);base64,(.+)$/);
                    if (dataUrlMatch) {
                        content.push({
                            type: 'image',
                            source: {
                                type: 'base64',
                                media_type: dataUrlMatch[1],
                                data: dataUrlMatch[2]
                            }
                        });
                    } else if (/^https?:\/\//i.test(item.image_url.url)) {
                        content.push({
                            type: 'image',
                            source: { type: 'url', url: item.image_url.url }
                        });
                    }
                }
            }
        } else {
            content = String(message.content ?? '');
        }
        converted.push({ role, content });
    }

    return { system: systemParts.join('\n\n'), messages: converted };
};

/**
 * 调用 Anthropic 原生 Messages 接口
 * @param {Object} provider - 服务商配置对象
 * @param {string} modelId - 模型 ID
 * @param {string} apiKey - API 密钥
 * @param {Array} messages - 消息数组（OpenAI 格式，内部会转换）
 * @param {Object} options - 调用选项
 * @returns {Promise<string>} AI 返回的文本内容
 */
const callAnthropic = async (provider, modelId, apiKey, messages, options) => {
    const {
        maxTokens = DEFAULT_MAX_TOKENS,
        temperature = DEFAULT_TEMPERATURE,
        stream = false,
        onStreamChunk
    } = options;

    const clampedMaxTokens = clampMaxTokens(provider, modelId, maxTokens);
    const url = `${provider.apiBaseUrl}/messages`;
    const { system, messages: anthropicMessages } = convertMessagesToAnthropicFormat(messages);

    const requestBody = {
        model: modelId,
        max_tokens: clampedMaxTokens,
        temperature,
        messages: anthropicMessages,
        stream
    };
    if (system) requestBody.system = system;

    const response = await fetchWithRetry(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify(requestBody)
    }, provider.id);

    if (!response.ok) {
        const errorText = await response.text().catch(() => '未知错误');
        throw new Error(`Anthropic 接口请求失败 (${response.status}): ${errorText}`);
    }

    if (stream) {
        return await parseAnthropicStream(response, onStreamChunk);
    }

    const data = await response.json();
    const blocks = Array.isArray(data.content) ? data.content : [];
    const text = blocks.filter(b => b.type === 'text').map(b => b.text || '').join('');
    if (text.trim()) return text;

    // 仅有思考块时，返回思考内容供上层兜底解析
    const thinking = blocks.filter(b => b.type === 'thinking').map(b => b.thinking || '').join('');
    return thinking;
};

/**
 * 解析 Anthropic 的 SSE 流式响应
 * @param {Response} response - fetch 响应对象
 * @param {Function} onStreamChunk - 流式数据回调 (delta, fullContent) => void
 * @returns {Promise<string>} 完整的文本内容
 */
const parseAnthropicStream = async (response, onStreamChunk) => {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let buffer = '';
    let eventName = '';

    // eslint-disable-next-line no-constant-condition
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) {
                eventName = '';
                continue;
            }
            if (trimmed.startsWith('event:')) {
                eventName = trimmed.slice(6).trim();
                continue;
            }
            if (!trimmed.startsWith('data:')) continue;

            const dataStr = trimmed.slice(5).trim();
            try {
                const chunk = JSON.parse(dataStr);
                if (eventName === 'content_block_delta' || chunk.type === 'content_block_delta') {
                    const delta = chunk.delta?.text || '';
                    if (delta) {
                        fullContent += delta;
                        if (onStreamChunk) onStreamChunk(delta, fullContent);
                    }
                }
            } catch (parseError) {
                console.warn('解析 Anthropic SSE 数据块失败:', parseError);
            }
        }
    }

    return fullContent;
};

// ==================== JSON 解析工具 ====================

/**
 * 从 AI 返回的文本中提取并解析 JSON
 * 支持 ```json 代码块包裹和纯 JSON 两种格式
 * @param {string} text - AI 返回的文本
 * @returns {Object} 解析后的 JSON 对象
 * @throws {SyntaxError} 当文本无法解析为 JSON 时抛出
 */
/**
 * 清洗 JSON 语法错误
 * 处理 AI 输出常见的格式问题：未加引号的属性名、单引号字符串、尾随逗号、JS 注释
 * 注意：使用正则实现，无法完美区分字符串内外，作为兜底修复可接受
 * @param {string} str - 原始 JSON 字符串
 * @returns {string} 清洗后的 JSON 字符串
 */
const sanitizeJsonSyntax = (str) => {
    let s = str;

    // 1. 移除 JavaScript 风格注释（/* */ 块注释 和 // 行注释，行注释需避免误伤 URL 中的 ://）
    s = s.replace(/\/\*[\s\S]*?\*\//g, '');
    s = s.replace(/(^|[^:])\/\/[^\n]*/g, '$1');

    // 2. 修复未加引号的属性名：{name: → {"name":
    s = s.replace(/([{,]\s*)([a-zA-Z_$][\w$]*)(\s*:)/g, '$1"$2"$3');

    // 3. 修复单引号字符串：'value' → "value"
    s = s.replace(/([{,]\s*)'([^']*)'(\s*:)/g, '$1"$2"$3');
    s = s.replace(/:\s*'([^']*)'/g, ': "$1"');

    // 4. 移除尾随逗号：,} → }  ,] → ]
    s = s.replace(/,(\s*[}\]])/g, '$1');

    return s;
};

/**
 * 尝试修复截断的 JSON 字符串
 * AI 输出可能因 maxTokens 限制被截断，导致 JSON 不完整
 * 策略：找到最后一个完整的对象边界，截断后补全括号
 * 增强：尝试从截断位置恢复部分完成的题目对象
 * @param {string} jsonStr - 可能被截断的 JSON 字符串
 * @returns {Object|null} 修复成功返回解析后的对象，失败返回 null
 */
const repairTruncatedJson = (jsonStr) => {
    let str = jsonStr.trim();

    // 确保以 { 开头
    const firstBrace = str.indexOf('{');
    if (firstBrace === -1) return null;
    if (firstBrace > 0) str = str.substring(firstBrace);

    // 尝试直接解析
    try {
        return JSON.parse(str);
    } catch (e) {
        // 继续修复
    }

    // 尝试语法清洗后解析（处理未加引号的属性名、单引号等 AI 常见错误）
    try {
        return JSON.parse(sanitizeJsonSyntax(str));
    } catch (e) {
        // 继续尝试截断修复
    }

    // 策略：从后往前找最后一个完整的 } 或 ]，在其后截断
    // 这样可以保留已完成的对象，丢弃不完整的部分
    let lastCompleteIdx = -1;
    let depth = 0;
    let inString = false;
    let escape = false;

    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (escape) {
            escape = false;
            continue;
        }
        if (ch === '\\') {
            escape = true;
            continue;
        }
        if (ch === '"') {
            inString = !inString;
            continue;
        }
        if (inString) continue;

        if (ch === '{' || ch === '[') depth++;
        else if (ch === '}' || ch === ']') {
            depth--;
            // depth 回到 0 或正数时，说明一个完整对象/数组刚闭合
            if (depth >= 1) {
                lastCompleteIdx = i;
            }
        }
    }

    // 如果找到了最后一个完整对象的闭合位置，从那里截断
    if (lastCompleteIdx > 0) {
        // 截断到最后一个完整的 } 后面
        let truncated = str.substring(0, lastCompleteIdx + 1);

        // 移除尾部逗号
        truncated = truncated.replace(/,\s*$/, '');

        // 统计未闭合的括号并补全
        let openBraces = 0;
        let openBrackets = 0;
        inString = false;
        escape = false;

        for (let i = 0; i < truncated.length; i++) {
            const ch = truncated[i];
            if (escape) { escape = false; continue; }
            if (ch === '\\') { escape = true; continue; }
            if (ch === '"') { inString = !inString; continue; }
            if (inString) continue;
            if (ch === '{') openBraces++;
            else if (ch === '}') openBraces--;
            else if (ch === '[') openBrackets++;
            else if (ch === ']') openBrackets--;
        }

        for (let i = 0; i < openBrackets; i++) truncated += ']';
        for (let i = 0; i < openBraces; i++) truncated += '}';

        // 尝试解析截断修复后的结果
        let result = null;
        try {
            result = JSON.parse(sanitizeJsonSyntax(truncated));
        } catch (e) {
            // 继续尝试其他方法
        }

        if (result) {
            // 尝试从截断后的残留文本中恢复部分完成的题目
            const remaining = str.substring(lastCompleteIdx + 1);
            const partialQuestion = tryRecoverPartialQuestion(remaining);
            if (partialQuestion && result.questions) {
                result.questions.push(partialQuestion);
                console.warn(
                    'JSON 修复成功（截断到最后一个完整对象 + 语法清洗 + 恢复1道部分完成的题目）'
                );
                notifyAIStatus('JSON 截断自修复成功（含部分题目恢复）', 'success');
            } else {
                console.warn('JSON 修复成功（截断到最后一个完整对象 + 语法清洗）');
                notifyAIStatus('JSON 截断自修复成功', 'success');
            }
            return result;
        }
    }

    // 最后手段：暴力补全
    // 先闭合未完成的字符串
    let repaired = str;
    inString = false;
    escape = false;
    for (let i = 0; i < repaired.length; i++) {
        if (escape) { escape = false; continue; }
        if (repaired[i] === '\\') { escape = true; continue; }
        if (repaired[i] === '"') inString = !inString;
    }
    if (inString) repaired += '"';

    // 移除尾部不完整的部分
    repaired = repaired.replace(/,\s*"[^"]*:?\s*$/, '');
    repaired = repaired.replace(/,\s*$/, '');

    // 补全括号
    let openBraces = 0;
    let openBrackets = 0;
    inString = false;
    escape = false;
    for (let i = 0; i < repaired.length; i++) {
        if (escape) { escape = false; continue; }
        if (repaired[i] === '\\') { escape = true; continue; }
        if (repaired[i] === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (repaired[i] === '{') openBraces++;
        else if (repaired[i] === '}') openBraces--;
        else if (repaired[i] === '[') openBrackets++;
        else if (repaired[i] === ']') openBrackets--;
    }
    for (let i = 0; i < openBrackets; i++) repaired += ']';
    for (let i = 0; i < openBraces; i++) repaired += '}';

    try {
        const result = JSON.parse(sanitizeJsonSyntax(repaired));
        console.warn('JSON 修复成功（暴力补全 + 语法清洗）');
        notifyAIStatus('JSON 截断自修复成功', 'success');
        return result;
    } catch (e) {
        console.warn('JSON 修复失败，原始内容（前200字符）:', str.substring(0, 200));
        notifyAIStatus('JSON 截断自修复失败，已降级到本地数据', 'warning');
        return null;
    }
};

/**
 * 尝试从截断的 JSON 残留文本中恢复部分完成的题目对象
 * 扫描残留文本，如果能提取到问题题干和答案，构建一个简化题目对象
 * @param {string} remaining - 截断后的残留文本（可能包含不完整的题目 JSON）
 * @returns {Object|null} 恢复的题目对象，无法恢复时返回 null
 */
const tryRecoverPartialQuestion = (remaining) => {
    if (!remaining || remaining.length < 50) return null;

    // 尝试提取 "question" 字段的值
    const questionMatch = remaining.match(/"question"\s*:\s*"((?:[^"\\]|\\.)*?)"/);
    const questionText = questionMatch ? questionMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n') : '';

    // 尝试提取 "answer" 字段的值
    const answerMatch = remaining.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*?)"/);
    const answerText = answerMatch ? answerMatch[1].replace(/\\"/g, '"') : '';

    // 尝试提取 "type" 字段的值
    const typeMatch = remaining.match(/"type"\s*:\s*"((?:[^"\\]|\\.)*?)"/);
    const typeText = typeMatch ? typeMatch[1] : '';

    // 至少需要题干和答案才能恢复
    if (!questionText || !answerText) return null;

    return {
        id: 'q-recovered',
        type: typeText || 'single',
        question: questionText,
        options: [],
        answer: answerText,
        explanation: '(题目从截断数据中恢复，部分信息可能不完整)',
        difficulty: 'medium',
        difficultyRationale: '截断恢复，无法准确判定',
        knowledgePointId: '',
        materialId: 'default',
        visualizations: [],
        confidence: 'low'
    };
};

const parseJsonFromText = (text) => {
    if (!text || !text.trim()) {
        throw new SyntaxError('AI 返回内容为空，可能 API Key 无效或请求被拒绝');
    }
    // 优先尝试提取闭合的 ```json ... ``` 代码块
    let jsonStr;
    const jsonBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonBlockMatch) {
        jsonStr = jsonBlockMatch[1].trim();
    } else {
        // 闭合代码块未匹配到，尝试提取未闭合的代码块
        // 场景：max_tokens 截断导致 ```json 后面没有结尾 ```，正则 fallback 到文本末尾
        const unclosedBlockMatch = text.match(/```(?:json)?\s*([\s\S]*)/);
        jsonStr = unclosedBlockMatch ? unclosedBlockMatch[1].trim() : text.trim();
    }

    try {
        return JSON.parse(jsonStr);
    } catch (parseError) {
        // JSON 解析失败，先尝试语法清洗（未加引号的属性名、单引号等 AI 常见错误）
        try {
            return JSON.parse(sanitizeJsonSyntax(jsonStr));
        } catch (e) {
            // 语法清洗无效，继续尝试截断修复
        }
        // 尝试修复截断的 JSON
        const repaired = repairTruncatedJson(jsonStr);
        if (repaired) {
            console.warn('JSON 已自动修复（AI 输出可能被截断或存在语法错误）');
            return repaired;
        }
        throw new SyntaxError(`JSON 解析失败: ${parseError.message}`);
    }
};

/**
 * 验证解析后的 JSON 是否包含有意义的内容
 * 避免从思维链中提取到空对象 {} 或只有空字符串值的残缺 JSON 直接返回。
 * 验证规则：
 *   - 空对象 {} 或空数组 [] 视为无意义
 *   - 对象至少有一个字段值是非空字符串、非空数组或非空对象
 *   - 数组至少有一个元素，且元素本身有有意义的内容
 * @param {*} parsed - JSON.parse 后的值
 * @returns {boolean} 是否包含有意义内容
 */
const hasMeaningfulContent = (parsed) => {
    if (parsed === null || parsed === undefined) return false;
    if (Array.isArray(parsed)) {
        if (parsed.length === 0) return false;
        return parsed.some(item => hasMeaningfulContent(item));
    }
    if (typeof parsed === 'object') {
        const keys = Object.keys(parsed);
        if (keys.length === 0) return false;
        return keys.some(key => {
            const val = parsed[key];
            if (typeof val === 'string' && val.trim().length > 0) return true;
            if (Array.isArray(val) && val.length > 0) return true;
            if (typeof val === 'object' && val !== null && Object.keys(val).length > 0) return true;
            if (typeof val === 'number' && val !== 0) return true;
            if (typeof val === 'boolean') return true;
            return false;
        });
    }
    if (typeof parsed === 'string') return parsed.trim().length > 0;
    return true;
};

/**
 * 从思维链内容中尝试提取结构化 JSON 答案
 * DeepSeek V4 等模型默认开启思维链，思维链可能占满 max_tokens 配额导致 content 为空。
 * 思维链虽然不是正式答案，但通常包含推理过程和最终结论，可以尝试从中恢复 JSON。
 * 提取策略（按优先级）：
 *   1. 提取所有 ```json ... ``` 代码块（可能有多段）
 *   2. 提取裸 JSON 对象 { ... }
 *   3. 提取裸 JSON 数组 [ ... ]
 * 每个候选片段会先尝试直接解析，失败再尝试语法清洗后解析。
 * 解析成功后还会验证字段完整性，空对象/空数组/只有空值的残缺 JSON 不会被返回。
 * @param {string} reasoningContent - 思维链内容
 * @returns {string|null} 提取到的 JSON 字符串，无法提取或内容无意义时返回 null
 */
const extractJsonFromReasoning = (reasoningContent) => {
    if (!reasoningContent || !reasoningContent.trim()) return null;

    // 候选 JSON 片段列表，按优先级排序
    const candidates = [];

    // 1. 提取所有 ```json ... ``` 代码块（可能有多段）
    const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)```/g;
    let blockMatch;
    while ((blockMatch = codeBlockRegex.exec(reasoningContent)) !== null) {
        candidates.push(blockMatch[1].trim());
    }

    // 2. 提取裸 JSON 对象 { ... }（贪婪匹配最后一个 }）
    const jsonObjectMatch = reasoningContent.match(/\{[\s\S]*\}/);
    if (jsonObjectMatch) {
        candidates.push(jsonObjectMatch[0].trim());
    }

    // 3. 提取裸 JSON 数组 [ ... ]
    const jsonArrayMatch = reasoningContent.match(/\[[\s\S]*\]/);
    if (jsonArrayMatch) {
        candidates.push(jsonArrayMatch[0].trim());
    }

    // 逐个尝试解析候选片段，并验证字段完整性
    for (const candidate of candidates) {
        let parsed = null;
        let validStr = candidate;

        // 直接解析
        try {
            parsed = JSON.parse(candidate);
        } catch (e) {
            // 语法清洗后解析（处理未加引号的属性名、单引号等 AI 常见错误）
            try {
                const sanitized = sanitizeJsonSyntax(candidate);
                parsed = JSON.parse(sanitized);
                validStr = sanitized;
            } catch (e2) {
                continue;
            }
        }

        // 验证解析结果是否包含有意义的内容
        if (parsed !== null && hasMeaningfulContent(parsed)) {
            return validStr;
        }
    }

    return null;
};

/**
 * 调用 AI 将思维链内容转化为标准 JSON 格式
 * 当思维链占满输出配额且正则无法提取 JSON 时使用。
 * 策略：将思维链作为输入，要求 AI 直接输出标准 JSON。
 * 注意：DeepSeek V4 转化时仍会开启思维链，需设置较大 max_tokens（8192）保证输出空间。
 * @param {Object} provider - 服务商配置对象
 * @param {string} modelId - 模型 ID
 * @param {string} apiKey - API 密钥
 * @param {string} reasoningContent - 思维链内容
 * @returns {Promise<string|null>} 转化后的 JSON 字符串，失败返回 null
 */
const convertReasoningToJson = async (provider, modelId, apiKey, reasoningContent) => {
    const systemPrompt = '你是一个格式转化助手。请将以下思维链内容转化为标准 JSON 格式。' +
        '要求：\n' +
        '1. 直接输出 JSON，用 ```json``` 代码块包裹，不要添加任何解释或额外说明\n' +
        '2. 必须保留原文中的所有字段，禁止省略、概括或截断任何内容\n' +
        '3. 题目对象必须包含完整字段：question（完整题干）、options（所有选项数组）、answer（答案）、explanation（完整解析）、type（题型）、difficulty（难度）\n' +
        '4. 如果思维链中包含多个题目，输出 JSON 数组，每道题都必须完整包含上述字段\n' +
        '5. 如果思维链是题目解析，输出包含 isCorrect、correctAnswer、explanation、tips 等字段的对象\n' +
        '6. 如果思维链是文档结构信息，输出包含 questionRanges、totalQuestions 等字段的对象\n' +
        '7. 题干和选项必须保留原文全文，包括数学公式、标点符号，禁止缩写\n' +
        '8. 如果某个字段在思维链中确实不存在，用空字符串""或空数组[]填充，不要省略字段名';

    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: reasoningContent }
    ];

    const url = `${provider.apiBaseUrl}/chat/completions`;
    const requestBody = {
        model: modelId,
        messages,
        // 转化时思维链仍会消耗配额，16384 token 保证思维链+完整 JSON 输出空间
        // clamp 到模型 maxOutput 上限，避免小配额模型（如 GLM-4V-Flash 1024）400 错误
        max_tokens: clampMaxTokens(provider, modelId, 16384),
        temperature: 0.1,
        stream: false
    };

    try {
        const response = await fetchWithRetry(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(requestBody)
        }, provider.id);

        if (!response.ok) {
            console.warn('AI 转化思维链失败:', response.status);
            return null;
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';

        if (content.trim()) {
            return content.trim();
        }

        // 转化后 content 仍为空（思维链再次占满配额）
        console.warn('AI 转化思维链时思维链再次占满配额');
        return null;
    } catch (error) {
        console.warn('AI 转化思维链异常:', error.message);
        return null;
    }
};

/**
 * 规范化可视化数据数组
 * 确保 visualizations 字段始终为数组，并过滤掉结构不完整的项
 * 用于 explainer / document-parser agent 返回结果的统一处理
 * @param {*} visualizations - AI 返回的 visualizations 字段（可能为 undefined、数组或非数组）
 * @returns {Array} 规范化后的可视化数据数组，无效时为空数组 []
 */
const normalizeVisualizations = (visualizations) => {
    if (!Array.isArray(visualizations)) {
        return [];
    }
    // 仅保留同时具备 type 和 data 字段的有效项
    return visualizations.filter(item =>
        item && typeof item === 'object' && typeof item.type === 'string' && item.data
    );
};

/**
 * 为题目数组批量标注信心度
 * 用于 AI 解析路径：AI 直接解析成功默认为 high
 * 若题目已有 confidence 则保留（例如从 mergeParseResults 合并时已有标注）
 * @param {Array} questions - 题目数组
 * @param {string} [level='high'] - 信心度等级
 * @returns {Array} 标注信心度后的题目数组
 */
const assignConfidence = (questions, level = 'high') => {
    return (questions || []).map(q => ({
        ...q,
        confidence: q.confidence || level
    }));
};

// ==================== 便捷业务函数 ====================

/**
 * 生成学习计划
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {Array} materials - 学习资料列表
 * @param {string} examDate - 考试日期（ISO 格式字符串）
 * @returns {Promise<Object>} 学习计划对象，包含知识点和时间安排
 */
export const generatePlan = async (agentConfig, materials = [], examDate = '') => {
    const systemPrompt = '你是一位专业的学习规划师，擅长根据学习资料和考试日期制定科学的学习计划。' +
        '请返回 JSON 格式的学习计划，包含 id、title、createdAt、knowledgePoints、estimatedDays、totalMinutes 字段。';

    const userPrompt = `请根据以下信息生成详细的学习计划。\n考试日期: ${examDate}\n` +
        `学习资料: ${JSON.stringify(materials)}\n` +
        '请确保知识点有合理的学习顺序和时间安排，返回纯 JSON 格式。';

    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
    ];

    try {
        const content = await callAI(agentConfig, messages);
        return parseJsonFromText(content);
    } catch (error) {
        console.warn('生成学习计划失败，降级到 Mock 数据:', error);
        return mockGeneratePlan(materials);
    }
};

/**
 * 生成题目
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {string|Object} knowledgePoint - 知识点 ID 或知识点对象
 * @param {number} count - 题目数量
 * @param {string} difficulty - 难度等级（easy/medium/hard）
 * @returns {Promise<Array>} 题目列表数组
 */
export const generateQuestions = async (agentConfig, knowledgePoint, count = 5, difficulty = 'medium') => {
    const kpDesc = typeof knowledgePoint === 'string' ? knowledgePoint : JSON.stringify(knowledgePoint);
    const userPrompt = `请为知识点 "${kpDesc}" 生成 ${count} 道难度为 ${difficulty} 的选择题。\n` +
        '每道题包含 id、type、question、options、answer、explanation、knowledgePointId、difficulty 字段。\n' +
        '返回 JSON 数组格式。';

    const messages = [
        { role: 'system', content: quizMasterPrompt },
        { role: 'user', content: userPrompt }
    ];

    try {
        const content = await callAI(agentConfig, messages, getAgentOptions('quiz-master'));
        return parseJsonFromText(content);
    } catch (error) {
        console.warn('生成题目失败，降级到 Mock 数据:', error);
        const kpId = typeof knowledgePoint === 'string' ? knowledgePoint : knowledgePoint?.id;
        return mockGenerateQuestions(kpId, count);
    }
};

/**
 * 解析题目（讲解用户答案对错及原理）
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {Object} question - 题目对象
 * @param {string} userAnswer - 用户提交的答案
 * @returns {Promise<Object>} 解析结果，包含 isCorrect、correctAnswer、explanation、tips、visualizations
 */
export const explainQuestion = async (agentConfig, question, userAnswer) => {
    const userPrompt = `请解析以下题目，用户的答案是: ${userAnswer}\n` +
        `题目信息: ${JSON.stringify(question)}\n` +
        '请返回 JSON 格式，包含 isCorrect、correctAnswer、explanation、tips、visualizations 字段。';

    const messages = [
        { role: 'system', content: explainerPrompt },
        { role: 'user', content: userPrompt }
    ];

    try {
        const content = await callAI(agentConfig, messages, getAgentOptions('explainer'));
        const parsed = parseJsonFromText(content);
        // 规范化 visualizations 字段：AI 未返回或格式错误时默认为空数组
        return {
            ...parsed,
            visualizations: normalizeVisualizations(parsed.visualizations)
        };
    } catch (error) {
        console.warn('解析题目失败，降级到 Mock 数据:', error);
        return mockExplainQuestion(question, userAnswer);
    }
};

/**
 * 按知识点和题型生成题目
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {Object} knowledgePoint - 知识点对象 { id, name, description }
 * @param {string[]} types - 题型数组 ['single', 'truefalse', 'fillblank', 'essay', 'calculation']
 * @param {number} count - 每种题型生成的题目数量
 * @param {string} materialId - 题目所属文档 ID
 * @returns {Promise<Array>} 题目列表数组
 */
export const generateQuestionsByKnowledgePoint = async (
    agentConfig,
    knowledgePoint,
    types = ['single'],
    count = 3,
    materialId = 'manual'
) => {
    const typeLabels = {
        single: '单选题',
        multiple: '多选题',
        truefalse: '判断题',
        fillblank: '填空题',
        essay: '简答题',
        calculation: '计算题'
    };
    const selectedTypes = types.filter(t => typeLabels[t]).map(t => `${t}(${typeLabels[t]})`).join('、');

    const userPrompt = `请为以下知识点生成 ${count} 道练习题。\n` +
        `知识点: ${JSON.stringify(knowledgePoint)}\n` +
        `要求题型: ${selectedTypes}\n` +
        `题目所属文档ID: ${materialId}\n` +
        '请确保题型分布均衡（如果指定多种题型，则每种题型约 ' + count + ' 道），返回 JSON 数组。';

    const messages = [
        { role: 'system', content: generateQuestionsPrompt },
        { role: 'user', content: userPrompt }
    ];

    try {
        const content = await callAI(agentConfig, messages, getAgentOptions('question-generator'));
        const parsed = parseJsonFromText(content);
        const questions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        return assignConfidence(
            questions.map((q, idx) => ({
                ...q,
                id: `q-${Date.now()}-${idx}`,
                knowledgePointId: knowledgePoint.id,
                materialId: q.materialId || materialId
            }))
        );
    } catch (error) {
        console.warn('按知识点生成题目失败:', error);
        return [];
    }
};

/**
 * AI 批改用户答案
 * 当用户答案与标准答案不完全一致时，由 AI 判断是否存在等价表达
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {Object} question - 题目对象
 * @param {string} userAnswer - 用户答案
 * @returns {Promise<{isCorrect: boolean, score: number, feedback: string}>}
 */
export const gradeAnswer = async (agentConfig, question, userAnswer) => {
    const userPrompt = `请判断用户答案是否正确。\n` +
        `题目: ${JSON.stringify({
            question: question.question,
            type: question.type,
            options: question.options,
            answer: question.answer,
            explanation: question.explanation
        })}\n` +
        `用户答案: ${userAnswer}\n` +
        '请返回 JSON 格式。';

    const messages = [
        { role: 'system', content: gradeAnswerPrompt },
        { role: 'user', content: userPrompt }
    ];

    try {
        const content = await callAI(agentConfig, messages, getAgentOptions('answer-grader'));
        const parsed = parseJsonFromText(content);
        return {
            isCorrect: Boolean(parsed.isCorrect),
            score: Number(parsed.score) || 0,
            feedback: parsed.feedback || 'AI 批改完成'
        };
    } catch (error) {
        console.warn('AI 批改失败:', error);
        return {
            isCorrect: false,
            score: 0,
            feedback: 'AI 批改失败，已按标准答案判定为错误'
        };
    }
};

/**
 * 获取督学消息（鼓励或提醒）
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {Object} context - 学习上下文（学习时长、进度等）
 * @returns {Promise<string>} 督学消息文本
 */
export const getSuperviseMessage = async (agentConfig, context = {}) => {
    const userPrompt = `根据当前学习状态，给出一条鼓励或提醒的监督消息。\n` +
        `学习上下文: ${JSON.stringify(context)}`;

    const messages = [
        { role: 'system', content: supervisorPrompt },
        { role: 'user', content: userPrompt }
    ];

    try {
        const content = await callAI(agentConfig, messages, getAgentOptions('supervisor'));
        // supervisorPrompt 输出 JSON 格式，提取 message 字段
        try {
            const parsed = parseJsonFromText(content);
            return parsed.message || content;
        } catch (jsonError) {
            // JSON 解析失败时直接返回原始文本
            return content;
        }
    } catch (error) {
        console.warn('获取督学消息失败，降级到 Mock 数据:', error);
        return mockGetSuperviseMessage(context);
    }
};

/** 每个分块的最大字符数（用于分块解析） */
const DOC_CHUNK_SIZE = 12000;
/** 分块之间的重叠字符数，避免题目跨越两个分块时被遗漏 */
const DOC_CHUNK_OVERLAP = 500;
/** 图片页标记正则：用于检测并按页拆分带 [[PAGE-N]] 标记的文档 */
const PAGE_MARKER_REGEX = /\[\[PAGE-(\d+)\]\]/;

/**
 * 按页拆分带 [[PAGE-N]] 标记的文档
 * 当文档来自 PDF/Word 图片 OCR 路径时，每页内容已通过 [[PAGE-N]] 分隔
 * 按页拆分让主 AI 每次只处理一页，避免大文档输出 JSON 被截断
 * @param {string} text - 带 [[PAGE-N]] 标记的文档
 * @returns {string[]} 按页拆分的文本块数组，每块保留 [[PAGE-N]] 标记
 */
const splitByPageMarkers = (text) => {
    if (!text || !PAGE_MARKER_REGEX.test(text)) return [];

    // 重置 lastIndex（test 会修改）
    PAGE_MARKER_REGEX.lastIndex = 0;

    // 用 [[PAGE-N]] 作为分隔符，但保留标记在每块开头
    const parts = text.split(/(\[\[PAGE-\d+\]\])/);
    const chunks = [];
    let currentChunk = '';

    for (const part of parts) {
        if (/^\[\[PAGE-\d+\]\]$/.test(part)) {
            // 遇到新的页码标记，先把累积的内容作为一块
            if (currentChunk.trim()) {
                chunks.push(currentChunk.trim());
            }
            currentChunk = part;
        } else {
            currentChunk += part;
        }
    }
    if (currentChunk.trim()) {
        chunks.push(currentChunk.trim());
    }

    return chunks.filter(c => c.trim().length > 50);
};

/**
 * 题号边界正则：用于在固定长度切分时找到最近的题目起始位置
 * 支持 1. / 1、 / (1) / Q1. / ① / 一、 等多种格式
 */
const QUESTION_BOUNDARY_REGEX = /(?:\n|^)\s*(?:\d+|[一二三四五六七八九十]{1,3}|[（(]\d+[)）]|[Qq]\d+|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳])[.、．：:)]\s/g;

/**
 * 按标题/模块拆分文档文本为多个 chunk
 * 优先按 Markdown 标题或数字标题拆分，固定长度切分时按题目边界对齐
 * @param {string} text - 文档全文
 * @returns {string[]} 文本块数组
 */
const splitDocumentIntoChunks = (text) => {
    const chunks = [];

    // 优先级 1：检测 [[PAGE-N]] 标记，按页拆分（来自图片 OCR 路径）
    // 按页拆分让主 AI 每次只处理一页，避免大文档输出 JSON 被截断
    const pageChunks = splitByPageMarkers(text);
    if (pageChunks.length > 1) {
        console.log(`[splitDocument] 检测到 ${pageChunks.length} 个 [[PAGE-N]] 标记，按页拆分`);
        return pageChunks;
    }

    // 优先级 2：按标题行拆分：##、模块、单元、章节、第x章 等
    const headingRegex = /(?:\n|\r|^)(?:#{1,3}\s+|\d+[.、]\s*[^\n]+|第[一二三四五六七八九十\d]+章|模块[一二三四五六七八九十\d]+|单元[一二三四五六七八九十\d]+)[\s\S]*?(?=\n(?:#{1,3}\s+|\d+[.、]\s*[^\n]+|第[一二三四五六七八九十\d]+章|模块[一二三四五六七八九十\d]+|单元[一二三四五六七八九十\d]+)|$)/g;
    const matches = text.match(headingRegex);

    if (matches && matches.length > 1) {
        // 合并可能的小 chunk，使其接近 DOC_CHUNK_SIZE
        let currentChunk = '';
        for (const match of matches) {
            if ((currentChunk + match).length > DOC_CHUNK_SIZE && currentChunk.length > 0) {
                chunks.push(currentChunk.trim());
                currentChunk = match;
            } else {
                currentChunk += '\n' + match;
            }
        }
        if (currentChunk.trim()) chunks.push(currentChunk.trim());
    } else {
        // 无法按标题拆分时，按题目边界对齐切分，并添加分块重叠
        let cursor = 0;
        while (cursor < text.length) {
            // 如果剩余文本不足一个 chunk，直接收尾
            if (cursor + DOC_CHUNK_SIZE >= text.length) {
                const tail = text.substring(cursor).trim();
                if (tail) chunks.push(tail);
                break;
            }

            // 在 [cursor + DOC_CHUNK_SIZE*0.6, cursor + DOC_CHUNK_SIZE*1.2] 范围内
            // 寻找最近的题目边界，避免切断题目
            const searchStart = cursor + Math.floor(DOC_CHUNK_SIZE * 0.6);
            const searchEnd = Math.min(cursor + Math.floor(DOC_CHUNK_SIZE * 1.2), text.length);
            const searchRegion = text.substring(searchStart, searchEnd);

            // 查找该区域内所有的题目边界
            const boundaryIndices = [];
            let m;
            const regex = new RegExp(QUESTION_BOUNDARY_REGEX.source, 'g');
            while ((m = regex.exec(searchRegion)) !== null) {
                // 边界在原文中的绝对位置
                boundaryIndices.push(searchStart + m.index + (m[0].length - m[0].trimStart().length));
            }

            if (boundaryIndices.length > 0) {
                // 优先选择接近 DOC_CHUNK_SIZE 的边界
                const targetEnd = cursor + DOC_CHUNK_SIZE;
                let bestBoundary = boundaryIndices[0];
                let bestDist = Math.abs(boundaryIndices[0] - targetEnd);
                for (const idx of boundaryIndices) {
                    const dist = Math.abs(idx - targetEnd);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestBoundary = idx;
                    }
                }
                const chunk = text.substring(cursor, bestBoundary).trim();
                if (chunk) chunks.push(chunk);
                // 下一块从 bestBoundary 往前回退 DOC_CHUNK_OVERLAP 字符开始，
                // 确保被切分的题目不会丢失上下文（但不会回退到当前 chunk 之前）
                cursor = Math.max(bestBoundary - DOC_CHUNK_OVERLAP, cursor + 1);
            } else {
                // 区域内未找到题目边界，回退到固定长度切分
                const chunk = text.substring(cursor, cursor + DOC_CHUNK_SIZE).trim();
                if (chunk) chunks.push(chunk);
                cursor += DOC_CHUNK_SIZE - DOC_CHUNK_OVERLAP;
            }
        }
    }

    return chunks.filter(c => c.trim().length > 100);
};

/**
 * 合并多个分块解析结果，并重新生成全局唯一 ID
 * @param {Object[]} results - 各分块的解析结果数组
 * @param {string} materialId - 题目所属文档 ID
 * @returns {Object} 合并后的 { knowledgePoints, questions }
 */
const mergeParseResults = (results, materialId) => {
    const knowledgePoints = [];
    const questions = [];
    // 用于跨分块去重：记录已见过的题干（取前 80 字符做模糊匹配）
    const seenQuestionStems = new Set();

    results.forEach((result) => {
        const chunkKnowledgePoints = result.knowledgePoints || [];
        const chunkQuestions = result.questions || [];

        // 为该分块的知识点重新分配全局 ID
        const localToGlobalKpId = new Map();
        chunkKnowledgePoints.forEach((kp, idx) => {
            const localId = kp.id || `kp-${idx}`;
            const globalId = `kp-${knowledgePoints.length + idx + 1}`;
            localToGlobalKpId.set(localId, globalId);
            knowledgePoints.push({ ...kp, id: globalId });
        });

        chunkQuestions.forEach((q, idx) => {
            const globalKpId = localToGlobalKpId.get(q.knowledgePointId) || knowledgePoints[0]?.id;
            // 分块重叠去重：题干前 80 字符去空白后相同视为重复题
            const stemKey = (q.question || '').replace(/\s+/g, '').substring(0, 80).toLowerCase();
            if (stemKey && seenQuestionStems.has(stemKey)) {
                return; // 跳过重复题
            }
            if (stemKey) {
                seenQuestionStems.add(stemKey);
            }
            questions.push({
                ...q,
                id: `q-${questions.length + idx + 1}`,
                knowledgePointId: globalKpId,
                materialId: q.materialId || materialId,
                // 规范化 visualizations 字段，AI 未返回或格式错误时默认为空数组
                visualizations: normalizeVisualizations(q.visualizations),
                // AI 分块解析结果，信心度默认 high（保留已有标注）
                confidence: q.confidence || 'high'
            });
        });
    });

    // 知识点按名称去重
    const uniqueKps = [];
    const seenNames = new Set();
    knowledgePoints.forEach(kp => {
        const key = (kp.name || '').trim().toLowerCase();
        if (key && !seenNames.has(key)) {
            seenNames.add(key);
            uniqueKps.push(kp);
        } else if (!key) {
            uniqueKps.push(kp);
        }
    });

    // 重新修正所有知识点 ID 和题目关联
    const finalKpMap = new Map();
    uniqueKps.forEach((kp, idx) => {
        finalKpMap.set(kp.id, `kp-${idx + 1}`);
        kp.id = `kp-${idx + 1}`;
    });

    const finalQuestions = questions.map((q, idx) => ({
        ...q,
        id: `q-${idx + 1}`,
        knowledgePointId: finalKpMap.get(q.knowledgePointId) || uniqueKps[0]?.id,
        materialId: q.materialId || materialId
    }));

    return { knowledgePoints: uniqueKps, questions: finalQuestions };
};

/**
 * 使用 AI 解析文档，提取知识点和题目
 * 对大文档自动分块解析，避免超出模型上下文/输出限制
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @param {string} text - 文档提取后的纯文本内容
 * @param {string} documentType - 文档类型（如 'pdf'、'docx'）
 * @param {string} materialId - 题目所属文档 ID
 * @returns {Promise<Object>} 解析结果 { knowledgePoints, questions }
 */
export const parseDocumentWithAI = async (agentConfig, text, documentType = 'text', materialId = 'default') => {
    const chunks = splitDocumentIntoChunks(text);
    console.log(`文档分块数量: ${chunks.length}, 总字符数: ${text.length}`);

    // 如果文档很短，直接一次解析
    if (chunks.length <= 1) {
        const userPrompt = `文档类型: ${documentType}\n` +
            `题目所属文档ID: ${materialId}\n` +
            `文档内容:\n${text}\n\n` +
            '请提取知识点和生成题目。';

        const messages = [
            { role: 'system', content: documentParsePrompt },
            { role: 'user', content: userPrompt }
        ];

        const content = await callAI(agentConfig, messages, getAgentOptions('document-parser'));
        const parsed = parseJsonFromText(content);
        // 规范化每个题目的 visualizations 字段，并标注 AI 解析信心度为 high
        let normalizedQuestions = assignConfidence(
            (parsed.questions || []).map(q => ({
                ...q,
                visualizations: normalizeVisualizations(q.visualizations)
            }))
        );

        // 兜底：如果整文档有 [[PAGE-N]] 标记但 AI 没输出 imageIndex，
        // 按题目在文档中出现的顺序，依次匹配 [[PAGE-N]] 标记的页码
        // 这种情况发生在文档较短未分块，但仍有多页图片标记时
        const allPageMarkers = text.match(/\[\[PAGE-\d+\]\]/g) || [];
        if (allPageMarkers.length > 0 && normalizedQuestions.length > 0) {
            normalizedQuestions = normalizedQuestions.map((q, idx) => {
                if (q.imageIndex !== undefined && q.imageIndex !== null && q.imageIndex !== 0) {
                    return q;
                }
                // 简单兜底：按题目序号对页码取模（不精确但优于空）
                const pageIdx = Math.min(idx % allPageMarkers.length + 1, allPageMarkers.length);
                return { ...q, imageIndex: pageIdx };
            });
        }

        return { ...parsed, questions: normalizedQuestions };
    }

    // 分块解析：分块之间主动延迟，避免触发服务商速率限制
    const parseResults = [];
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    for (let i = 0; i < chunks.length; i++) {
        if (i > 0) {
            // 智谱免费模型约 5-10 QPS，每块之间等待 300ms 降低触发概率
            await delay(300);
        }

        const chunk = chunks[i];
        // 从 chunk 开头提取 [[PAGE-N]] 标记中的页码 N
        // 用于兜底：如果 AI 没输出 imageIndex 字段，用这个 N 作为该 chunk 所有题目的 imageIndex
        const pageMatch = chunk.match(/^\[\[PAGE-(\d+)\]\]/);
        const chunkPageNum = pageMatch ? parseInt(pageMatch[1], 10) : null;

        const userPrompt = `文档类型: ${documentType}\n` +
            `题目所属文档ID: ${materialId}\n` +
            `这是文档的第 ${i + 1}/${chunks.length} 部分。` +
            (chunkPageNum ? `本部分对应原文第 ${chunkPageNum} 页。\n` : '\n') +
            `文档内容:\n${chunk}\n\n` +
            '请提取本部分的知识点和题目。';

        const messages = [
            { role: 'system', content: documentParsePrompt },
            { role: 'user', content: userPrompt }
        ];

        const content = await callAI(agentConfig, messages, getAgentOptions('document-parser'));
        console.log(`分块 ${i + 1}/${chunks.length} 返回长度: ${content.length}`);
        const result = parseJsonFromText(content);
        // 兜底：如果 AI 没输出 imageIndex，但本 chunk 有 [[PAGE-N]] 标记，则用页码 N 填充
        // 这保证了即使 AI 忽略 imageIndex 字段，题目也能关联到对应页的图片
        if (chunkPageNum && result.questions) {
            result.questions = result.questions.map(q => {
                if (q.imageIndex === undefined || q.imageIndex === null || q.imageIndex === 0) {
                    return { ...q, imageIndex: chunkPageNum };
                }
                return q;
            });
        }
        parseResults.push(result);
    }

    const merged = mergeParseResults(parseResults, materialId);
    console.log('分块解析合并完成:', {
        knowledgePoints: merged.knowledgePoints.length,
        questions: merged.questions.length
    });
    return merged;
};

/**
 * 带用户提示的重新解析文档
 * 当用户对初次解析结果不满意时，可提供格式提示让 AI 重新解析同一文档。
 * 使用增强后的 prompt（basePrompt + userHints），并以较低温度保证输出稳定。
 * @param {Object} agentConfig - AI 配置 { providerId, modelId, apiKey }
 * @param {string} text - 文档文本内容
 * @param {string} ext - 文件扩展名（如 'pdf'、'docx'）
 * @param {string} materialId - 素材 ID
 * @param {string[]} userHints - 用户提供的格式提示数组
 * @returns {Promise<Object>} 解析结果 { knowledgePoints, questions, _reParsed, _userHints }
 */
export const reParseDocument = async (agentConfig, text, ext, materialId, userHints) => {
    const { providerId, apiKey } = agentConfig;
    const provider = getProviderById(providerId);
    if (!provider) {
        throw new Error(`未知 AI 厂商: ${providerId}`);
    }
    if (!apiKey) {
        throw new Error('API Key 未配置');
    }

    // 构建带用户提示的增强 prompt
    const enhancedPrompt = buildReParsePrompt(documentParsePrompt, userHints);

    // 增大 max_tokens，因为用户提示可能让 AI 解析更详细
    const maxTokens = 32768;
    const messages = [
        { role: 'system', content: enhancedPrompt },
        { role: 'user', content: `请重新解析以下文档内容：\n\n文档类型: ${ext}\n题目所属文档ID: ${materialId}\n\n${text}` }
    ];

    const content = await callAI(agentConfig, messages, {
        maxTokens,
        temperature: 0.1
    });

    const result = parseJsonFromText(content);
    // 标注为重新解析，携带用户提示信息
    result._reParsed = true;
    result._userHints = userHints;
    // 规范化每个题目的 visualizations 字段，并标注信心度
    result.questions = assignConfidence(
        (result.questions || []).map(q => ({
            ...q,
            visualizations: normalizeVisualizations(q.visualizations)
        }))
    );
    return result;
};

// ==================== Mock 降级函数 ====================

/**
 * 生成 Mock 学习计划
 * @param {Array} materials - 学习资料列表
 * @returns {Object} Mock 学习计划对象
 */
export const mockGeneratePlan = (materials = []) => {
    return {
        id: `plan-${Date.now()}`,
        title: materials.length > 0 ? `${materials[0].name}学习计划` : '电路分析学习计划',
        createdAt: new Date().toISOString(),
        knowledgePoints: sampleKnowledgePoints.map(kp => ({
            ...kp,
            // 随机分配未来 7 天内的学习日期
            scheduledDate: new Date(Date.now() + Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        })),
        estimatedDays: 14,
        totalMinutes: sampleKnowledgePoints.reduce((sum, kp) => sum + kp.estimatedTime, 0)
    };
};

/**
 * 生成 Mock 题目
 * @param {string} knowledgePointId - 知识点 ID，为空时返回全部题目
 * @param {number} count - 题目数量
 * @returns {Array} Mock 题目列表
 */
export const mockGenerateQuestions = (knowledgePointId, count = 5) => {
    let questions = sampleQuestions;
    if (knowledgePointId) {
        questions = sampleQuestions.filter(q => q.knowledgePointId === knowledgePointId);
    }
    return questions.slice(0, count);
};

/**
 * 生成 Mock 题目解析
 * @param {Object} question - 题目对象
 * @param {string} userAnswer - 用户答案
 * @returns {Object} Mock 解析结果
 */
export const mockExplainQuestion = (question, userAnswer) => {
    const isCorrect = userAnswer === question.answer;
    return {
        isCorrect,
        correctAnswer: question.answer,
        explanation: question.explanation,
        tips: isCorrect
            ? '回答正确！继续保持！'
            : '不要灰心，仔细看一下解析，理解其中的原理后再试试类似题目。',
        // Mock 模式默认不生成可视化数据
        visualizations: []
    };
};

/**
 * 生成 Mock 督学消息
 * @param {Object} context - 学习上下文（Mock 模式下未使用）
 * @returns {string} 随机督学消息
 */
export const mockGetSuperviseMessage = (_context = {}) => {
    const messages = [
        '专注学习，你已经坚持了5分钟了，继续加油！',
        '不要刷手机哦，学习需要专注。',
        '休息一下眼睛，看看远处，然后继续学习吧！',
        '今天的目标完成了多少了？进度不错，继续保持！',
        '错题本里的题目复习了吗？温故而知新。',
        '学习累了可以站起来活动一下，喝杯水。',
        '已经学习很久了，要不要做几道题检验一下？',
        '坚持就是胜利，你离目标又近了一步！'
    ];

    return messages[Math.floor(Math.random() * messages.length)];
};

// ==================== 多模态 AI（视觉识别题目）====================

/**
 * 检查 Agent 配置的模型是否支持多模态视觉输入
 * 通过查询 aiProviders 中的模型 supportsVision 字段判断
 * @param {Object} agentConfig - Agent 配置 { providerId, modelId, apiKey }
 * @returns {boolean} 是否支持视觉输入
 */
export const isMultimodalModel = (agentConfig) => {
    if (!agentConfig || !agentConfig.providerId || !agentConfig.modelId) {
        return false;
    }
    const provider = getProviderById(agentConfig.providerId);
    if (!provider) return false;
    const model = provider.models.find(m => m.id === agentConfig.modelId);
    return Boolean(model?.supportsVision);
};

/** 视觉 AI 单次最多处理的图片数量（避免单次请求图片过多导致超时或超限） */
const MAX_IMAGES_PER_REQUEST = 5;

/**
 * 将图片数组转换为 OpenAI 多模态消息 content 数组
 * @param {string[]} images - base64 data URL 数组
 * @param {string} textPrompt - 文本提示
 * @returns {Array} OpenAI content 数组
 */
const buildMultimodalContent = (images, textPrompt) => {
    const content = [{ type: 'text', text: textPrompt }];
    for (const img of images) {
        content.push({
            type: 'image_url',
            image_url: { url: img }
        });
    }
    return content;
};

/**
 * 阶段 1：视觉 AI 将图片转写为 Markdown 文本（OCR 转写）
 * 逐页调用多模态 AI，把每页图片转成紧凑的 Markdown 文本（纯文本+LaTeX 公式）
 * 设计目标：输出紧凑，适配小配额视觉模型（如 GLM-4V-Flash 1024 token）
 * 不做结构化解析，只做纯文本转写，后续由主 AI（大配额）做结构化解析
 * @param {Object} agentConfig - 视觉 AI 配置（必须支持多模态）
 * @param {string[]} images - base64 data URL 数组（每张为文档一页）
 * @param {string} materialId - 题目所属文档 ID（仅用于日志）
 * @returns {Promise<string>} 合并后的 Markdown 文本（各页用 --- 分隔）
 */
export const parseImagesToMarkdown = async (agentConfig, images, _materialId = 'image-source') => {
    if (!images || images.length === 0) {
        return '';
    }

    if (!isMultimodalModel(agentConfig)) {
        throw new Error('当前 AI 模型不支持多模态视觉输入，无法识别图片');
    }

    console.log(`图片 OCR 转写：共 ${images.length} 页，逐页转写为 Markdown`);

    const markdownParts = [];
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    for (let i = 0; i < images.length; i++) {
        if (i > 0) {
            // 逐页延迟 500ms，避免触发速率限制
            await delay(500);
        }

        const userPrompt = `这是文档的第 ${i + 1}/${images.length} 页。请将图片中的内容完整转写为 Markdown。`;

        const messages = [
            { role: 'system', content: imageToMarkdownPrompt },
            { role: 'user', content: buildMultimodalContent([images[i]], userPrompt) }
        ];

        try {
            // OCR 转写不需要 document-parser 的大配额，用默认配额即可（clamp 自动限制）
            const content = await callAI(agentConfig, messages, {
                maxTokens: DEFAULT_MAX_TOKENS,
                temperature: 0.1
            });
            console.log(`第 ${i + 1}/${images.length} 页 OCR 转写完成，长度: ${content.length}`);
            // 在每页 Markdown 前插入 [[PAGE-N]] 标记，供阶段 2 主 AI 引用图片序号
            markdownParts.push(`[[PAGE-${i + 1}]]\n${content.trim()}`);
        } catch (error) {
            console.warn(`第 ${i + 1}/${images.length} 页 OCR 转写失败:`, error.message);
            // 单页失败不影响其他页，用占位符标记（仍保留页码标记）
            markdownParts.push(`[[PAGE-${i + 1}]]\n<!-- 第 ${i + 1} 页 OCR 转写失败: ${error.message} -->`);
        }
    }

    return markdownParts.join('\n\n---\n\n');
};

/**
 * 使用多模态 AI 识别图片中的题目（两阶段解析）
 *
 * 阶段 1：视觉 AI（agentConfig）把每页图片转写为 Markdown 文本
 *         —— 输出紧凑（纯文本+LaTeX），适配小配额视觉模型（如 GLM-4V-Flash 1024 token）
 * 阶段 2：主 AI（textAgentConfig）从合并的 Markdown 解析出结构化题目 JSON
 *         —— 配额充足（如 32768 token），JSON 完整不截断
 *
 * 若 textAgentConfig 未配置，回退到单阶段（视觉 AI 直接输出 JSON，可能截断）
 * @param {Object} agentConfig - 视觉 AI 配置（必须支持多模态）
 * @param {string[]} images - base64 data URL 数组
 * @param {string} materialId - 题目所属文档 ID
 * @param {Object} [textAgentConfig] - 主 AI 配置（阶段 2 使用，配额大）
 * @returns {Promise<Object>} 识别结果 { knowledgePoints, questions }
 */
export const parseImagesWithAI = async (agentConfig, images, materialId = 'image-source', textAgentConfig = null) => {
    if (!images || images.length === 0) {
        return { knowledgePoints: [], questions: [] };
    }

    if (!isMultimodalModel(agentConfig)) {
        throw new Error('当前 AI 模型不支持多模态视觉输入，无法识别图片题目');
    }

    // 判断是否有可用的主 AI 做阶段 2 结构化解析
    const hasTextAgent = textAgentConfig && isAIConfigured(textAgentConfig);

    if (hasTextAgent) {
        // ========== 两阶段解析：视觉 AI 转 Markdown → 主 AI 结构化解析 ==========
        console.log('两阶段图片解析：视觉 AI OCR 转写 → 主 AI 结构化解析');

        // 阶段 1：视觉 AI 把每页图片转写为 Markdown
        const markdown = await parseImagesToMarkdown(agentConfig, images, materialId);

        if (!markdown.trim()) {
            console.warn('视觉 AI OCR 转写返回空内容');
            return { knowledgePoints: [], questions: [], rawMarkdown: '' };
        }

        console.log(`OCR 转写完成，Markdown 总长度: ${markdown.length} 字符，交由主 AI 结构化解析`);

        // 阶段 2：主 AI 从 Markdown 解析结构化题目（复用 parseDocumentWithAI，已含分块/合并/规范化）
        const structured = await parseDocumentWithAI(textAgentConfig, markdown, 'pdf-image', materialId);
        // 附加 OCR 转写的 Markdown，供原文预览展示
        return { ...structured, rawMarkdown: markdown };
    }

    // ========== 单阶段回退：视觉 AI 直接输出结构化 JSON（可能因配额小而截断） ==========
    console.warn('未配置主 AI，视觉 AI 直接输出结构化 JSON（小配额模型可能截断）');

    // 分批处理图片，避免单次请求图片过多导致超时或超限
    const batches = [];
    for (let i = 0; i < images.length; i += MAX_IMAGES_PER_REQUEST) {
        batches.push(images.slice(i, i + MAX_IMAGES_PER_REQUEST));
    }

    console.log(`图片题识别（单阶段）：共 ${images.length} 张图片，分 ${batches.length} 批处理`);

    const parseResults = [];
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    for (let i = 0; i < batches.length; i++) {
        if (i > 0) {
            await delay(500);
        }

        const batch = batches[i];
        // 单阶段路径：每道题的 imageIndex 字段填本批次内的图片序号（1-based），
        // 合并时由外层（parseQuestionFile）转换为全局序号
        const batchStartIndex = i * MAX_IMAGES_PER_REQUEST;
        const textPrompt = `这是文档中的第 ${i + 1}/${batches.length} 批图片（共 ${batch.length} 张，对应文档第 ${batchStartIndex + 1} - ${batchStartIndex + batch.length} 张图）。\n` +
            `题目所属文档ID: ${materialId}\n` +
            '请识别图片中的所有题目（包括题干、选项、答案、解析），并按 JSON Schema 输出。\n' +
            '注意：图片可能包含电路图、公式、表格等，请尽量识别并描述。\n' +
            `请务必为每道题填写 imageIndex 字段：第 1 张图中的题填 ${batchStartIndex + 1}，第 2 张图中的题填 ${batchStartIndex + 2}，以此类推。`;

        const messages = [
            { role: 'system', content: documentParsePrompt },
            { role: 'user', content: buildMultimodalContent(batch, textPrompt) }
        ];

        try {
            const content = await callAI(agentConfig, messages, getAgentOptions('document-parser'));
            console.log(`图片批次 ${i + 1}/${batches.length} 返回长度: ${content.length}`);
            const result = parseJsonFromText(content);
            parseResults.push(result);
        } catch (error) {
            console.warn(`图片批次 ${i + 1}/${batches.length} 识别失败:`, error);
        }
    }

    // 合并各批次结果
    if (parseResults.length === 0) {
        return { knowledgePoints: [], questions: [] };
    }
    if (parseResults.length === 1) {
        const singleResult = parseResults[0];
        const normalizedQuestions = assignConfidence(
            (singleResult.questions || []).map(q => ({
                ...q,
                visualizations: normalizeVisualizations(q.visualizations)
            }))
        );
        return { ...singleResult, questions: normalizedQuestions };
    }
    return mergeParseResults(parseResults, materialId);
};

// ==================== 两阶段 AI 解析 ====================

/**
 * 阶段 1：提取文档结构（题目边界定位）
 * 只分析文档中题目的位置边界，不解析具体内容
 * @param {Object} agentConfig - AI 配置 { providerId, modelId, apiKey }
 * @param {string} text - 文档原文
 * @returns {Promise<Object>} 结构信息 { questionRanges, answerSection, totalQuestions, numberingFormat }
 */
export const extractDocumentStructure = async (agentConfig, text) => {
    const { providerId, apiKey } = agentConfig;
    const provider = getProviderById(providerId);
    if (!provider) {
        throw new Error(`未知 AI 厂商: ${providerId}`);
    }
    if (!apiKey) {
        throw new Error('API Key 未配置');
    }

    const { structureExtractionPrompt } = await import('../config/agentPrompts.js');

    // DeepSeek V4 等模型默认开启思维链，思维链会消耗 max_tokens 配额，
    // 4096 token 易被思维链占满导致 content 为空，提高到 8192 保证输出空间
    const maxTokens = 8192;
    const temperature = 0.1;

    const messages = [
        { role: 'system', content: structureExtractionPrompt },
        { role: 'user', content: text }
    ];

    const rawResponse = await callAI(agentConfig, messages, {
        maxTokens,
        temperature
    });

    const parsed = parseJsonFromText(rawResponse);
    const structure = parsed.data || parsed;

    return {
        questionRanges: structure.questionRanges || [],
        answerSection: structure.answerSection || { exists: false },
        totalQuestions: structure.totalQuestions || 0,
        numberingFormat: structure.numberingFormat || '1.'
    };
};

/**
 * 阶段 2：解析单道题目
 * 对单道题目进行深度解析，提取题干、选项、答案、解析等完整信息
 * @param {Object} agentConfig - AI 配置 { providerId, modelId, apiKey }
 * @param {string} questionText - 单道题目的文本
 * @returns {Promise<Object>} 解析后的题目对象
 */
export const parseSingleQuestion = async (agentConfig, questionText) => {
    const { providerId, apiKey } = agentConfig;
    const provider = getProviderById(providerId);
    if (!provider) {
        throw new Error(`未知 AI 厂商: ${providerId}`);
    }
    if (!apiKey) {
        throw new Error('API Key 未配置');
    }

    const { perQuestionParsePrompt } = await import('../config/agentPrompts.js');

    // DeepSeek V4 等模型默认开启思维链，思维链动辄 3000-4000 字符（约 1500-2000 token），
    // 原 2048 token 会被思维链完全占满导致 content 为空，提高到 8192 保证思维链+答案输出空间
    const maxTokens = 8192;
    const temperature = 0.1;

    const messages = [
        { role: 'system', content: perQuestionParsePrompt },
        { role: 'user', content: questionText }
    ];

    const rawResponse = await callAI(agentConfig, messages, {
        maxTokens,
        temperature
    });

    const parsed = parseJsonFromText(rawResponse);
    const question = parsed.data || parsed;

    return {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        question: question.question || questionText.slice(0, 200),
        options: question.options || [],
        correctAnswer: question.correctAnswer || '',
        explanation: question.explanation || '',
        difficulty: question.difficulty || 'medium',
        type: question.type || 'single',
        knowledgePoint: question.knowledgePoint || '',
        confidence: 'high'
    };
};

/**
 * 批量并行解析题目（分批控制并发数）
 * 避免同时发起过多请求触发速率限制
 * @param {Object} agentConfig - AI 配置 { providerId, modelId, apiKey }
 * @param {string[]} questionTexts - 题目文本数组
 * @param {number} [batchSize=10] - 每批并发数
 * @returns {Promise<Object[]>} 解析后的题目数组
 */
export const parseQuestionsBatch = async (agentConfig, questionTexts, batchSize = 10) => {
    const results = [];
    for (let i = 0; i < questionTexts.length; i += batchSize) {
        const batch = questionTexts.slice(i, i + batchSize);
        const batchResults = await Promise.all(
            batch.map(text => parseSingleQuestion(agentConfig, text).catch(err => {
                console.warn('单题解析失败:', err.message);
                return null;
            }))
        );
        results.push(...batchResults);
    }
    return results.filter(Boolean);
};

// ==================== 默认导出 ====================

export default {
    callAI,
    generatePlan,
    generateQuestions,
    generateQuestionsByKnowledgePoint,
    gradeAnswer,
    explainQuestion,
    getSuperviseMessage,
    parseDocumentWithAI,
    reParseDocument,
    parseImagesWithAI,
    parseImagesToMarkdown,
    extractDocumentStructure,
    parseSingleQuestion,
    parseQuestionsBatch,
    isAIConfigured,
    isMultimodalModel,
    getProviderById,
    mockGeneratePlan,
    mockGenerateQuestions,
    mockExplainQuestion,
    mockGetSuperviseMessage
};

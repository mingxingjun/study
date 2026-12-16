/**
 * @file AI 服务商配置文件
 * @description 定义「折角」支持的所有 AI 服务商、可用模型、预设组合与默认 Agent 配置。
 *              数据核对日期：2026-12-16。
 *
 * 核对来源（均已实际访问 / 检索）：
 * - 各服务商官方文档 / 官方模型页 / 官方定价页
 * - 腾讯云 TokenHub 模型列表（2026-12-15 更新版本）
 * - 七牛云 AI 模型广场（线上 /models 接口返回 97 个模型）
 * - DeepSeek 官方定价页、智谱模型概览、Moonshot 官方定价页、阿里云百炼模型页
 * - OpenRouter 公开模型目录（作为交叉核对，尤其是 OpenAI / Anthropic / Gemini 官方页
 *   在本机网络被 WAF 或超时拦截时）
 *
 * 说明：模型列表只收录本次核对过、且当前在售/可用的主力模型；已下线或无法核实的
 *      服务商（旧版中的 nonlinear / bumoai / weelinking）已移除。价格与免费额度以
 *      服务商控制台实时页面为准。
 */

/**
 * @typedef {Object} AiModel
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {boolean} isFree
 * @property {number} contextLength
 * @property {number} maxOutput
 * @property {boolean} [supportsVision]
 */

/**
 * @typedef {Object} AiProvider
 * @property {string} id
 * @property {string} name
 * @property {string} mark             - 单字 / 双字徽标，用于服务商卡片
 * @property {'direct'|'aggregator'} category
 * @property {string} websiteUrl
 * @property {string} apiBaseUrl
 * @property {string} apiKeyUrl
 * @property {string} docsUrl
 * @property {string} apiKeyGuide
 * @property {string} [sourceNote]     - 数据来源补充说明
 * @property {boolean} isFree
 * @property {boolean} isOpenAICompatible
 * @property {AiModel[]} models
 */

/** @type {AiProvider[]} */
export const aiProviders = [
    // ==================== 直营平台 ====================
    {
        id: 'deepseek',
        name: 'DeepSeek',
        mark: 'DS',
        category: 'direct',
        websiteUrl: 'https://www.deepseek.com/',
        apiBaseUrl: 'https://api.deepseek.com',
        apiKeyUrl: 'https://platform.deepseek.com/api_keys',
        docsUrl: 'https://api-docs.deepseek.com/zh-cn/',
        apiKeyGuide: '登录 DeepSeek 开放平台 → API Keys → 创建 API Key。2026-12 起在售主力为 deepseek-flash（DeepSeek-V4.1-Flash-1214，旧名 deepseek-v4-flash 兼容但已标记退役）与 deepseek-v4-pro（V4-Pro-0813）；旧的 deepseek-chat / deepseek-reasoner / deepseek-r1 已下线。',
        isFree: false,
        isOpenAICompatible: true,
        models: [
            {
                id: 'deepseek-flash',
                name: 'DeepSeek V4.1 Flash',
                description: '1M 上下文 / 最大输出 384K，支持图片理解与思考模式；高峰 $0.30 / $1.20，空闲时段半价（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 384000,
                supportsVision: true
            },
            {
                id: 'deepseek-v4-pro',
                name: 'DeepSeek V4 Pro',
                description: '旗舰推理模型，1M 上下文 / 最大输出 384K，纯文本；高峰 $1.32 / $3.96，空闲时段半价（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 384000,
                supportsVision: false
            }
        ]
    },
    {
        id: 'zhipu',
        name: '智谱 GLM',
        mark: 'GLM',
        category: 'direct',
        websiteUrl: 'https://www.bigmodel.cn/',
        apiBaseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        apiKeyUrl: 'https://open.bigmodel.cn/usercenter/proj-mgmt/apikeys',
        docsUrl: 'https://docs.bigmodel.cn/cn/guide/start/model-overview',
        apiKeyGuide: '登录智谱开放平台 → API Keys → 创建 API Key。2026-12 主力为 GLM-5.4 / GLM-5.3 系列；GLM-4.7-Flash 与 GLM-4.6V-Flash 可免费使用。',
        isFree: true,
        isOpenAICompatible: true,
        models: [
            {
                id: 'glm-5.4',
                name: 'GLM-5.4',
                description: '最新旗舰，首款 Loop Transformer，新增视觉理解；1M 上下文 / 128K 输出；¥8 / ¥28（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'glm-5.3',
                name: 'GLM-5.3',
                description: '编程与智能体旗舰，1M 上下文 / 128K 输出；¥8 / ¥28（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: false
            },
            {
                id: 'glm-5.3-flash',
                name: 'GLM-5.3-Flash',
                description: '原生多模态，1M 上下文 / 128K 输出；¥0.8 / ¥2.8，缓存命中 ¥0.23（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'glm-5.3-flashx',
                name: 'GLM-5.3-FlashX',
                description: '极速版，1M 上下文 / 128K 输出，约 200 tokens/s；¥2 / ¥7（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'glm-4.7-flash',
                name: 'GLM-4.7-Flash',
                description: '免费文本模型，适合零成本体验出题、讲解与督学',
                isFree: true,
                contextLength: 131072,
                maxOutput: 131072,
                supportsVision: false
            },
            {
                id: 'glm-4.6v-flash',
                name: 'GLM-4.6V-Flash',
                description: '免费视觉模型，用于图片解析与多模态问答',
                isFree: true,
                contextLength: 131072,
                maxOutput: 131072,
                supportsVision: true
            }
        ]
    },
    {
        id: 'qwen',
        name: '阿里通义千问',
        mark: 'QW',
        category: 'direct',
        websiteUrl: 'https://help.aliyun.com/zh/model-studio/models',
        apiBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        apiKeyUrl: 'https://bailian.console.aliyun.com/',
        docsUrl: 'https://help.aliyun.com/zh/model-studio/models',
        apiKeyGuide: '登录阿里云百炼控制台 → 应用/API-KEY 管理 → 创建 API Key。新用户通常可在控制台领取各模型的免费额度（以百炼页面为准）。',
        isFree: true,
        isOpenAICompatible: true,
        models: [
            {
                id: 'qwen4-max',
                name: 'Qwen4-Max',
                description: '多模态旗舰，支持文本 / 图片 / 视频输入；1M 上下文 / 128K 输出；¥10 / ¥30（每百万 tokens），新用户 90 天内支持 100 万 tokens 免费',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'qwen3.8-max',
                name: 'Qwen3.8-Max',
                description: '3.8 代旗舰，1M 上下文 / 128K 输出，多模态输入',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'qwen3.8-flash',
                name: 'Qwen3.8-Flash',
                description: '快速低成本，1M 上下文 / 128K 输出，支持视觉理解',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'qwen3.7-plus',
                name: 'Qwen3.7-Plus',
                description: '性能 / 速度 / 成本均衡，1M 上下文，支持视觉理解',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'qwen3.7-flash',
                name: 'Qwen3.7-Flash',
                description: '轻量高速，1M 上下文，适合高频出题与批改',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 65536,
                supportsVision: true
            }
        ]
    },
    {
        id: 'moonshot',
        name: 'Moonshot Kimi',
        mark: 'KM',
        category: 'direct',
        websiteUrl: 'https://platform.kimi.com/',
        apiBaseUrl: 'https://api.moonshot.cn/v1',
        apiKeyUrl: 'https://platform.kimi.com/console/api-keys',
        docsUrl: 'https://platform.kimi.com/docs',
        apiKeyGuide: '登录 Kimi 开放平台（platform.kimi.com）→ API Keys → 新建 API Key。当前主力为 Kimi K3.1 Pro / K3.1 Pro HighSpeed / K3；K2 系列将于 2026 年 12 月底全面下线。',
        isFree: false,
        isOpenAICompatible: true,
        models: [
            {
                id: 'kimi-k3.1-pro',
                name: 'Kimi K3.1 Pro',
                description: '旗舰长程编程与知识工作模型，1M 上下文，支持图片 / 视频理解；¥13 / ¥68，缓存命中 ¥1.30（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'kimi-k3.1-pro-highspeed',
                name: 'Kimi K3.1 Pro HighSpeed',
                description: 'K3.1 Pro 的高速版，输出约 2–3 倍速；¥26 / ¥136，缓存命中 ¥1.30（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'kimi-k3',
                name: 'Kimi K3',
                description: '上一代旗舰，1M 上下文，支持多模态输入；¥20 / ¥100，缓存命中 ¥2.00（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 262144,
                supportsVision: true
            }
        ]
    },
    {
        id: 'doubao',
        name: '字节豆包',
        mark: 'DB',
        category: 'direct',
        websiteUrl: 'https://www.volcengine.com/product/ark',
        apiBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        apiKeyUrl: 'https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey',
        docsUrl: 'https://www.volcengine.com/docs/82379',
        apiKeyGuide: '登录火山引擎控制台 → 火山方舟 → API Key 管理 → 创建 API Key。模型 ID 使用方舟的带日期版本号；新用户可在方舟模型广场领取免费推理额度（以控制台为准）。',
        isFree: true,
        isOpenAICompatible: true,
        models: [
            {
                id: 'doubao-seed-2-2-turbo-261215',
                name: 'Doubao Seed 2.2 Turbo',
                description: '最新 2.2 代高速模型，1M 上下文 / 256K 输出，支持深度思考、多模态理解与工具调用',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'doubao-seed-2-1-pro-260915',
                name: 'Doubao Seed 2.1 Pro',
                description: '2.1 Pro 旗舰，1M 上下文 / 256K 输出，多模态理解与工具调用',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'doubao-seed-2-1-lite-260915',
                name: 'Doubao Seed 2.1 Lite',
                description: '2.1 Lite，三模态理解，1M 上下文 / 256K 输出，高性价比',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'doubao-seed-2-1-turbo-260628',
                name: 'Doubao Seed 2.1 Turbo',
                description: '2.1 Turbo，256K 上下文 / 256K 输出，速度优先',
                isFree: false,
                contextLength: 262144,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'doubao-seed-evolving',
                name: 'Doubao Seed Evolving',
                description: 'Coding & Agent 模型，1M 上下文 / 256K 输出，周级持续进化；非音频输入 ¥3 / 输出 ¥15（每百万 tokens）',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 262144,
                supportsVision: true
            }
        ]
    },
    {
        id: 'hunyuan',
        name: '腾讯混元',
        mark: 'HY',
        category: 'direct',
        websiteUrl: 'https://cloud.tencent.com/product/tokenhub',
        apiBaseUrl: 'https://tokenhub.tencentmaas.com/v1',
        apiKeyUrl: 'https://console.cloud.tencent.com/tokenhub/apikey',
        docsUrl: 'https://cloud.tencent.com/document/product/1823/130058',
        apiKeyGuide: '登录腾讯云控制台 → 大模型服务平台 TokenHub → API Key 管理。混元系列已迁移至 TokenHub，OpenAI 兼容端点为 https://tokenhub.tencentmaas.com/v1；新用户可在模型广场领取免费体验包。',
        isFree: true,
        isOpenAICompatible: true,
        models: [
            {
                id: 'hy4',
                name: '混元 Hy4',
                description: 'Hy4 旗舰，1M 上下文 / 64K 输出，支持深度思考、函数调用与图片理解',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'hy4-flash',
                name: '混元 Hy4 Flash',
                description: 'Hy4 轻量高速版，1M 上下文 / 64K 输出，支持图片理解',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'hy3',
                name: '混元 Hy3',
                description: '上一代主力，256K 上下文 / 128K 输出',
                isFree: false,
                contextLength: 262144,
                maxOutput: 131072,
                supportsVision: false
            }
        ]
    },
    {
        id: 'minimax',
        name: 'MiniMax',
        mark: 'MM',
        category: 'direct',
        websiteUrl: 'https://platform.minimaxi.com/',
        apiBaseUrl: 'https://api.minimaxi.com/v1',
        apiKeyUrl: 'https://platform.minimaxi.com/user-center/basic-information/interface-key',
        docsUrl: 'https://platform.minimax.io/docs/guides/text-generation',
        apiKeyGuide: '登录 MiniMax 开放平台（国内 platform.minimaxi.com / 海外 platform.minimax.io）→ 接口密钥 → 创建 API Key。国内账号使用 https://api.minimaxi.com/v1，海外账号使用 https://api.minimax.io/v1。',
        isFree: false,
        isOpenAICompatible: true,
        models: [
            {
                id: 'MiniMax-M4',
                name: 'MiniMax-M4',
                description: '2.74T 原生多模态旗舰，1M 上下文 / 256K 输出，长程编程与智能体任务',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'MiniMax-M4-Highspeed',
                name: 'MiniMax-M4 HighSpeed',
                description: 'M4 的高速版，同性能下输出速度约 2–3 倍，仅按量付费',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'MiniMax-M3.1-Flash',
                name: 'MiniMax-M3.1-Flash',
                description: '前沿多模态编程模型，1M 上下文 / 512K 输出，可调思考深度',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 524288,
                supportsVision: true
            },
            {
                id: 'MiniMax-M3',
                name: 'MiniMax-M3',
                description: '1M 上下文多模态模型，适合长文档与通用问答',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 524288,
                supportsVision: true
            }
        ]
    },
    {
        id: 'mimo',
        name: '小米 MiMo',
        mark: 'Mi',
        category: 'direct',
        websiteUrl: 'https://mimo.mi.com/',
        apiBaseUrl: 'https://api.xiaomimimo.com/v1',
        apiKeyUrl: 'https://mimo.mi.com/',
        docsUrl: 'https://mimo.mi.com/',
        apiKeyGuide: '登录小米 MiMo 开放平台（mimo.mi.com）→ 控制台创建 API Key。接入地址为 https://api.xiaomimimo.com/v1（旧的 api.mimo.xiaomi.com 已失效）；MiMo-V2.5 系列已于 2026-10-21 下线。',
        isFree: true,
        isOpenAICompatible: true,
        models: [
            {
                id: 'mimo-v2.6-pro',
                name: 'MiMo-V2.6-Pro',
                description: '全模态旗舰，1M 上下文；缓存命中 ¥0.025 / 输入 ¥3 / 输出 ¥6（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'mimo-v2.6-flash',
                name: 'MiMo-V2.6-Flash',
                description: '全模态高性价比，1M 上下文；缓存命中 ¥0.02 / 输入 ¥1 / 输出 ¥2（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'mimo-v2.6-pro-ultraspeed',
                name: 'MiMo-V2.6-Pro-UltraSpeed',
                description: '疾速版，输出速度最高 20×；缓存 ¥0.25 / 输入 ¥30 / 输出 ¥60（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            }
        ]
    },
    {
        id: 'wenxin',
        name: '百度文心',
        mark: 'WX',
        category: 'direct',
        websiteUrl: 'https://cloud.baidu.com/product/wenxinworkshop',
        apiBaseUrl: 'https://qianfan.baidubce.com/v2',
        apiKeyUrl: 'https://console.bce.baidu.com/qianfan/',
        docsUrl: 'https://cloud.baidu.com/doc/qianfan/index.html',
        apiKeyGuide: '登录百度智能云千帆控制台 → 模型服务/API Key 管理 → 创建 API Key。模型 ID 可能随版本更新，建议填写后在设置页点「同步」获取最新目录。',
        isFree: false,
        isOpenAICompatible: true,
        sourceNote: '文心模型 ID 以千帆控制台为准；此处仅收录经 OpenRouter 交叉核对的 ERNIE 5.5 Flash Preview。',
        models: [
            {
                id: 'ernie-5.5-flash-preview',
                name: 'ERNIE 5.5 Flash Preview',
                description: '280B 参数纯文本模型，1M 上下文 / 最大输出 921K',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 921600,
                supportsVision: false
            }
        ]
    },
    {
        id: 'gemini',
        name: 'Google Gemini',
        mark: 'G',
        category: 'direct',
        websiteUrl: 'https://ai.google.dev/gemini-api/docs',
        apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        apiKeyUrl: 'https://aistudio.google.com/apikey',
        docsUrl: 'https://ai.google.dev/gemini-api/docs',
        apiKeyGuide: '访问 Google AI Studio → Get API Key → Create API Key。本应用通过 Gemini 原生 generateContent 接口调用（apiBaseUrl 填 v1beta 根地址）；需要海外网络环境。',
        isFree: true,
        isOpenAICompatible: false,
        sourceNote: 'Google 官方文档在本机网络访问超时，型号与价格采用 OpenRouter 公开目录（2026-12-16）交叉核对；免费额度以 AI Studio 页面为准。',
        models: [
            {
                id: 'gemini-4-neon',
                name: 'Gemini 4 Neon',
                description: '全能旗舰，多模态输入，1M 上下文；参考价 $3 / $15（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'gemini-4-carbon',
                name: 'Gemini 4 Carbon',
                description: '前沿推理与编程，1M 上下文；参考价 $4 / $20（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'gemini-4-hydrogen',
                name: 'Gemini 4 Hydrogen',
                description: '高效主力，1M 上下文；参考价 $1.5 / $7.5（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 65536,
                supportsVision: true
            }
        ]
    },
    {
        id: 'openai',
        name: 'OpenAI',
        mark: 'OA',
        category: 'direct',
        websiteUrl: 'https://platform.openai.com/',
        apiBaseUrl: 'https://api.openai.com/v1',
        apiKeyUrl: 'https://platform.openai.com/api-keys',
        docsUrl: 'https://platform.openai.com/docs/models',
        apiKeyGuide: '登录 OpenAI Platform → API keys → 创建 API Key。需要海外网络环境；较新模型可直接在设置页点「同步」获取实时目录。',
        isFree: false,
        isOpenAICompatible: true,
        sourceNote: 'OpenAI 官方文档在本机网络被 WAF 拦截（403），型号与价格采用 OpenRouter 公开目录（2026-12-16）交叉核对，实际以 OpenAI 官方为准。',
        models: [
            {
                id: 'gpt-6.3-astra',
                name: 'GPT-6.3 Astra',
                description: '最新旗舰，1.05M 上下文 / 128K 输出，文图文件音频输入；参考价 $8 / $40（每百万 tokens）',
                isFree: false,
                contextLength: 1050000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'gpt-6.2-sol',
                name: 'GPT-6.2 Sol',
                description: '高性能推理，1.05M 上下文 / 128K 输出；参考价 $2 / $10（每百万 tokens）',
                isFree: false,
                contextLength: 1050000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'gpt-6.1-terra',
                name: 'GPT-6.1 Terra',
                description: '均衡旗舰，1.05M 上下文 / 128K 输出；参考价 $1 / $5（每百万 tokens）',
                isFree: false,
                contextLength: 1050000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'gpt-6-luna',
                name: 'GPT-6 Luna',
                description: '轻量低延迟，1.05M 上下文 / 128K 输出；参考价 $0.10 / $0.50（每百万 tokens）',
                isFree: false,
                contextLength: 1050000,
                maxOutput: 128000,
                supportsVision: true
            }
        ]
    },
    {
        id: 'anthropic',
        name: 'Anthropic Claude',
        mark: 'CL',
        category: 'direct',
        websiteUrl: 'https://platform.claude.com/',
        apiBaseUrl: 'https://api.anthropic.com/v1',
        apiKeyUrl: 'https://platform.claude.com/',
        docsUrl: 'https://platform.claude.com/docs',
        apiKeyGuide: '登录 Claude 开发者平台（platform.claude.com）→ API Keys → Create Key。本应用通过 Anthropic 原生 Messages 接口调用（x-api-key + anthropic-version），需要海外网络环境。',
        isFree: false,
        isOpenAICompatible: false,
        sourceNote: 'Anthropic 官方文档在本机网络重定向至需登录页面，型号与价格采用 OpenRouter 公开目录（2026-12-16）交叉核对。',
        models: [
            {
                id: 'claude-fable-5.2',
                name: 'Claude Fable 5.2',
                description: '最高端旗舰，1M 上下文 / 128K 输出，支持文图文件输入；参考价 $8 / $40（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'claude-opus-5.5',
                name: 'Claude Opus 5.5',
                description: '深度推理与长任务旗舰，1M 上下文 / 128K 输出；参考价 $4 / $20（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'claude-sonnet-5.5',
                name: 'Claude Sonnet 5.5',
                description: '主力均衡款，1M 上下文 / 128K 输出；参考价 $2 / $10（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'claude-haiku-5.5',
                name: 'Claude Haiku 5.5',
                description: '轻量快速，1M 上下文 / 128K 输出；参考价 $0.10 / $0.50（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 128000,
                supportsVision: true
            }
        ]
    },

    // ==================== 聚合平台 ====================
    {
        id: 'siliconflow',
        name: '硅基流动 SiliconFlow',
        mark: 'SF',
        category: 'aggregator',
        websiteUrl: 'https://www.siliconflow.cn/',
        apiBaseUrl: 'https://api.siliconflow.cn/v1',
        apiKeyUrl: 'https://cloud.siliconflow.cn/account/ak',
        docsUrl: 'https://docs.siliconflow.cn/',
        apiKeyGuide: '注册硅基流动 → 控制台 → API 密钥 → 新建 API Key。平台提供 DeepSeek、Qwen、Kimi 等开源模型的统一 OpenAI 兼容接口，部分小模型免费。',
        isFree: true,
        isOpenAICompatible: true,
        models: [
            {
                id: 'deepseek-ai/DeepSeek-V4.1-Flash',
                name: 'DeepSeek V4.1 Flash',
                description: '2026-10 升级版，原生图像 + 文本理解',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 384000,
                supportsVision: true
            },
            {
                id: 'deepseek-ai/DeepSeek-V4-Pro',
                name: 'DeepSeek V4 Pro',
                description: '0813 版本，1.6T 总参 / 49B 激活，纯文本旗舰',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 384000,
                supportsVision: false
            },
            {
                id: 'moonshotai/Kimi-K2.7-Code',
                name: 'Kimi K2.7 Code',
                description: '代码 Agent 模型，适合编程与工具调用任务',
                isFree: false,
                contextLength: 256000,
                maxOutput: 131072,
                supportsVision: false
            },
            {
                id: 'Qwen/Qwen3.8-27B',
                name: 'Qwen3.8 27B',
                description: '原生视觉语言模型，支持图像理解',
                isFree: false,
                contextLength: 262144,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'Qwen/Qwen2.5-7B-Instruct',
                name: 'Qwen2.5 7B Instruct',
                description: '小参数文本模型，平台免费',
                isFree: true,
                contextLength: 32768,
                maxOutput: 32768,
                supportsVision: false
            }
        ]
    },
    {
        id: 'openrouter',
        name: 'OpenRouter',
        mark: 'OR',
        category: 'aggregator',
        websiteUrl: 'https://openrouter.ai/',
        apiBaseUrl: 'https://openrouter.ai/api/v1',
        apiKeyUrl: 'https://openrouter.ai/keys',
        docsUrl: 'https://openrouter.ai/docs',
        apiKeyGuide: '注册 OpenRouter → Keys → Create Key。一个 Key 可调用数百个模型，含部分免费模型（带 :free 后缀），美元计费；需要海外网络环境。',
        isFree: true,
        isOpenAICompatible: true,
        sourceNote: '模型与价格来自 OpenRouter 线上 /models 接口（2026-12-16，共 473 个模型），此处筛选常用旗舰与免费模型。',
        models: [
            {
                id: 'openai/gpt-6.3-astra',
                name: 'GPT-6.3 Astra',
                description: 'OpenAI 最新旗舰；$8 / $40（每百万 tokens）',
                isFree: false,
                contextLength: 1050000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'anthropic/claude-fable-5.2',
                name: 'Claude Fable 5.2',
                description: 'Anthropic 高端旗舰；$8 / $40（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 128000,
                supportsVision: true
            },
            {
                id: 'google/gemini-4-neon',
                name: 'Gemini 4 Neon',
                description: 'Google 全能旗舰；$3 / $15（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'z-ai/glm-5.4',
                name: 'GLM-5.4',
                description: '智谱最新旗舰，支持文图视频；$1.4 / $4.4（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'z-ai/glm-5.3:free',
                name: 'GLM-5.3 (Free)',
                description: 'OpenRouter 限时免费文本模型，1M 上下文',
                isFree: true,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: false
            },
            {
                id: 'deepseek/deepseek-v4.1-flash-1214',
                name: 'DeepSeek V4.1 Flash',
                description: '支持图片理解；$0.30 / $1.20（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 393216,
                supportsVision: true
            },
            {
                id: 'qwen/qwen4-max',
                name: 'Qwen4-Max',
                description: '支持文图视频输入；$1.425 / $4.275（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'moonshotai/kimi-k3.1-pro',
                name: 'Kimi K3.1 Pro',
                description: '1M 上下文，支持图片 / 视频；$0.21 / $8.1（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 693000,
                supportsVision: true
            },
            {
                id: 'minimax/minimax-m4',
                name: 'MiniMax-M4',
                description: '多模态旗舰；$0.8 / $3.1（每百万 tokens）',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 524288,
                supportsVision: true
            },
            {
                id: 'xiaomi/mimo-v2.6-pro',
                name: 'MiMo-V2.6-Pro',
                description: '全模态；$0.435 / $0.87（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'tencent/hy4',
                name: '混元 Hy4',
                description: '支持图片理解；$0.417 / $1.2505（每百万 tokens）',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'baidu/ernie-5.5-flash-preview',
                name: 'ERNIE 5.5 Flash Preview',
                description: '纯文本，1M 上下文；$0.28 / $1.13（每百万 tokens）',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 921600,
                supportsVision: false
            }
        ]
    },
    {
        id: 'qiniu',
        name: '七牛云 AI',
        mark: 'QN',
        category: 'aggregator',
        websiteUrl: 'https://www.qiniu.com/ai',
        apiBaseUrl: 'https://api.qnaigc.com/v1',
        apiKeyUrl: 'https://developer.qiniu.com/aitokenapi/12884/how-to-get-api-key',
        docsUrl: 'https://apidocs.qnaigc.com/',
        apiKeyGuide: '登录七牛云控制台 → AI 大模型推理 → 获取 API Key；新用户专享 300 万 Tokens。API 端点为 https://api.qnaigc.com/v1，支持 OpenAI 兼容调用。',
        isFree: true,
        isOpenAICompatible: true,
        sourceNote: '模型 ID 来自七牛云线上 /models 接口（2026-12-16，共 97 个模型），此处筛选常用模型。',
        models: [
            {
                id: 'deepseek/deepseek-v4.1-flash-1214',
                name: 'DeepSeek V4.1 Flash',
                description: '支持图片理解，1M 上下文',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 393216,
                supportsVision: true
            },
            {
                id: 'moonshotai/kimi-k3-free',
                name: 'Kimi K3 (Free)',
                description: '七牛云免费模型，1M 上下文',
                isFree: true,
                contextLength: 1048576,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'moonshotai/kimi-k3.1-pro',
                name: 'Kimi K3.1 Pro',
                description: '旗舰长程编程模型，1M 上下文',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'z-ai/glm-5.4',
                name: 'GLM-5.4',
                description: '智谱最新旗舰，支持视觉理解',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'minimax/minimax-m4',
                name: 'MiniMax-M4',
                description: '多模态旗舰，1M 上下文',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'qwen/qwen4-max',
                name: 'Qwen4-Max',
                description: '通义千问多模态旗舰',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'xiaomi/mimo-v2.6-pro',
                name: 'MiMo-V2.6-Pro',
                description: '小米全模态旗舰',
                isFree: false,
                contextLength: 1048576,
                maxOutput: 131072,
                supportsVision: true
            },
            {
                id: 'tencent/hy4',
                name: '混元 Hy4',
                description: '腾讯混合专家旗舰，支持图片理解',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 65536,
                supportsVision: true
            },
            {
                id: 'bytedance/doubao-seed-2-1-pro',
                name: 'Doubao Seed 2.1 Pro',
                description: '字节多模态旗舰模型',
                isFree: false,
                contextLength: 1024000,
                maxOutput: 262144,
                supportsVision: true
            },
            {
                id: 'stepfun/step-5',
                name: 'Step-5',
                description: '阶跃星辰原生多模态模型，1M 上下文',
                isFree: false,
                contextLength: 1000000,
                maxOutput: 65536,
                supportsVision: true
            }
        ]
    }
];

/**
 * 预设组合方案
 * @type {Object.<string, Object.<string, AgentConfig>>}
 */
export const presetCombinations = {
    /** 免费方案：智谱免费模型 */
    free: {
        'quiz-master': { providerId: 'zhipu', modelId: 'glm-4.7-flash', apiKey: '' },
        'explainer': { providerId: 'zhipu', modelId: 'glm-4.7-flash', apiKey: '' },
        'supervisor': { providerId: 'zhipu', modelId: 'glm-4.7-flash', apiKey: '' },
        'vision': { providerId: 'zhipu', modelId: 'glm-4.6v-flash', apiKey: '' }
    },
    /** 性价比方案：DeepSeek V4.1 Flash（含视觉） */
    costEffective: {
        'quiz-master': { providerId: 'deepseek', modelId: 'deepseek-flash', apiKey: '' },
        'explainer': { providerId: 'deepseek', modelId: 'deepseek-flash', apiKey: '' },
        'supervisor': { providerId: 'deepseek', modelId: 'deepseek-flash', apiKey: '' },
        'vision': { providerId: 'deepseek', modelId: 'deepseek-flash', apiKey: '' }
    },
    /** 最强方案：三家旗舰各取所长 */
    strongest: {
        'quiz-master': { providerId: 'deepseek', modelId: 'deepseek-v4-pro', apiKey: '' },
        'explainer': { providerId: 'qwen', modelId: 'qwen4-max', apiKey: '' },
        'supervisor': { providerId: 'moonshot', modelId: 'kimi-k3.1-pro', apiKey: '' },
        'vision': { providerId: 'deepseek', modelId: 'deepseek-flash', apiKey: '' }
    }
};

/**
 * 默认 Agent 配置
 * @type {Object.<string, AgentConfig>}
 */
export const defaultConfig = {
    'quiz-master': { providerId: '', modelId: '', apiKey: '' },
    'explainer': { providerId: '', modelId: '', apiKey: '' },
    'supervisor': { providerId: '', modelId: '', apiKey: '' },
    'vision': { providerId: '', modelId: '', apiKey: '' }
};

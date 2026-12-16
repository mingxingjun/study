import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Gift,
  Globe,
  KeyRound,
  Layers,
  Search,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import SectionTitle from '../../components/ui/SectionTitle';
import usePageTitle from '../../hooks/usePageTitle';
import { aiProviders } from '../../config/aiProviders';

const DATA_CHECKED_AT = '2026-12-16';

const CATEGORY_META = {
  direct: { label: '直营平台', desc: '直接向模型厂商申请 API Key' },
  aggregator: { label: '聚合平台', desc: '一个 Key 调用多家模型' }
};

const formatContext = (n) => {
  if (!n || typeof n !== 'number') return '';
  if (n >= 1000000) {
    const m = n / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  return `${Math.round(n / 1000)}K`;
};

function Badge({ children, tone = 'neutral', title }) {
  const tones = {
    neutral: 'border-gray-200 bg-gray-50 text-gray-500',
    gold: 'border-accent/35 bg-accent/10 text-accent-dark',
    green: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-500',
    blue: 'border-sky-400/30 bg-sky-400/10 text-sky-500'
  };
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${tones[tone] || tones.neutral}`}
    >
      {children}
    </span>
  );
}

/**
 * AI 服务商选择页
 * 展示所有已核对的服务商、API 地址、官网入口与内置模型清单，
 * 并支持按分类 / 免费额度 / 关键词筛选，一键跳转到配置中心。
 */
const Providers = () => {
  usePageTitle('AI 服务商');
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [freeOnly, setFreeOnly] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const stats = useMemo(() => {
    const modelCount = aiProviders.reduce((sum, p) => sum + (p.models?.length || 0), 0);
    return {
      providers: aiProviders.length,
      direct: aiProviders.filter((p) => p.category === 'direct').length,
      aggregator: aiProviders.filter((p) => p.category === 'aggregator').length,
      free: aiProviders.filter((p) => p.isFree).length,
      models: modelCount
    };
  }, []);

  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return aiProviders.filter((provider) => {
      if (category !== 'all' && provider.category !== category) return false;
      if (freeOnly && !provider.isFree) return false;
      if (!kw) return true;
      const haystack = [
        provider.name,
        provider.id,
        provider.apiKeyGuide,
        provider.sourceNote || '',
        ...(provider.models || []).map((m) => `${m.name} ${m.id} ${m.description}`)
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(kw);
    });
  }, [query, category, freeOnly]);

  const goConfigure = (providerId) => {
    navigate(`/settings?provider=${encodeURIComponent(providerId)}`);
  };

  const categories = [
    { key: 'all', label: '全部', count: stats.providers },
    { key: 'direct', label: '直营平台', count: stats.direct },
    { key: 'aggregator', label: '聚合平台', count: stats.aggregator }
  ];

  return (
    <div className="page-fade-in mx-auto max-w-6xl">
      {/* 页面标题 */}
      <div className="mb-8 stagger-1">
        <p className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-gray-400">
          <span className="h-1.5 w-1.5 bg-accent" />
          Providers · 服务商
        </p>
        <h1 className="mb-3 text-primary">
          选一位同行的 AI<span className="text-accent">.</span>
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-gray-500">
          这里列出「折角」内置的全部 AI 服务商：直营平台与聚合平台共 {stats.providers} 家、
          {stats.models} 个常用模型。清单与接口地址已按官方公开资料逐家核对（{DATA_CHECKED_AT}），
          选定后可直接跳转到配置中心。
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={() => navigate('/settings')}>
            前往配置中心
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-gray-400">
            <ShieldCheck className="h-3.5 w-3.5 text-accent-dark" />
            Key 仅保存在本机浏览器
          </span>
        </div>
      </div>

      {/* 数据概览 */}
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 stagger-2">
        {[
          { label: '已收录服务商', value: stats.providers, unit: '家', hint: '逐家核对官网入口与端点' },
          { label: '直营平台', value: stats.direct, unit: '家', hint: '直接对接模型厂商' },
          { label: '聚合平台', value: stats.aggregator, unit: '家', hint: '一个 Key 调用多家模型' },
          { label: '内置模型', value: stats.models, unit: '个', hint: `含 ${stats.free} 家提供免费模型/额度` }
        ].map((item) => (
          <Card key={item.label} elevated className="p-5">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-gray-400">
              {item.label}
            </p>
            <p className="flex items-baseline gap-1.5">
              <span className="font-serif text-3xl font-bold leading-none text-primary">{item.value}</span>
              <span className="text-xs text-gray-400">{item.unit}</span>
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-gray-400">{item.hint}</p>
          </Card>
        ))}
      </div>

      {/* 搜索与筛选 */}
      <Card elevated className="mb-8 p-5 stagger-3">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索服务商、模型名或接口地址…"
              className="w-full border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm text-primary outline-none transition-colors placeholder:text-gray-400 focus:border-accent"
              aria-label="搜索服务商"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((item) => {
              const active = category === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setCategory(item.key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                    active
                      ? 'border-accent/60 bg-accent/10 text-accent-dark'
                      : 'border-gray-200 text-gray-500 hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {item.label}
                  <span className="tabular-nums opacity-70">{item.count}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setFreeOnly((v) => !v)}
              aria-pressed={freeOnly}
              className={`inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                freeOnly
                  ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-500'
                  : 'border-gray-200 text-gray-500 hover:border-primary/40 hover:text-primary'
              }`}
            >
              <Gift className="h-3 w-3" />
              含免费额度
              <span className="tabular-nums opacity-70">{stats.free}</span>
            </button>
          </div>
        </div>
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-gray-400">
          当前显示 {filtered.length} / {stats.providers} 家服务商
          {query.trim() ? ` · 关键词「${query.trim()}」` : ''}
        </p>
      </Card>

      {/* 服务商卡片 */}
      <section className="mb-10">
        <SectionTitle title="全部服务商" subtitle="Directory" />
        {filtered.length === 0 ? (
          <Card elevated className="p-10 text-center">
            <p className="mb-2 font-serif text-lg text-primary">没有匹配的服务商</p>
            <p className="text-sm text-gray-500">试试更短的关键词，或切回「全部」分类。</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-5"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setFreeOnly(false);
              }}
            >
              清空筛选
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((provider) => {
              const expanded = expandedId === provider.id;
              const models = provider.models || [];
              const freeModels = models.filter((m) => m.isFree).length;
              return (
                <Card
                  key={provider.id}
                  elevated
                  className="card-hover flex flex-col p-5"
                >
                  {/* 卡片头部 */}
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-accent/30 bg-accent/10 font-mono text-[13px] font-semibold tracking-wide text-accent-dark">
                        {provider.mark}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-serif text-lg text-primary">{provider.name}</h3>
                        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-gray-400">
                          {provider.id}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge tone={provider.category === 'direct' ? 'blue' : 'gold'}>
                        {CATEGORY_META[provider.category]?.label || provider.category}
                      </Badge>
                      {provider.isFree && (
                        <Badge tone="green" title="该服务商包含免费模型或免费额度">
                          <Gift className="h-3 w-3" />
                          免费额度
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* 接口地址 */}
                  <div className="mb-4 border border-gray-200/70 bg-gray-50/60 px-3 py-2.5">
                    <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.16em] text-gray-400">
                      API Base URL
                    </p>
                    <p className="break-all font-mono text-[11px] leading-relaxed text-gray-600">
                      {provider.apiBaseUrl}
                    </p>
                  </div>

                  {/* 模型概览 */}
                  <div className="mb-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-gray-400">
                    <Layers className="h-3.5 w-3.5 text-accent-dark" />
                    {models.length} 个内置模型
                    {freeModels > 0 && <span className="text-emerald-500">· {freeModels} 个免费</span>}
                    {provider.supportsVision ? null : null}
                  </div>
                  <div className="mb-4 flex flex-wrap gap-1.5">
                    {models.slice(0, 4).map((model) => (
                      <span
                        key={model.id}
                        className="inline-flex items-center gap-1 border border-gray-200 px-2 py-0.5 font-mono text-[10px] text-gray-500"
                      >
                        {model.name}
                        {model.isFree && <span className="text-emerald-500">免费</span>}
                        {model.supportsVision && <span className="text-sky-500">视觉</span>}
                      </span>
                    ))}
                    {models.length > 4 && (
                      <span className="inline-flex items-center px-1.5 py-0.5 font-mono text-[10px] text-gray-400">
                        +{models.length - 4}
                      </span>
                    )}
                  </div>

                  {/* 使用说明 */}
                  <p className="mb-4 text-[12px] leading-relaxed text-gray-500">
                    {provider.apiKeyGuide}
                  </p>

                  {provider.sourceNote && (
                    <p className="mb-4 border-l-2 border-accent/40 pl-2.5 text-[11px] leading-relaxed text-gray-400">
                      {provider.sourceNote}
                    </p>
                  )}

                  {/* 展开模型清单 */}
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : provider.id)}
                    className="mb-4 inline-flex cursor-pointer items-center gap-1 self-start font-mono text-[10px] uppercase tracking-[0.14em] text-gray-500 transition-colors hover:text-primary"
                    aria-expanded={expanded}
                  >
                    {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    {expanded ? '收起模型清单' : '查看模型清单'}
                  </button>

                  {expanded && (
                    <ul className="mb-4 space-y-2.5 border-t border-gray-200/70 pt-3">
                      {models.map((model) => (
                        <li key={model.id} className="border border-gray-200/70 p-2.5">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-primary">{model.name}</span>
                            {model.isFree && <Badge tone="green">免费</Badge>}
                            {model.supportsVision && <Badge tone="blue">视觉</Badge>}
                          </div>
                          <p className="mb-1 break-all font-mono text-[10px] text-gray-400">{model.id}</p>
                          <p className="text-[11px] leading-relaxed text-gray-500">{model.description}</p>
                          <p className="mt-1.5 font-mono text-[10px] text-gray-400">
                            {model.contextLength ? `上下文 ${formatContext(model.contextLength)}` : ''}
                            {model.maxOutput ? ` · 最大输出 ${formatContext(model.maxOutput)}` : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* 操作区 */}
                  <div className="mt-auto flex flex-col gap-2.5 border-t border-gray-200/70 pt-4">
                    <Button size="sm" onClick={() => goConfigure(provider.id)} className="w-full justify-center">
                      用 {provider.name} 配置
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <a
                        href={provider.apiKeyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-gray-500 transition-colors hover:text-primary"
                      >
                        <KeyRound className="h-3 w-3" />
                        获取 Key
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <a
                        href={provider.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-gray-500 transition-colors hover:text-primary"
                      >
                        <Globe className="h-3 w-3" />
                        官网
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <a
                        href={provider.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-gray-500 transition-colors hover:text-primary"
                      >
                        <BookOpen className="h-3 w-3" />
                        文档
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* 说明 */}
      <section>
        <SectionTitle title="关于这份清单" subtitle="Notes" />
        <Card elevated className="p-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div>
              <Sparkles className="mb-2.5 h-4 w-4 text-accent-dark" />
              <h3 className="mb-1.5 font-serif text-base text-primary">核对日期 {DATA_CHECKED_AT}</h3>
              <p className="text-sm leading-relaxed text-gray-500">
                服务商、模型 ID、上下文与价格说明均根据官方公开页面 / 官方接口核对；各平台可能随时上下线模型，
                以控制台实时信息为准。
              </p>
            </div>
            <div>
              <ShieldCheck className="mb-2.5 h-4 w-4 text-accent-dark" />
              <h3 className="mb-1.5 font-serif text-base text-primary">来源可追溯</h3>
              <p className="text-sm leading-relaxed text-gray-500">
                在公开文档访问受限时（如 OpenAI / Anthropic / Gemini 官方文档），采用 OpenRouter
                公开模型目录与官方价格页交叉核对，并在对应服务商卡片上标注来源说明。
              </p>
            </div>
            <div>
              <Layers className="mb-2.5 h-4 w-4 text-accent-dark" />
              <h3 className="mb-1.5 font-serif text-base text-primary">目录自动同步</h3>
              <p className="text-sm leading-relaxed text-gray-500">
                配置中心支持从服务商 /models 接口同步最新模型 ID（缓存 24 小时），并保留内置清单作为兜底；
                遇到新模型也可以手动同步刷新。
              </p>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
};

export default Providers;

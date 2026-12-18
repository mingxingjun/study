import { useNavigate } from 'react-router-dom';
import {
  Upload, Sparkles, BookOpen, BookX, Clock, Settings, ArrowRight,
  ShieldCheck, KeyRound, RefreshCw, Database, BookMarked, LayoutDashboard, Bot
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import SectionTitle from '../../components/ui/SectionTitle';
import Reveal from '../../components/ui/Reveal';
import SplitText from '../../components/ui/SplitText';
import usePageTitle from '../../hooks/usePageTitle';
import { useStudyContext } from '../../context/StudyContext';

const STEPS = [
  {
    index: '01',
    title: '上传资料',
    description: '支持 PDF / Word / TXT，把你的教材、笔记、讲义拖进来。',
    icon: Upload
  },
  {
    index: '02',
    title: 'AI 解析入库',
    description: '自动提取知识点与题目，解析结果可以逐条校对、修改后再入库。',
    icon: Sparkles
  },
  {
    index: '03',
    title: '开始刷题',
    description: '顺序、随机、按题型三种模式；AI 会批改、讲解、追问薄弱点。',
    icon: BookOpen
  },
  {
    index: '04',
    title: '错题与督学',
    description: '错题按遗忘曲线安排复习，番茄钟和打卡把节奏固定下来。',
    icon: BookX
  }
];

const FEATURES = [
  {
    title: '仪表盘',
    description: '掌握度、今日任务、薄弱知识点，一页看清复习进度。',
    icon: LayoutDashboard,
    wide: true
  },
  {
    title: '上传解析',
    description: '教材 / 笔记转成专属题库，图片与公式也能识别。',
    icon: Upload
  },
  {
    title: '刷题',
    description: '单选、多选、判断、填空、简答、计算，AI 逐题讲解。',
    icon: BookOpen
  },
  {
    title: '题库管理',
    description: '按文档分库，搜索、编辑、手动添加，或让 AI 按知识点出题。',
    icon: BookMarked
  },
  {
    title: '错题本',
    description: '自动收录错题，按 1 / 2 / 4 / 7 天的节奏提醒复习。',
    icon: BookX
  },
  {
    title: '督学中心',
    description: '番茄钟、每日打卡、学习热力图，把专注变成习惯。',
    icon: Clock
  },
  {
    title: 'AI 服务商',
    description: '逐家核对 15 家直营与聚合服务商，比较模型、价格与免费额度后一键去配置。',
    icon: Bot
  }
];

const SHOTS = [
  { src: '/guide/dashboard.png', title: '仪表盘', desc: '掌握度、今日任务与薄弱知识点' },
  { src: '/guide/upload.png', title: '上传解析', desc: '文档上传、考试日期与复习计划' },
  { src: '/guide/quiz.png', title: '刷题', desc: '选项、批改与 AI 讲解' },
  { src: '/guide/question-bank.png', title: '题库管理', desc: '按文档分库、搜索与手动添加' },
  { src: '/guide/supervise.png', title: '督学中心', desc: '番茄钟、打卡与学习趋势' },
  { src: '/guide/providers.png', title: 'AI 服务商', desc: '服务商目录、模型清单与一键配置' }
];

const FAQ = [
  {
    q: '我的数据存在哪里？',
    a: '全部保存在当前浏览器的 localStorage 和 IndexedDB 里，不上传服务器；换浏览器或清空站点数据后不会自动同步。'
  },
  {
    q: 'API Key 安全吗？',
    a: 'Key 只存在本机浏览器，请求由浏览器直接发往你选择的服务商，不经过任何中间服务器。请勿在公用电脑上保存 Key。'
  },
  {
    q: '模型列表会过时吗？',
    a: '内置清单已按 2026-12-16 的官方公开资料逐家核对（共 15 家服务商）；设置页还会从服务商的 /models 接口自动同步最新模型 ID，缓存 24 小时，也可以手动点「同步」强制刷新。不支持跨域的服务商会自动回退内置列表。'
  },
  {
    q: '有哪些 AI 服务商可选？',
    a: '「AI 服务商」页面列出了 12 家直营平台（DeepSeek、智谱、通义千问、Kimi、豆包、混元、MiniMax、MiMo、文心、Gemini、OpenAI、Claude）与 3 家聚合平台（硅基流动、OpenRouter、七牛云 AI），可查看每家接口地址、模型清单、免费额度与 Key 获取入口，选定后一键跳转到配置中心。'
  },
  {
    q: '怎么从示例数据回到自己的资料？',
    a: '在设置页填写并保存 AI 配置后会自动启用真实 AI，示例数据会被清空；也可以在本页点「进入正式工作台」。'
  },
  {
    q: '手机上能用吗？',
    a: '可以。侧栏会收起成顶部菜单，页面按 390px 宽度适配，刷题、错题、督学都能正常使用。'
  }
];

const Manual = () => {
  usePageTitle('使用手册');
  const navigate = useNavigate();
  const { state, loadDemoData, setMode } = useStudyContext();

  const aiReady = ['quiz-master', 'explainer', 'supervisor'].some((agentId) => {
    const config = state.aiConfig?.[agentId];
    return Boolean(config?.providerId && config?.modelId && config?.apiKey);
  });

  const handleLoadDemo = () => {
    loadDemoData();
    navigate('/');
  };

  const handleFormal = () => {
    setMode('formal');
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-5xl">
      {/* 标题头图 */}
      <section className="page-hero mb-8">
        <span className="page-hero-watermark" aria-hidden="true">Manual</span>
        <div className="relative z-[2]">
          <div className="eyebrow-pill">
            <BookOpen className="h-3.5 w-3.5" />
            Guide · 使用手册
          </div>
          <h1 className="mb-4">
            <SplitText baseDelay={0.16} step={0.04}>
              从折角处，开始<span className="text-[#e6cf9a]">.</span>
            </SplitText>
          </h1>
          <p className="page-hero-lede">
            三分钟了解折角怎么用；也可以直接载入示例数据，看看它如何陪你复习。
          </p>
        </div>
      </section>

      {/* 行动区 */}
      <Reveal className="mb-12">
        <Card className="manual-cta relative overflow-hidden p-6 sm:p-8" elevated>
          <div className="relative z-[1] flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="mb-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#e6cf9a]">
                <span className="h-1.5 w-1.5 rotate-45 bg-[#e6cf9a]" />
                Try it first
              </p>
              <h2 className="mb-3 font-serif text-2xl tracking-[0.04em] text-[#f6e8c8]">
                先看看效果，再决定怎么开始
              </h2>
              <p className="text-sm leading-relaxed text-[#aebadb]/70">
                示例数据只存在本机，包含完整题库、错题和督学记录；随时可以清空，换上自己的资料。
              </p>
            </div>
            <div className="flex flex-shrink-0 flex-wrap gap-3">
              <Button size="lg" onClick={handleLoadDemo}>
                载入示例数据
                <ArrowRight className="h-4 w-4" />
              </Button>
              {aiReady ? (
                <Button variant="secondary" size="lg" onClick={handleFormal}>
                  进入正式工作台
                </Button>
              ) : (
                <Button variant="secondary" size="lg" onClick={() => navigate('/settings')}>
                  去配置 AI
                </Button>
              )}
            </div>
          </div>
        </Card>
      </Reveal>

      {/* 快速开始 */}
      <section className="mb-12">
        <SectionTitle title="三分钟上手" subtitle="Quick Start" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.index} delay={idx * 80}>
                <Card hover tilt className="step-card group relative h-full overflow-hidden p-6" elevated>
                  <span className="manual-step-index" aria-hidden="true">{step.index}</span>
                  <div className="relative z-[1]">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="step-icon flex h-10 w-10 items-center justify-center rounded-full border border-[#c9a96a]/35 bg-[#c9a96a]/10">
                        <Icon className="h-4 w-4 text-[#f0dcb0]" strokeWidth={1.8} />
                      </span>
                      <span className="step-number-badge">{step.index}</span>
                    </div>
                    <h3 className="mb-2 font-serif text-lg tracking-[0.04em] text-[#f4ede0]">{step.title}</h3>
                    <p className="text-sm leading-relaxed text-[#aebadb]/70">{step.description}</p>
                  </div>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 功能地图 */}
      <section className="mb-12">
        <SectionTitle title="功能地图" subtitle="Features" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <Reveal
                key={feature.title}
                delay={(idx % 3) * 80}
                className={feature.wide ? 'sm:col-span-2' : ''}
              >
                <Card
                  hover
                  tilt
                  className={`feature-card h-full p-5 ${feature.wide ? 'feature-wide' : ''}`}
                  elevated
                >
                  <div className={`mb-3 flex items-center gap-2.5 ${feature.wide ? 'sm:flex-col sm:items-start sm:gap-3' : ''}`}>
                    <span className="feature-icon">
                      <Icon className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <h3 className={`font-serif tracking-[0.04em] text-[#f4ede0] ${feature.wide ? 'text-xl' : 'text-base'}`}>
                      {feature.title}
                    </h3>
                  </div>
                  <p className={`leading-relaxed text-[#aebadb]/70 ${feature.wide ? 'text-[15px]' : 'text-sm'}`}>
                    {feature.description}
                  </p>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 效果展示 */}
      <section className="mb-12">
        <SectionTitle title="效果展示" subtitle="Screens" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {SHOTS.map((shot, idx) => (
            <Reveal key={shot.src} delay={(idx % 2) * 90}>
              <figure className="shot-frame">
                <div className="shot-bar">
                  <span className="flex items-center gap-1.5">
                    <span className="shot-dot" />
                    <span className="shot-dot" />
                    <span className="shot-dot" />
                  </span>
                  <span className="shot-url">dog-ear.local{shot.src.replace('/guide', '')}</span>
                </div>
                <div className="shot-img-wrap">
                  <img
                    src={shot.src}
                    alt={`${shot.title}界面预览`}
                    width={1440}
                    height={900}
                    loading="lazy"
                    className="block w-full"
                  />
                </div>
                <figcaption className="shot-caption">
                  <span className="font-serif text-[15px] tracking-[0.04em] text-[#f4ede0]">{shot.title}</span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#aebadb]/55">
                    {shot.desc}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 设置与数据 */}
      <section className="mb-12">
        <SectionTitle title="设置与数据" subtitle="Settings & Data" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              icon: KeyRound,
              title: 'API Key 只存本地',
              desc: '浏览器直接请求服务商，不经过中间服务器；敏感信息仅保存在当前浏览器。'
            },
            {
              icon: RefreshCw,
              title: '模型目录自动同步',
              desc: '从服务商拉取最新模型 ID，缓存 24h，也可在设置里手动刷新；失败自动回退内置列表。'
            },
            {
              icon: Database,
              title: '数据在本机',
              desc: '工作区、题库、错题、打卡都存在浏览器里；换设备不会自动同步，请自行备份。'
            }
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={idx * 80}>
                <Card hover className="feature-card h-full p-5" elevated>
                  <span className="feature-icon mb-3">
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <h3 className="mb-2 font-serif text-base tracking-[0.04em] text-[#f4ede0]">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[#aebadb]/70">{item.desc}</p>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="mb-12">
        <SectionTitle title="常见问题" subtitle="FAQ" />
        <div className="space-y-3">
          {FAQ.map((item, idx) => (
            <Reveal key={item.q} delay={Math.min(idx * 50, 200)}>
              <details className="faq-item group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-[15px] tracking-[0.03em] text-[#f4ede0]">
                  {item.q}
                  <span className="faq-plus font-mono text-[#e3cd9c]/50">+</span>
                </summary>
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#aebadb]/70">{item.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 底部 CTA */}
      <Reveal>
        <Card className="relative overflow-hidden p-6 sm:p-8" elevated>
          <div className="relative z-[1] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#e6cf9a]" strokeWidth={1.8} />
              <p className="max-w-xl text-sm leading-relaxed text-[#aebadb]/75">
                所有内容都保存在本机浏览器；示例数据随时可以清空。准备好了，就上传第一份资料吧。
              </p>
            </div>
            <div className="flex flex-shrink-0 gap-3">
              <Button onClick={() => navigate('/upload')}>
                <Upload className="h-4 w-4" />
                上传资料
              </Button>
              <Button variant="secondary" onClick={() => navigate('/settings')}>
                <Settings className="h-4 w-4" />
                配置 AI
              </Button>
            </div>
          </div>
        </Card>
      </Reveal>
    </div>
  );
};

export default Manual;

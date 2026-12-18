import { useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Play,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Target,
  BookOpen,
  Layers,
  ShieldCheck
} from 'lucide-react';
import AgentsPanel from '../../components/agents/AgentsPanel';
import MathRenderer from '../../components/MathRenderer';
import Button from '../../components/ui/Button';
import SectionTitle from '../../components/ui/SectionTitle';
import Reveal from '../../components/ui/Reveal';
import SplitText from '../../components/ui/SplitText';
import OrbitArt from '../../components/visuals/OrbitArt';
import { useStudyContext } from '../../context/StudyContext';
import useAgents from '../../hooks/useAgents';
import usePageTitle from '../../hooks/usePageTitle';
import { getToday } from '../../utils/date';
import { sampleKnowledgePoints } from '../../mock/sampleData';
import TodayTasks from './TodayTasks';
import DashboardStats from './DashboardStats';
import WeakPointsChart from './WeakPointsChart';
import OnboardingSteps from './OnboardingSteps';
import MasteryCard from './MasteryCard';
import DemoModeBanner from './DemoModeBanner';

const TICKER_ITEMS = [
  '从折角处，继续读下去',
  'Dog-ear · Nocturne',
  'AI 出题 · 批改 · 错题复习',
  '本地优先，数据不离开这台设备',
  'PDF · Word · TXT',
  '艾宾浩斯遗忘曲线复习'
];

/** 主视觉里缓慢浮沉、明灭的金色光尘 */
const HeroMotes = () => (
  <div className="hero-motes" aria-hidden="true">
    {Array.from({ length: 16 }).map((_, i) => (
      <i
        key={i}
        style={{
          '--mote-x': `${(i * 37 + 11) % 96}%`,
          '--mote-y': `${(i * 53 + 9) % 88}%`,
          '--mote-delay': `${(i % 6) * 0.8}s`,
          '--mote-dur': `${6 + (i % 5) * 1.5}s`,
          '--mote-size': `${2 + (i % 3)}px`
        }}
      />
    ))}
  </div>
);

/**
 * 仪表盘首页 — "夜航星图 / Nocturne Observatory"
 * 原创午夜天文图书馆主视觉 + 星盘轨道 + 玻璃夜面分区
 */
const Dashboard = () => {
  const navigate = useNavigate();
  const { state, loadDemoData, dueReviewQuestions } = useStudyContext();
  const { agents, thinkAndSay } = useAgents();
  const greetSent = useRef(false);

  usePageTitle('仪表盘');

  const { materials, plan, stats, questions, answerRecords, isDemo } = state;
  const hasData = materials && materials.length > 0;
  const isNewUser = !hasData && !isDemo && answerRecords.length === 0;
  const showOnboarding = materials.length === 0 && questions.length === 0;

  const accuracy = stats.totalQuestions > 0
    ? Math.round((stats.correctCount / stats.totalQuestions) * 100)
    : 0;

  const knowledgePoints = useMemo(() => {
    if (plan && plan.knowledgePoints) {
      return plan.knowledgePoints;
    }
    return sampleKnowledgePoints;
  }, [plan]);

  const todayTasks = useMemo(() => {
    if (!hasData && !isDemo) return [];
    const today = getToday();
    const todayRecords = answerRecords.filter((r) => r.date === today);
    const recordsByKp = {};
    todayRecords.forEach((r) => {
      if (!recordsByKp[r.knowledgePointId]) {
        recordsByKp[r.knowledgePointId] = 0;
      }
      recordsByKp[r.knowledgePointId]++;
    });
    return knowledgePoints
      .filter((kp) => (kp.mastery || 0) < 80)
      .slice(0, 3)
      .map((kp) => ({
        id: kp.id,
        name: kp.name,
        targetCount: 5,
        completedCount: recordsByKp[kp.id] || 0
      }));
  }, [hasData, isDemo, knowledgePoints, answerRecords]);

  const weakPoints = useMemo(() => {
    if (answerRecords.length === 0) return [];
    const recordsByKp = {};
    answerRecords.forEach((r) => {
      if (!recordsByKp[r.knowledgePointId]) {
        recordsByKp[r.knowledgePointId] = { total: 0, wrong: 0 };
      }
      recordsByKp[r.knowledgePointId].total++;
      if (!r.isCorrect) {
        recordsByKp[r.knowledgePointId].wrong++;
      }
    });
    const kpMap = new Map();
    knowledgePoints.forEach((kp) => kpMap.set(kp.id, kp));
    return Object.entries(recordsByKp)
      .map(([kpId, data]) => {
        const kp = kpMap.get(kpId);
        if (!kp) return null;
        return {
          id: kpId,
          name: kp.name,
          errorRate: data.total > 0 ? Math.round((data.wrong / data.total) * 100) : 0
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.errorRate - a.errorRate)
      .slice(0, 6);
  }, [answerRecords, knowledgePoints]);

  const duePreviews = useMemo(() => {
    const kpMap = new Map();
    knowledgePoints.forEach((kp) => kpMap.set(kp.id, kp.name));
    return dueReviewQuestions.slice(0, 3).map((wq) => ({
      id: wq.id,
      name: kpMap.get(wq.question?.knowledgePointId) || '综合题',
      stem: wq.question?.question || ''
    }));
  }, [dueReviewQuestions, knowledgePoints]);

  const formatDate = () => {
    const now = new Date();
    const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const weekDay = weekDays[now.getDay()];
    return `${month}月${day}日 ${weekDay}`;
  };

  const handleLoadDemo = async () => {
    loadDemoData();
  };

  // 头图随指针轻微错层：光晕跟着走，底图、星盘与光尘以不同幅度浮动
  const handleHeroPointer = (e) => {
    if (e.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width - 0.5;
    const ry = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.setProperty('--hx', `${(rx + 0.5) * 100}%`);
    e.currentTarget.style.setProperty('--hy', `${(ry + 0.5) * 100}%`);
    e.currentTarget.style.setProperty('--hp-x', `${(rx * -18).toFixed(1)}px`);
    e.currentTarget.style.setProperty('--hp-y', `${(ry * -12).toFixed(1)}px`);
  };

  const handleHeroLeave = (e) => {
    e.currentTarget.style.setProperty('--hx', '72%');
    e.currentTarget.style.setProperty('--hy', '34%');
    e.currentTarget.style.setProperty('--hp-x', '0px');
    e.currentTarget.style.setProperty('--hp-y', '0px');
  };

  useEffect(() => {
    if (greetSent.current) return;
    greetSent.current = true;
    const timer = setTimeout(async () => {
      if (isNewUser) {
        await thinkAndSay('quiz-master', '你好！欢迎使用折角，我是出题官', 800);
        await thinkAndSay('explainer', '我是讲解师，有不会的题目我来帮你分析！', 800);
        await thinkAndSay('supervisor', '我是督学员，会帮你制定计划、监督学习哦！', 800);
      } else if (isDemo) {
        await thinkAndSay('quiz-master', '欢迎体验示例数据！来试试刷题功能吧！', 800);
      } else {
        await thinkAndSay('quiz-master', '欢迎回来！今天准备好开始学习了吗？', 800);
        await thinkAndSay('explainer', '遇到不会的题目随时问我，我会为你详细解析。', 1000);
        await thinkAndSay('supervisor', '今天也要保持专注，记得劳逸结合哦！', 800);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [thinkAndSay, isNewUser, isDemo]);

  /* 三段式跑马灯 */
  const ticker = (
    <div className="hero-ticker" aria-hidden="true">
      <div className="hero-ticker-track">
        {[0, 1, 2].map((group) => (
          <span key={group} className="flex items-center">
            {TICKER_ITEMS.map((text, idx) => (
              <span key={`${group}-${idx}`} className="flex items-center">
                <span className="mx-4 text-[#e3cd9c]/45">✦</span>
                {text}
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );

  /* 新用户引导视图 */
  if (showOnboarding) {
    return (
      <div className="mx-auto max-w-5xl">
        <section
          className="hero-nocturne hero-anim hero-d1 mb-10"
          onPointerMove={handleHeroPointer}
          onPointerLeave={handleHeroLeave}
        >
          <div className="hero-art" aria-hidden="true" />
          <div className="hero-scrim" aria-hidden="true" />
          <div className="hero-spotlight" aria-hidden="true" />
          <HeroMotes />
          <div className="hero-orbit" aria-hidden="true">
            <OrbitArt className="h-full w-full" />
          </div>
          <span className="hero-ghost" aria-hidden="true">Dog-ear</span>

          <div className="hero-content">
            <div className="hero-pill hero-anim hero-d2">
              <span className="dot-live" />
              {formatDate()}
              <span className="hero-pill-dot" />
              新的翻开
            </div>
            <p className="hero-kicker hero-anim hero-d2">A new page begins · 新的翻开</p>
            <h1 className="hero-headline hero-split">
              <SplitText baseDelay={0.32} step={0.045}>
                你好，欢迎使用
                <span className="hero-headline-gold">折角</span>
                <span className="hero-headline-period">.</span>
              </SplitText>
            </h1>
            <p className="hero-lede hero-anim hero-d4">
              从折角处，继续读下去 — 上传你的教材与笔记，AI 自动生成专属复习题库。
            </p>
            <div className="hero-actions hero-anim hero-d5">
              <Button variant="accent" size="lg" onClick={() => navigate('/upload')}>
                <Upload className="h-4 w-4" />
                上传我的资料
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="lg" onClick={handleLoadDemo}>
                <Play className="h-4 w-4" />
                载入示例数据
              </Button>
            </div>
          </div>

          <div className="hero-chips hero-anim hero-d5">
            <div className="hero-chip">
              <span className="hero-chip-icon"><Layers className="h-4 w-4" strokeWidth={1.7} /></span>
              <span>
                <span className="hero-chip-label">资料格式</span>
                <span className="hero-chip-value">PDF · Word · TXT</span>
              </span>
            </div>
            <div className="hero-chip">
              <span className="hero-chip-icon"><Sparkles className="h-4 w-4" strokeWidth={1.7} /></span>
              <span>
                <span className="hero-chip-label">AI 能力</span>
                <span className="hero-chip-value">出题 · 批改 · 讲解</span>
              </span>
            </div>
            <div className="hero-chip">
              <span className="hero-chip-icon"><ShieldCheck className="h-4 w-4" strokeWidth={1.7} /></span>
              <span>
                <span className="hero-chip-label">数据位置</span>
                <span className="hero-chip-value">本地优先 · 不上传</span>
              </span>
            </div>
          </div>
          {ticker}
        </section>

        {isDemo && questions.length > 0 && (
          <Reveal className="mb-10">
            <DemoModeBanner />
          </Reveal>
        )}

        <Reveal className="mb-12">
          <OnboardingSteps />
        </Reveal>

        <Reveal>
          <SectionTitle title="学习搭档" subtitle="Study Companions" />
          <AgentsPanel agents={agents} />
        </Reveal>
      </div>
    );
  }

  /* 主仪表盘视图 */
  return (
    <div>
      {isDemo && (
        <Reveal className="mb-8">
          <DemoModeBanner />
        </Reveal>
      )}

      {/* 夜航星图主视觉 */}
      <section
        className="hero-nocturne hero-anim hero-d1 mb-10"
        onPointerMove={handleHeroPointer}
        onPointerLeave={handleHeroLeave}
      >
        <div className="hero-art" aria-hidden="true" />
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-spotlight" aria-hidden="true" />
        <HeroMotes />
        <div className="hero-orbit" aria-hidden="true">
          <OrbitArt className="h-full w-full" />
        </div>
        <span className="hero-ghost" aria-hidden="true">Nocturne</span>

        <div className="hero-content">
          <div className="hero-pill hero-anim hero-d2">
            <span className="dot-live" />
            {formatDate()}
            <span className="hero-pill-dot" />
            {isDemo ? '示例数据' : '欢迎回来'}
          </div>
          <p className="hero-kicker hero-anim hero-d2">
            {isDemo ? 'Sample data · 示例数据' : 'Welcome back · 欢迎回来'}
          </p>
          <h1 className="hero-headline hero-split">
            <SplitText baseDelay={0.32} step={0.045}>
              {isDemo ? (
                <>
                  正在翻看
                  <span className="hero-headline-gold">示例数据</span>
                  <span className="hero-headline-period">.</span>
                </>
              ) : (
                <>
                  你好，
                  <span className="hero-headline-gold">欢迎回来</span>
                  <span className="hero-headline-period">.</span>
                </>
              )}
            </SplitText>
          </h1>
          <p className="hero-lede hero-anim hero-d4">
            从折角处，继续读下去 — 上传教材 / 笔记，AI 自动生成专属复习题库。
          </p>
          <div className="hero-actions hero-anim hero-d5">
            <Button variant="accent" onClick={() => navigate('/quiz')}>
              <Play className="h-4 w-4" />
              开始刷题
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => navigate('/upload')}>
              <Upload className="h-4 w-4" />
              上传资料
            </Button>
          </div>
        </div>

        <div className="hero-chips hero-anim hero-d5">
          <div className="hero-chip">
            <span className="hero-chip-icon"><Target className="h-4 w-4" strokeWidth={1.7} /></span>
            <span>
              <span className="hero-chip-label">今日正确率</span>
              <span className="hero-chip-value">{accuracy}% · 共答 {stats.totalQuestions} 题</span>
            </span>
          </div>
          <div className="hero-chip">
            <span className="hero-chip-icon"><BookOpen className="h-4 w-4" strokeWidth={1.7} /></span>
            <span>
              <span className="hero-chip-label">专属题库</span>
              <span className="hero-chip-value">{questions.length} 道题 · {materials.length} 份资料</span>
            </span>
          </div>
          <div className="hero-chip">
            <span className="hero-chip-icon"><RefreshCw className="h-4 w-4" strokeWidth={1.7} /></span>
            <span>
              <span className="hero-chip-label">到期复习</span>
              <span className="hero-chip-value">{dueReviewQuestions.length} 道错题待回顾</span>
            </span>
          </div>
        </div>
        {ticker}
      </section>

      {/* 学习概览 */}
      <section className="mb-10">
        <Reveal>
          <SectionTitle title="学习概览" subtitle="Overview" />
        </Reveal>
        <DashboardStats stats={stats} questionsCount={questions.length} />
      </section>

      {/* 今日任务 + 到期复习 */}
      <div className="mb-10 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
        <Reveal className="flex flex-col lg:col-span-8">
          <SectionTitle title="今日任务" subtitle="Today's Tasks" />
          <TodayTasks todayTasks={todayTasks} hasMaterials={hasData || isDemo} />
        </Reveal>

        <Reveal delay={110} className="flex flex-col lg:col-span-4">
          <SectionTitle title="到期复习" subtitle="Due Today" />
          <div className="note-night card-hover relative flex flex-1 flex-col p-6">
            <div className="relative z-[1] mb-5 flex items-start justify-between">
              <div>
                <p className="mb-1 font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-[#e3cd9c]/70">
                  Spaced Repetition
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[#e3cd9c]/55">艾宾浩斯遗忘曲线</p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#c9a96a]/60 bg-[#c9a96a]/10">
                <RefreshCw className="h-4 w-4 text-[#e6cf9a]" strokeWidth={2} />
              </div>
            </div>
            <div className="relative z-[1] mb-6 flex items-baseline gap-2">
              <span className="font-serif text-[62px] leading-none tabular-nums text-[#f3e4bd]">
                {dueReviewQuestions.length}
              </span>
              <span className="text-sm text-[#e9e2ce]/65">道错题到期</span>
            </div>
            {duePreviews.length > 0 ? (
              <ul className="relative z-[1] mb-6 space-y-2.5">
                {duePreviews.map((item, idx) => (
                  <li
                    key={item.id}
                    className="rounded-[2px] border border-[#c9a96a]/20 bg-[#0b1024]/55 px-3 py-2"
                    style={{ '--i': idx }}
                  >
                    <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#e3cd9c]/60">
                      {item.name}
                    </p>
                    <div className="mt-1 line-clamp-1 text-[12.5px] leading-relaxed text-[#e9e2ce]/85">
                      <MathRenderer text={item.stem} />
                    </div>
                  </li>
                ))}
                {dueReviewQuestions.length > 3 && (
                  <li className="font-mono text-[10px] tracking-[0.12em] text-[#e3cd9c]/50">
                    + 还有 {dueReviewQuestions.length - 3} 道待复习
                  </li>
                )}
              </ul>
            ) : (
              <p className="relative z-[1] mb-6 text-[13px] leading-relaxed text-[#e9e2ce]/60">
                今天没有到期的错题，保持节奏就好。
              </p>
            )}
            <Button
              variant="secondary"
              className="relative z-[1] mt-auto w-full"
              onClick={() => navigate('/wrong-book')}
              disabled={dueReviewQuestions.length === 0}
            >
              去错题本复习
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Reveal>
      </div>

      {/* 薄弱知识点 + 掌握度 */}
      <div className="mb-10 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
        <Reveal className="flex flex-col lg:col-span-8">
          <SectionTitle title="薄弱知识点" subtitle="Weak Points" />
          <WeakPointsChart weakPoints={weakPoints} />
        </Reveal>

        <Reveal delay={110} className="flex flex-col lg:col-span-4">
          <SectionTitle title="掌握度" subtitle="Mastery" />
          <MasteryCard answerRecords={answerRecords} />
        </Reveal>
      </div>

      {/* 学习搭档 */}
      <section>
        <Reveal>
          <SectionTitle title="学习搭档" subtitle="Study Companions" />
          <AgentsPanel agents={agents} />
        </Reveal>
      </section>
    </div>
  );
};

export default Dashboard;

import { useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Play, Sparkles, RefreshCw, ArrowRight } from 'lucide-react';
import AgentsPanel from '../../components/agents/AgentsPanel';
import MathRenderer from '../../components/MathRenderer';
import Button from '../../components/ui/Button';
import SectionTitle from '../../components/ui/SectionTitle';
import { useStudyContext } from '../../context/StudyContext';
import useAgents from '../../hooks/useAgents';
import usePageTitle from '../../hooks/usePageTitle';
import useStaggerAnimation from '../../hooks/useStaggerAnimation';
import { getToday } from '../../utils/date';
import { sampleKnowledgePoints } from '../../mock/sampleData';
import TodayTasks from './TodayTasks';
import DashboardStats from './DashboardStats';
import WeakPointsChart from './WeakPointsChart';
import OnboardingSteps from './OnboardingSteps';
import MasteryCard from './MasteryCard';
import DemoModeBanner from './DemoModeBanner';

/**
 * 仪表盘首页 — "银夜书页 / Silver Nocturne"
 * 午夜星夜主视觉 + 象牙纸面编辑式分区 + 古金细线点缀
 */
const Dashboard = () => {
  const navigate = useNavigate();
  const { state, loadDemoData, dueReviewQuestions } = useStudyContext();
  const { agents, thinkAndSay } = useAgents();
  const greetSent = useRef(false);
  const pageRef = useStaggerAnimation([], '.stagger-item');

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
    const todayRecords = answerRecords.filter(r => r.date === today);
    const recordsByKp = {};
    todayRecords.forEach(r => {
      if (!recordsByKp[r.knowledgePointId]) {
        recordsByKp[r.knowledgePointId] = 0;
      }
      recordsByKp[r.knowledgePointId]++;
    });
    return knowledgePoints
      .filter(kp => (kp.mastery || 0) < 80)
      .slice(0, 3)
      .map(kp => ({
        id: kp.id,
        name: kp.name,
        targetCount: 5,
        completedCount: recordsByKp[kp.id] || 0
      }));
  }, [hasData, isDemo, knowledgePoints, answerRecords]);

  const weakPoints = useMemo(() => {
    if (answerRecords.length === 0) return [];
    const recordsByKp = {};
    answerRecords.forEach(r => {
      if (!recordsByKp[r.knowledgePointId]) {
        recordsByKp[r.knowledgePointId] = { total: 0, wrong: 0 };
      }
      recordsByKp[r.knowledgePointId].total++;
      if (!r.isCorrect) {
        recordsByKp[r.knowledgePointId].wrong++;
      }
    });
    const kpMap = new Map();
    knowledgePoints.forEach(kp => kpMap.set(kp.id, kp));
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
    knowledgePoints.forEach(kp => kpMap.set(kp.id, kp.name));
    return dueReviewQuestions.slice(0, 3).map(wq => ({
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

  // 新用户引导视图
  if (showOnboarding) {
    return (
      <div ref={pageRef} className="mx-auto max-w-5xl">
        {/* 午夜星夜主视觉 */}
        <section className="hero-night stagger-item mb-10 p-7 sm:p-12">
          <span className="hero-ghost" aria-hidden="true">Dog-ear</span>
          <div className="relative z-[1] max-w-2xl">
            <p className="mb-4 flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.28em] text-[#e3cd9c]/75">
              <span className="dot-live" />
              {formatDate()}
            </p>
            <p className="mb-4 font-display text-[13px] italic tracking-[0.08em] text-[#e3cd9c]/70">
              A new page begins
            </p>
            <h1 className="mb-5">
              你好，欢迎使用
              <span className="text-[#d6b475]">折角</span>
            </h1>
            <p className="mb-9 max-w-xl text-[15px] leading-relaxed text-[#e9e2ce]/75">
              从折角处，继续读下去 — 上传你的教材与笔记，AI 自动生成专属复习题库。
            </p>
            <div className="flex flex-wrap items-center gap-3">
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
          <div className="relative z-[1] mt-10 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-[#c9a96a]/25 pt-5 text-[12px] text-[#e9e2ce]/65">
            <span className="flex items-center gap-2 font-display tracking-[0.14em]">
              <Sparkles className="h-3.5 w-3.5 text-[#d6b475]" /> PDF · Word · TXT
            </span>
            <span className="font-mono tracking-[0.12em]">本地优先 · 数据不离开这台设备</span>
            <span className="font-mono tracking-[0.12em]">AI 出题 · 批改 · 错题复习</span>
          </div>
        </section>

        {isDemo && questions.length > 0 && (
          <div className="mb-10 stagger-item">
            <DemoModeBanner />
          </div>
        )}

        <div className="mb-12 stagger-item">
          <OnboardingSteps />
        </div>

        <div className="stagger-item">
          <AgentsPanel agents={agents} />
        </div>
      </div>
    );
  }

  // 主仪表盘视图 —— 学习闭环：概览 → 今日任务/到期复习 → 薄弱/掌握 → 学习搭档
  return (
    <div ref={pageRef}>
      {isDemo && (
        <div className="mb-8 stagger-item">
          <DemoModeBanner />
        </div>
      )}

      {/* 午夜星夜主视觉 */}
      <section className="hero-night stagger-item mb-9 p-7 sm:p-10 lg:p-11">
        <span className="hero-ghost" aria-hidden="true">Nocturne</span>
        <div className="relative z-[1] max-w-2xl">
          <p className="mb-4 flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.28em] text-[#e3cd9c]/75">
            <span className="dot-live" />
            {formatDate()}
          </p>
          <p className="mb-4 font-display text-[13px] italic tracking-[0.08em] text-[#e3cd9c]/70">
            {isDemo ? 'Sample data · 示例数据' : 'Welcome back · 欢迎回来'}
          </p>
          <h1 className="mb-5">
            {isDemo ? '示例数据' : '你好，欢迎回来'}
            <span className="text-[#d6b475]">.</span>
          </h1>
          <p className="mb-8 max-w-xl text-[15px] leading-relaxed text-[#e9e2ce]/75">
            从折角处，继续读下去 — 上传教材 / 笔记，AI 自动生成专属复习题库。
          </p>
          <div className="flex flex-wrap items-center gap-3">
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
      </section>

      {/* 学习概览 - 通栏四卡 */}
      <section className="stagger-item mb-10">
        <SectionTitle title="学习概览" subtitle="Overview" />
        <DashboardStats stats={stats} questionsCount={questions.length} />
      </section>

      {/* 今日任务 + 到期复习：等高并排 */}
      <div className="mb-10 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
        <div className="stagger-item flex flex-col lg:col-span-8">
          <SectionTitle title="今日任务" subtitle="Today's Tasks" />
          <TodayTasks todayTasks={todayTasks} hasMaterials={hasData || isDemo} />
        </div>

        <div className="stagger-item flex flex-col lg:col-span-4">
          <SectionTitle title="到期复习" subtitle="Due Today" />
          <div className="note-night card-hover relative flex flex-1 flex-col p-6">
            <div className="relative z-[1] mb-5 flex items-start justify-between">
              <div>
                <p className="mb-1 font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-[#e3cd9c]/70">
                  Spaced Repetition
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[#e3cd9c]/55">艾宾浩斯遗忘曲线</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c9a96a]/60 bg-[#c9a96a]/10">
                <RefreshCw className="h-4 w-4 text-[#e6cf9a]" strokeWidth={2} />
              </div>
            </div>
            <div className="relative z-[1] mb-6 flex items-baseline gap-2">
              <span className="font-serif text-[56px] leading-none tabular-nums text-[#f3e4bd]">
                {dueReviewQuestions.length}
              </span>
              <span className="text-sm text-[#e9e2ce]/65">道错题到期</span>
            </div>
            {duePreviews.length > 0 ? (
              <ul className="relative z-[1] mb-6 space-y-2.5">
                {duePreviews.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-[2px] border border-[#c9a96a]/20 bg-[#0b1024]/55 px-3 py-2"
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
        </div>
      </div>

      {/* 薄弱知识点 + 掌握度：同为复盘洞察 */}
      <div className="mb-10 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
        <div className="stagger-item flex flex-col lg:col-span-8">
          <SectionTitle title="薄弱知识点" subtitle="Weak Points" />
          <WeakPointsChart weakPoints={weakPoints} />
        </div>

        <div className="stagger-item flex flex-col lg:col-span-4">
          <SectionTitle title="掌握度" subtitle="Mastery" />
          <MasteryCard answerRecords={answerRecords} />
        </div>
      </div>

      {/* 学习搭档：全宽三列，不再挤在窄侧栏里 */}
      <section className="stagger-item">
        <SectionTitle title="学习搭档" subtitle="Study Companions" />
        <AgentsPanel agents={agents} />
      </section>
    </div>
  );
};

export default Dashboard;

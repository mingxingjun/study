import { TrendingUp, Clock, Target, Hourglass } from 'lucide-react';
import Card from '../../components/ui/Card';
import Reveal from '../../components/ui/Reveal';
import useCountUp from '../../hooks/useCountUp';

const SPARKS = [
  [4, 16, 11, 20, 15, 26, 22, 30],
  [8, 10, 14, 12, 18, 16, 23, 20],
  [5, 9, 7, 15, 13, 19, 17, 24],
  [12, 10, 16, 14, 20, 18, 22, 26]
];

const Sparkline = ({ index, active }) => {
  const values = SPARKS[index % SPARKS.length];
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 96},${30 - v}`).join(' ');
  return (
    <svg className="stat-spark" viewBox="0 0 100 36" fill="none" aria-hidden="true">
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={active ? 'spark-line is-lit' : 'spark-line'}
      />
      <circle cx="96" cy={30 - values[values.length - 1]} r="2" fill="currentColor" />
    </svg>
  );
};

/**
 * 单个统计卡片
 * 大数字滚动 + 迷你折线 + 底部进度轨
 */
const StatCard = ({ item, index }) => {
  const animatedValue = useCountUp(item.value, { duration: 1400 });

  return (
    <Reveal delay={index * 80}>
      <Card hover tilt className="stat-card group h-full p-5" elevated>
        <div className="mb-5 flex items-center justify-between">
          <span className="stat-icon">{item.icon}</span>
          <span className="font-mono text-[10px] tabular-nums tracking-[0.18em] text-[#e3cd9c]/40">
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5">
              <span className="stat-value tabular-nums text-primary">{animatedValue}</span>
              {item.unit && <span className="font-mono text-xs text-[#e3cd9c]/55">{item.unit}</span>}
            </div>
            <p className="mt-2 font-serif text-[15px] tracking-[0.06em] text-[#f4ede0]">{item.title}</p>
            <p className="mt-1 truncate text-[11px] text-[#aebadb]/65">
              {item.label} · {item.subtext}
            </p>
          </div>
          <Sparkline index={index} active={item.value > 0} />
        </div>

        <div className="stat-track mt-4">
          <span style={{ width: `${Math.min(100, Math.max(3, item.progress || 0))}%` }} />
        </div>
      </Card>
    </Reveal>
  );
};

/**
 * 仪表盘统计卡片组 - 夜航星图版
 */
const DashboardStats = ({ stats, questionsCount = 0 }) => {
  const accuracy = stats.totalQuestions > 0
    ? Math.round((stats.correctCount / stats.totalQuestions) * 100)
    : 0;
  const studyTime = stats.todayQuestions * 3 || 0;
  const savedMinutes = Math.round(questionsCount * 1.5);

  const items = [
    {
      icon: <TrendingUp className="h-4 w-4" strokeWidth={1.8} />,
      title: '正确率',
      value: accuracy,
      unit: '%',
      label: accuracy >= 80 ? '表现优秀' : accuracy >= 60 ? '继续努力' : '需要加油',
      subtext: `共答 ${stats.totalQuestions} 题`,
      progress: accuracy
    },
    {
      icon: <Clock className="h-4 w-4" strokeWidth={1.8} />,
      title: '今日时长',
      value: studyTime,
      unit: '分钟',
      label: studyTime >= 30 ? '专注良好' : studyTime > 0 ? '刚刚开始' : '尚未开始',
      subtext: `今日答题 ${stats.todayQuestions} 道`,
      progress: (studyTime / 60) * 100
    },
    {
      icon: <Hourglass className="h-4 w-4" strokeWidth={1.8} />,
      title: '节省整理',
      value: savedMinutes,
      unit: '分钟',
      label: savedMinutes > 0 ? 'AI 已代劳' : '待生成题库',
      subtext: `已生成 ${questionsCount} 道题`,
      progress: (savedMinutes / 120) * 100
    },
    {
      icon: <Target className="h-4 w-4" strokeWidth={1.8} />,
      title: '整体进度',
      value: stats.overallProgress || 0,
      unit: '%',
      label: (stats.overallProgress || 0) >= 50 ? '过半进程' : '稳步推进',
      subtext: '按复习计划推进',
      progress: stats.overallProgress || 0
    }
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item, idx) => (
        <StatCard key={idx} item={item} index={idx} />
      ))}
    </div>
  );
};

export default DashboardStats;

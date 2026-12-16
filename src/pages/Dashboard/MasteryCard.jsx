import { useMemo } from 'react';
import Card from '../../components/ui/Card';
import useCountUp from '../../hooks/useCountUp';

/**
 * 圆环进度 — 金箔渐变描边
 */
const CircularProgress = ({ value, size = 136, strokeWidth = 6 }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;
  const angle = (value / 100) * Math.PI * 2;
  const dotX = size / 2 + radius * Math.cos(angle);
  const dotY = size / 2 + radius * Math.sin(angle);

  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <div className="mastery-ring-halo" aria-hidden="true" />
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="mastery-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f7e6c0" />
            <stop offset="0.55" stopColor="#d6b475" />
            <stop offset="1" stopColor="#9b7f4a" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#1b2444" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#mastery-gold)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)]"
        />
        {value > 0 && (
          <circle cx={dotX} cy={dotY} r="3" fill="#f6e6c4" stroke="#0b1024" strokeWidth={1.4} />
        )}
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="font-serif text-[34px] leading-none tabular-nums text-[#f6e8c8]">{value}</span>
        <span className="mt-1 font-mono text-[9px] tracking-[0.2em] text-[#e3cd9c]/55">PCT</span>
      </div>
    </div>
  );
};

/**
 * 整体掌握度卡片 — 夜航星图版
 */
const MasteryCard = ({ answerRecords = [] }) => {
  const { mastery, correctCount, wrongCount } = useMemo(() => {
    const total = answerRecords.length;
    const correct = answerRecords.filter((record) => record.isCorrect).length;
    return {
      mastery: total === 0 ? 0 : Math.round((correct / total) * 100),
      correctCount: correct,
      wrongCount: total - correct
    };
  }, [answerRecords]);

  const label = mastery >= 80 ? '表现优秀' : mastery >= 60 ? '稳步提升' : '持续积累';
  const displayMastery = useCountUp(mastery, { duration: 1400 });

  return (
    <Card className="mastery-wrap flex flex-1 flex-col p-6" elevated>
      <div className="relative z-[1] flex flex-1 flex-col items-center gap-6 sm:flex-row sm:items-center">
        <CircularProgress value={displayMastery} />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="mb-2 font-display text-[10px] font-semibold uppercase tracking-[0.28em] text-[#e3cd9c]/55">
            Mastery Index
          </p>
          <div className="mb-2 flex items-baseline justify-center gap-1.5 sm:justify-start">
            <span className="font-serif text-5xl leading-none tabular-nums text-[#f6e8c8]">{displayMastery}</span>
            <span className="font-mono text-lg text-[#e3cd9c]/60">%</span>
          </div>
          <div className="mb-3 flex items-center justify-center gap-2 sm:justify-start">
            <span className="h-1.5 w-1.5 rotate-45 bg-[#e6cf9a]" />
            <span className="font-serif text-[15px] tracking-[0.08em] text-[#f4ede0]">{label}</span>
          </div>
          <p className="font-mono text-[10px] tabular-nums tracking-[0.08em] text-[#aebadb]/55">
            基于 {answerRecords.length} 条答题记录
          </p>
        </div>
      </div>

      <div className="relative z-[1] mt-6 grid grid-cols-2 gap-3">
        <div className="mastery-tile">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#e3cd9c]/55">Correct</p>
          <p className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-serif text-2xl leading-none tabular-nums text-[#f0dcb0]">{correctCount}</span>
            <span className="font-mono text-[10px] text-[#aebadb]/55">题答对</span>
          </p>
        </div>
        <div className="mastery-tile">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#e3cd9c]/55">Review</p>
          <p className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-serif text-2xl leading-none tabular-nums text-[#f0b4ba]">{wrongCount}</span>
            <span className="font-mono text-[10px] text-[#aebadb]/55">题待巩固</span>
          </p>
        </div>
      </div>
    </Card>
  );
};

export default MasteryCard;

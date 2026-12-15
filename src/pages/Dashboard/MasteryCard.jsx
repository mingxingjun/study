import { useMemo } from 'react';
import Card from '../../components/ui/Card';
import useCountUp from '../../hooks/useCountUp';

/**
 * 圆环进度组件 - 大号深蓝圆环
 */
const CircularProgress = ({ value, size = 120, strokeWidth = 5, color = '#c9a96a' }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;
  const angle = (value / 100) * Math.PI * 2;
  const dotX = size / 2 + radius * Math.cos(angle);
  const dotY = size / 2 + radius * Math.sin(angle);

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#232d4a"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)]"
        />
        {value > 0 && (
          <circle cx={dotX} cy={dotY} r={2.4} fill="#f0dcb0" stroke="#10162b" strokeWidth={1.2} />
        )}
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="font-serif text-3xl leading-none text-primary tabular-nums">
          {value}
        </span>
        <span className="mt-1 font-mono text-[10px] text-gray-400">%</span>
      </div>
    </div>
  );
};

/**
 * 整体掌握度卡片 - Refined Editorial
 */
const MasteryCard = ({ answerRecords = [] }) => {
  const { mastery, correctCount, wrongCount } = useMemo(() => {
    const total = answerRecords.length;
    const correct = answerRecords.filter(record => record.isCorrect).length;
    return {
      mastery: total === 0 ? 0 : Math.round((correct / total) * 100),
      correctCount: correct,
      wrongCount: total - correct
    };
  }, [answerRecords]);

  const label = mastery >= 80 ? '表现优秀' : mastery >= 60 ? '稳步提升' : '持续积累';
  const displayMastery = useCountUp(mastery, { duration: 1400 });

  return (
    <Card className="card-hover flex flex-1 flex-col p-6" elevated>
      <div className="flex flex-1 items-center gap-6">
        <CircularProgress value={displayMastery} />
        <div className="flex-1">
          <div className="mb-2 flex items-baseline gap-1.5">
            <span className="font-serif text-4xl leading-none text-primary tabular-nums">
              {displayMastery}
            </span>
            <span className="font-mono text-sm text-gray-500">%</span>
          </div>
          <div className="mb-3 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 bg-accent" />
            <span className="text-xs text-gray-500">{label}</span>
          </div>
          <p className="font-mono text-[10px] tabular-nums text-gray-400">
            基于 {answerRecords.length} 条答题记录
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-primary/10 bg-primary/10">
        <div className="bg-[#0f1529] px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-gray-400">Correct</p>
          <p className="mt-1 flex items-baseline gap-1.5">
            <span className="font-serif text-xl leading-none tabular-nums text-[#e6cf9a]">{correctCount}</span>
            <span className="font-mono text-[10px] text-gray-500">题答对</span>
          </p>
        </div>
        <div className="bg-[#0f1529] px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-gray-400">Review</p>
          <p className="mt-1 flex items-baseline gap-1.5">
            <span className="font-serif text-xl leading-none tabular-nums text-[#f0b4ba]">{wrongCount}</span>
            <span className="font-mono text-[10px] text-gray-500">题待巩固</span>
          </p>
        </div>
      </div>
    </Card>
  );
};

export default MasteryCard;

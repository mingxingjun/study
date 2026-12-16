import { AlertCircle } from 'lucide-react';
import Card from '../../components/ui/Card';

/**
 * 薄弱知识点条形图 - 夜航星图版
 */
const WeakPointsChart = ({ weakPoints }) => {
  if (!weakPoints || weakPoints.length === 0) {
    return (
      <Card className="flex flex-1 flex-col p-6" elevated>
        <div className="flex min-h-48 flex-1 flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-[#c9a96a]/45 bg-[#c9a96a]/[0.06]">
            <AlertCircle className="h-5 w-5 text-[#e3cd9c]/65" strokeWidth={1.8} />
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-[#aebadb]/65">
            暂无答题数据，开始刷题后将显示薄弱知识点分析。
          </p>
        </div>
      </Card>
    );
  }

  const getLevel = (rate) => {
    if (rate >= 60) return { label: '严重薄弱', cls: 'weak-severe', badge: 'severe' };
    if (rate >= 30) return { label: '需要巩固', cls: 'weak-warn', badge: 'warn' };
    return { label: '基本掌握', cls: 'weak-mild', badge: 'mild' };
  };

  const maxRate = Math.max(...weakPoints.map((p) => p.errorRate), 100);

  return (
    <Card className="flex flex-1 flex-col p-6" elevated>
      <div className="mb-6 flex items-center justify-between">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#e3cd9c]/60">
          <span className="h-1.5 w-1.5 rotate-45 bg-[#e6cf9a]" />
          Error Rate
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[#aebadb]/60">
          共 <span className="text-[#f0dcb0]">{weakPoints.length}</span> 项
        </span>
      </div>

      <div className="space-y-5">
        {weakPoints.map((point, idx) => {
          const level = getLevel(point.errorRate);
          const barWidth = Math.max(3, (point.errorRate / maxRate) * 100);
          return (
            <div key={point.id} className="weak-row group" style={{ '--i': idx }}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 shrink-0 font-serif text-base tabular-nums text-[#e3cd9c]/45">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="truncate font-serif text-[15px] tracking-[0.04em] text-[#f4ede0]">
                    {point.name}
                  </span>
                  <span className={`weak-badge ${level.badge} hidden sm:inline-flex`}>{level.label}</span>
                </div>
                <div className="flex shrink-0 items-baseline gap-1">
                  <span className={`font-serif text-xl tabular-nums ${level.cls}`}>{point.errorRate}</span>
                  <span className="font-mono text-[10px] text-[#aebadb]/50">%</span>
                </div>
              </div>

              <div className="ml-9 h-2 overflow-hidden rounded-full bg-[#131b38]">
                <div
                  className={`weak-bar ${level.cls}`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#c9a96a]/15 pt-5">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rotate-45 bg-[#f08a9b]" />
          <span className="text-[11px] text-[#aebadb]/65">严重薄弱 (≥60%)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rotate-45 bg-[#e6c27a]" />
          <span className="text-[11px] text-[#aebadb]/65">需要巩固 (30-59%)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rotate-45 bg-[#8fa6dd]" />
          <span className="text-[11px] text-[#aebadb]/65">基本掌握 (&lt;30%)</span>
        </div>
      </div>
    </Card>
  );
};

export default WeakPointsChart;

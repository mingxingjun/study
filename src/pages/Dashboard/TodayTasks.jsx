import { useNavigate } from 'react-router-dom';
import { Upload, Play, ArrowRight, Check } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';

/**
 * 今日任务 - 夜航星图版
 */
const TodayTasks = ({ todayTasks, hasMaterials }) => {
  const navigate = useNavigate();

  if (!hasMaterials) {
    return (
      <Card className="flex flex-1 flex-col p-6" elevated>
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-[#c9a96a]/45 bg-[#c9a96a]/[0.06]">
            <Upload className="h-6 w-6 text-[#e3cd9c]/75" strokeWidth={1.6} />
          </div>
          <h3 className="mb-2 font-serif text-xl tracking-[0.06em] text-[#f4ede0]">
            还没有上传复习资料
          </h3>
          <p className="mx-auto mb-6 max-w-xs text-sm leading-relaxed text-[#aebadb]/70">
            上传资料后，我会为你制定个性化的复习计划。
          </p>
          <Button onClick={() => navigate('/upload')}>
            <Upload className="h-4 w-4" />
            上传资料
          </Button>
        </div>
      </Card>
    );
  }

  if (!todayTasks || todayTasks.length === 0) {
    return (
      <Card className="flex flex-1 flex-col p-6" elevated>
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#c9a96a]/50 bg-[#c9a96a]/10">
            <Check className="h-6 w-6 text-[#f0dcb0]" strokeWidth={1.8} />
          </div>
          <h3 className="mb-2 font-serif text-xl tracking-[0.06em] text-[#f4ede0]">
            今日任务已完成
          </h3>
          <p className="mx-auto mb-6 max-w-xs text-sm leading-relaxed text-[#aebadb]/70">
            明天会有新的复习任务等着你，今晚先把这一页合上。
          </p>
          <Button variant="secondary" onClick={() => navigate('/quiz')}>
            <Play className="h-4 w-4" />
            继续刷题
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="flex flex-1 flex-col p-6" elevated>
      <div className="mb-5 flex items-center justify-between">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#e3cd9c]/60">
          <span className="h-1.5 w-1.5 rotate-45 bg-[#e6cf9a]" />
          Daily Plan
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[#aebadb]/65">
          <span className="font-semibold text-[#f0dcb0]">{todayTasks.length}</span> 项待复习
        </span>
      </div>

      <div className="mb-7 space-y-3">
        {todayTasks.map((task, idx) => {
          const percentage = Math.min(100, Math.round((task.completedCount / task.targetCount) * 100));
          const isDone = task.completedCount >= task.targetCount;
          return (
            <div
              key={task.id}
              className={`task-row ${isDone ? 'task-done' : ''}`}
              style={{ '--i': idx }}
            >
              <span className="task-index">{String(idx + 1).padStart(2, '0')}</span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-serif text-[15px] tracking-[0.04em] text-[#f4ede0]">
                  {task.name}
                </h3>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-[#aebadb]/55">
                  目标 {task.targetCount} 题
                </p>
              </div>
              <div className="w-24 shrink-0 sm:w-32">
                <div className="task-bar">
                  <span style={{ width: `${percentage}%` }} />
                </div>
                <p className="mt-1.5 text-right font-mono text-[10px] tabular-nums text-[#aebadb]/60">
                  <span className={isDone ? 'font-semibold text-[#e6cf9a]' : ''}>
                    {task.completedCount}
                  </span>
                  /{task.targetCount}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <Button className="mt-auto w-full" onClick={() => navigate('/quiz')}>
        <Play className="h-4 w-4" />
        开始刷题
        <ArrowRight className="h-4 w-4" />
      </Button>
    </Card>
  );
};

export default TodayTasks;

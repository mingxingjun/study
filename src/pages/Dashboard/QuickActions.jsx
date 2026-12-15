import { useNavigate } from 'react-router-dom';
import { Upload, BookOpen, BookX, Clock, ArrowUpRight } from 'lucide-react';
import Card from '../../components/ui/Card';
import SectionTitle from '../../components/ui/SectionTitle';

const actions = [
  {
    id: 'upload',
    title: '上传资料',
    description: '导入复习材料',
    icon: Upload,
    path: '/upload'
  },
  {
    id: 'quiz',
    title: '开始刷题',
    description: '开始今日练习',
    icon: BookOpen,
    path: '/quiz'
  },
  {
    id: 'wrong-book',
    title: '错题本',
    description: '复习错题',
    icon: BookX,
    path: '/wrong-book'
  },
  {
    id: 'supervise',
    title: '督学中心',
    description: '查看学习计划',
    icon: Clock,
    path: '/supervise'
  }
];

/**
 * 快捷入口 - 编辑式编号 + 衬线大字
 */
const QuickActions = () => {
  const navigate = useNavigate();

  return (
    <div>
      <SectionTitle title="快捷入口" subtitle="Quick Actions" />

      <div className="grid grid-cols-2 gap-3">
        {actions.map((action, idx) => {
          const Icon = action.icon;
          return (
            <Card
              key={action.id}
              hover
              className="p-5 relative group"
              onClick={() => navigate(action.path)}
            >
              <ArrowUpRight className="absolute right-4 top-4 h-3.5 w-3.5 text-accent/40 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-dark" />

              {/* 大号展示编号 */}
              <span className="mb-3 block font-serif text-2xl tabular-nums text-accent/30 transition-colors duration-150 group-hover:text-accent-dark">
                {String(idx + 1).padStart(2, '0')}
              </span>

              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-accent/30 bg-accent/10 transition-colors duration-150 group-hover:border-primary group-hover:bg-accent-light">
                <Icon className="h-4 w-4 text-accent-dark transition-colors duration-150 group-hover:text-primary" strokeWidth={2} />
              </div>

              <h3 className="mb-0.5 text-sm font-semibold text-primary">
                {action.title}
              </h3>
              <p className="text-[11px] text-gray-500">{action.description}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default QuickActions;

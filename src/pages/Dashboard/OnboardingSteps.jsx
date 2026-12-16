import { useNavigate } from 'react-router-dom';
import { Upload, Sparkles, BookOpen, ArrowRight } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import SectionTitle from '../../components/ui/SectionTitle';
import Reveal from '../../components/ui/Reveal';

/**
 * 首次使用三步引导 — 夜航星图版
 */
const OnboardingSteps = () => {
  const navigate = useNavigate();

  const steps = [
    {
      id: 'upload',
      index: '01',
      title: '上传学习资料',
      description: '支持 PDF / Word / TXT，导入你的教材、笔记或讲义。',
      icon: Upload
    },
    {
      id: 'parse',
      index: '02',
      title: 'AI 解析生成题库',
      description: '自动提取知识点，生成专属选择题、填空题与解析。',
      icon: Sparkles
    },
    {
      id: 'practice',
      index: '03',
      title: '刷题、批改、错题复习',
      description: '智能评估掌握度，自动收录错题并按遗忘曲线复习。',
      icon: BookOpen,
      isLast: true
    }
  ];

  return (
    <div>
      <SectionTitle title="三步开始" subtitle="Get Started" />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <Reveal key={step.id} delay={idx * 110}>
              <Card hover tilt className="step-card group relative h-full overflow-hidden p-6" elevated>
                <span className="step-index" aria-hidden="true">{step.index}</span>

                <div className="relative z-[1]">
                  <div className="step-icon mb-5">
                    <Icon className="h-[18px] w-[18px] text-[#f0dcb0]" strokeWidth={1.8} />
                  </div>

                  <h3 className="mb-2 font-serif text-lg tracking-[0.05em] text-[#f4ede0]">
                    {step.title}
                  </h3>

                  <p className="mb-6 text-sm leading-relaxed text-[#aebadb]/70">
                    {step.description}
                  </p>

                  {step.isLast ? (
                    <Button className="w-full" onClick={() => navigate('/upload')}>
                      上传我的资料
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#e3cd9c]/45">
                      <span className="h-px w-6 bg-[#c9a96a]/40" />
                      <span>Step {idx + 1}</span>
                    </div>
                  )}
                </div>
              </Card>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
};

export default OnboardingSteps;

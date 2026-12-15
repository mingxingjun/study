import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * 页面级错误边界
 *
 * 之前任何一个页面抛出渲染错误都会让整棵 React 树卸载 → 白屏。
 * 现在单个页面崩溃只影响内容区：侧边栏仍可用，并提供重试与刷新本页两个出口。
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] 页面渲染失败:', error, info?.componentStack);
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;

    if (!error) return this.props.children;

    return (
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] px-5 pb-24 pt-24 sm:px-8 lg:px-12 lg:pt-[108px]"
      >
        <div className="paper-card paper-tint-red error-card mx-auto max-w-xl p-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-red-500/50 bg-red-500 text-[#2a1519] shadow-[0_8px_18px_-8px_rgba(148,63,71,0.7)]">
            <AlertTriangle className="h-5 w-5" strokeWidth={2.1} />
          </div>

          <p className="eyebrow mb-2">Render Error · 页面出错</p>
          <h1 className="mb-3 font-serif text-2xl text-primary">这个页面没能画出来</h1>
          <p className="mb-6 text-sm leading-relaxed text-gray-500">
            其它页面还能正常使用。可以先重试一次；如果同样出错，刷新页面通常就能恢复。
          </p>

          <pre className="mb-6 max-h-32 overflow-auto border border-primary/15 bg-gray-50/80 p-3.5 font-mono text-[11px] leading-relaxed text-gray-600">
            {String(error?.message || error)}
          </pre>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-frame btn-primary px-4 py-2.5 text-[13px]"
            >
              <RotateCcw size={15} strokeWidth={2.2} />
              重试
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-frame btn-secondary px-4 py-2.5 text-[13px]"
            >
              刷新页面
            </button>
          </div>
        </div>
      </main>
    );
  }
}

export default ErrorBoundary;

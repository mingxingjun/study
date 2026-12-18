import { BrowserRouter as Router, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import { Suspense, useEffect, useRef } from 'react';
import { animate, utils } from 'animejs';
import Navbar from './components/layout/Navbar';
import StarSky from './components/layout/StarSky';
import ErrorBoundary from './components/ErrorBoundary';
import { pages, prefetchRoutesIdle } from './router/pages';
import useReducedMotion from './hooks/useReducedMotion';

const { '/': Dashboard, '/upload': Upload, '/quiz': Quiz, '/wrong-book': WrongBook,
  '/question-bank': QuestionBank, '/supervise': Supervise, '/settings': Settings,
  '/manual': Manual, '/providers': Providers, '*': NotFound } = pages;

function RouteProgress() {
  const { pathname } = useLocation();
  return <div key={pathname} className="route-progress" aria-hidden="true" />;
}

/** 切页时横贯屏幕的金色扫光：像翻过一页时掠过纸面的光 */
function RouteSweep() {
  const { pathname } = useLocation();
  return <span key={pathname} className="route-sweep" aria-hidden="true" />;
}

/**
 * 滚动位置管理
 * 前进/切页 → 回到顶部；浏览器后退 → 还原原来的滚动位置。
 * 之前一律滚到顶部，从长列表返回时要重新往下翻，很打断节奏。
 */
const scrollPositions = new Map();

function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { pathname, key } = location;

  // 滚动时持续记录当前位置（而不是离开时才读，那时 DOM 可能已经换成新页面）
  useEffect(() => {
    if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    const record = () => scrollPositions.set(key, window.scrollY);
    window.addEventListener('scroll', record, { passive: true });
    return () => window.removeEventListener('scroll', record);
  }, [key]);

  useEffect(() => {
    if (navigationType === 'POP') {
      const saved = scrollPositions.get(key);
      if (typeof saved === 'number') {
        // 等页面内容渲染完成再还原，否则会被截断到当前高度
        requestAnimationFrame(() => window.scrollTo(0, saved));
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, key, navigationType]);

  return null;
}

/**
 * 页面骨架屏：懒加载页面的占位，尺寸与真实内容对齐，避免加载完成时跳动
 */
function RouteSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">页面加载中</span>
      <div className="mb-4 h-3 w-24 bg-accent/25" />
      <div className="mb-3 h-11 w-2/3 max-w-md bg-primary/15" />
      <div className="mb-9 h-2.5 w-52 bg-primary/10" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="paper-card h-28 opacity-70" />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="paper-card h-64 opacity-70 lg:col-span-2" />
        <div className="paper-card h-64 opacity-70" />
      </div>
    </div>
  );
}

/**
 * 页面切换动画包装器
 * 路由变化时内容区淡入 + 轻微上移 + 柔焦散开，同时保证移动端顶栏留白
 */
function PageTransition({ children }) {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!mainRef.current) return;

    if (reducedMotion) {
      utils.set(mainRef.current, { opacity: 1, y: 0 });
      return;
    }

    // will-change 只在动画期间存在，结束后立刻移除，避免长期占用合成层
    mainRef.current.style.willChange = 'opacity, transform, filter';

    const anim = animate(mainRef.current, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.992, 1],
      duration: 520,
      ease: 'outExpo',
      onComplete: () => {
        if (!mainRef.current) return;
        mainRef.current.style.transform = '';
        mainRef.current.style.opacity = '';
        mainRef.current.style.willChange = '';
      }
    });

    return () => anim.revert();
  }, [pathname, reducedMotion]);

  return (
    <main
      id="main"
      tabIndex={-1}
      ref={mainRef}
      className="mx-auto w-full max-w-[1440px] px-5 pb-24 pt-24 sm:px-8 lg:px-12 lg:pt-[108px]"
    >
      <Suspense fallback={<RouteSkeleton />}>{children}</Suspense>
    </main>
  );
}

function App() {
  // 首屏渲染完成、浏览器空闲时预取最常用页面，让后续导航接近瞬时
  useEffect(() => {
    prefetchRoutesIdle(['/quiz', '/upload']);
  }, []);

  // 全站指针环境：鼠标聚光 + 卡片/头图聚光 + 拖尾星芒 + 点击涟漪
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduced) return undefined;

    let raf = 0;
    let nx = window.innerWidth * 0.5;
    let ny = window.innerHeight * 0.35;
    let sx = nx;
    let sy = ny;
    let card = null;

    const apply = () => {
      raf = 0;
      const root = document.documentElement;
      root.style.setProperty('--pointer-x', `${nx}px`);
      root.style.setProperty('--pointer-y', `${ny}px`);
      if (card && card.isConnected) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${nx - rect.left}px`);
        card.style.setProperty('--my', `${ny - rect.top}px`);
      }
      if (finePointer) {
        // 拖尾星芒用弹性趋近，不直接跟随指针，留一点“星辰会追过来”的延迟
        sx += (nx - sx) * 0.2;
        sy += (ny - sy) * 0.2;
        root.style.setProperty('--cursor-x', `${sx.toFixed(1)}px`);
        root.style.setProperty('--cursor-y', `${sy.toFixed(1)}px`);
        if (Math.abs(nx - sx) + Math.abs(ny - sy) > 0.4) {
          raf = requestAnimationFrame(apply);
        }
      }
    };

    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      nx = e.clientX;
      ny = e.clientY;
      card = e.target instanceof Element ? e.target.closest('.paper-card, .hero-nocturne, .page-hero') : null;
      if (!raf) raf = requestAnimationFrame(apply);
    };

    // 点击可交互元素时：一圈扩散涟漪 + 六粒四散的金色星屑
    const onDown = (e) => {
      if (!(e.target instanceof Element)) return;
      const target = e.target.closest('button, a, [role="button"], .paper-card, .option-in, summary');
      if (!target || target.disabled) return;

      const ripple = document.createElement('span');
      ripple.className = 'click-ripple';
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      document.body.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 700);

      if (e.pointerType === 'touch') return;
      const burst = document.createElement('span');
      burst.className = 'click-burst';
      burst.style.left = `${e.clientX}px`;
      burst.style.top = `${e.clientY}px`;
      for (let i = 0; i < 6; i += 1) {
        const spark = document.createElement('i');
        spark.className = 'click-spark';
        spark.style.setProperty('--a', `${i * 60 + (Math.random() * 24 - 12)}deg`);
        spark.style.setProperty('--r', `${16 + Math.random() * 16}px`);
        spark.style.animationDelay = `${i * 14}ms`;
        burst.appendChild(spark);
      }
      document.body.appendChild(burst);
      window.setTimeout(() => burst.remove(), 900);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <Router>
      <ScrollToTop />
      <div className="min-h-screen bg-transparent">
        <StarSky />
        <div className="cursor-glow" aria-hidden="true" />
        <div className="cursor-star" aria-hidden="true" />
        <a href="#main" className="skip-link">跳到主要内容</a>
        <RouteProgress />
        <RouteSweep />
        <Navbar />
        <div className="relative z-10">
          <ErrorBoundary>
            <PageTransition>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/upload" element={<Upload />} />
                <Route path="/quiz" element={<Quiz />} />
                <Route path="/question-bank" element={<QuestionBank />} />
                <Route path="/wrong-book" element={<WrongBook />} />
                <Route path="/supervise" element={<Supervise />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/manual" element={<Manual />} />
                <Route path="/providers" element={<Providers />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </PageTransition>
          </ErrorBoundary>
        </div>
      </div>
    </Router>
  );
}

export default App;

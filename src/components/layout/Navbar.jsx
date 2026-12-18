import { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Upload,
  BookOpen,
  BookMarked,
  BookX,
  Clock,
  Settings,
  Menu,
  X,
  ArrowUpRight,
  Bot
} from 'lucide-react';
import BrandMark from '../ui/BrandMark';
import { prefetchRoute } from '../../router/pages';

/* 一级导航聚焦学习闭环：今日 → 上传 → 题库 → 刷题 → 错题 → 督学 → 服务商
   设置留在右侧圆章里，移动端抽屉保留完整目录 */
const NAV_ITEMS = [
  { path: '/', label: '首页', en: 'Today', icon: LayoutDashboard },
  { path: '/upload', label: '上传', en: 'Archive', icon: Upload },
  { path: '/question-bank', label: '题库', en: 'Library', icon: BookMarked },
  { path: '/quiz', label: '刷题', en: 'Practice', icon: BookOpen },
  { path: '/wrong-book', label: '错题本', en: 'Mistakes', icon: BookX },
  { path: '/supervise', label: '督学', en: 'Focus', icon: Clock },
  { path: '/providers', label: '服务商', en: 'Providers', icon: Bot }
];

/* 移动端抽屉保留完整目录（含上传、服务商与设置） */
const DRAWER_ITEMS = [
  { path: '/', label: '首页', en: 'Today', icon: LayoutDashboard },
  { path: '/upload', label: '上传资料', en: 'Archive', icon: Upload },
  { path: '/question-bank', label: '题库', en: 'Library', icon: BookMarked },
  { path: '/quiz', label: '刷题', en: 'Practice', icon: BookOpen },
  { path: '/wrong-book', label: '错题本', en: 'Mistakes', icon: BookX },
  { path: '/supervise', label: '督学', en: 'Focus', icon: Clock },
  { path: '/providers', label: 'AI 服务商', en: 'Providers', icon: Bot },
  { path: '/settings', label: '设置', en: 'Settings', icon: Settings }
];

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const headerRef = useRef(null);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;

    let lastY = window.scrollY;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      el.classList.toggle('is-scrolled', y > 10);
      el.style.setProperty('--scroll-progress', progress.toFixed(4));

      // 向下阅读时收起头栏，向上回望或接近页首时重新浮现
      if (isMenuOpen || y < 90) {
        el.classList.remove('is-hidden');
      } else if (y > lastY + 6 && y > 140) {
        el.classList.add('is-hidden');
      } else if (y < lastY - 5) {
        el.classList.remove('is-hidden');
      }
      lastY = y;
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isMenuOpen, location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [isMenuOpen]);

  return (
    <>
      {/* 顶部站点头：品牌 · 衬线中文 + 拉丁小标导航 · 圆章图标 */}
      <header ref={headerRef} className="site-header fixed inset-x-0 top-0 z-[100]">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:h-[76px] lg:gap-6 lg:px-12">
          {/* 品牌 */}
          <NavLink
            to="/"
            className="brand-enter group flex shrink-0 items-center gap-3"
            aria-label="折角 · 回到首页"
          >
            <BrandMark className="h-9 w-9 shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 lg:h-10 lg:w-10" />
            <span className="min-w-0">
              <span className="brand-word block text-[21px] leading-none lg:text-[23px]">折角</span>
              <span className="mt-1.5 hidden font-display text-[9px] font-semibold uppercase leading-none tracking-[0.3em] text-[#e3cd9c]/60 transition-colors group-hover:text-[#e3cd9c]/85 sm:block">
                Dog-ear · Nocturne
              </span>
            </span>
          </NavLink>

          {/* 桌面横向导航：中文衬线 + 拉丁小标 */}
          <nav className="hidden items-center lg:flex" aria-label="主导航">
            {NAV_ITEMS.map((item, idx) => {
              const active = isActive(item.path);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onMouseEnter={() => prefetchRoute(item.path)}
                  onFocus={() => prefetchRoute(item.path)}
                  style={{ '--i': idx }}
                  className={`site-nav-link nav-enter ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="zh">{item.label}</span>
                  <span className="en">{item.en}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* 右侧圆章图标 */}
          <div className="flex shrink-0 items-center gap-2">
            <NavLink
              to="/manual"
              onMouseEnter={() => prefetchRoute('/manual')}
              className="site-ico"
              title="使用手册"
              aria-label="使用手册"
            >
              <BookOpen className="h-[15px] w-[15px]" strokeWidth={1.7} />
            </NavLink>
            <NavLink
              to="/settings"
              className="site-ico hidden sm:inline-flex"
              title="设置"
              aria-label="设置"
            >
              <Settings className="h-[15px] w-[15px]" strokeWidth={1.7} />
            </NavLink>
            <NavLink to="/quiz" className="site-cta hidden sm:inline-flex">
              开始刷题
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </NavLink>
            <button
              type="button"
              className="site-ico tap-44 lg:hidden"
              onClick={() => setIsMenuOpen(true)}
              aria-label="打开导航菜单"
              aria-expanded={isMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              <Menu className="h-[17px] w-[17px]" strokeWidth={1.7} />
            </button>
          </div>
        </div>
        <span className="header-progress" aria-hidden="true" />
      </header>

      {/* 移动端抽屉导航 */}
      {isMenuOpen && (
        <div id="mobile-nav-drawer" className="fixed inset-0 z-[110] lg:hidden">
          <button
            type="button"
            className="drawer-overlay absolute inset-0 h-full w-full cursor-default bg-[#050814]/75 backdrop-blur-[2px]"
            onClick={() => setIsMenuOpen(false)}
            aria-label="关闭导航菜单"
            tabIndex={-1}
          />
          <div className="drawer-panel drawer-skin absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col overflow-hidden">
            {/* 抽屉头部 */}
            <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5">
              <NavLink
                to="/"
                onClick={() => setIsMenuOpen(false)}
                className="group flex min-w-0 items-center gap-3"
              >
                <BrandMark className="h-10 w-10 shrink-0" />
                <span className="min-w-0">
                  <span className="brand-word block text-[22px] leading-none">折角</span>
                  <span className="mt-1.5 block font-display text-[9px] font-semibold uppercase leading-none tracking-[0.28em] text-[#e3cd9c]/60">
                    Dog-ear · Nocturne
                  </span>
                </span>
              </NavLink>
              <button
                type="button"
                className="site-ico tap-44"
                onClick={() => setIsMenuOpen(false)}
                aria-label="关闭导航菜单"
              >
                <X className="h-[17px] w-[17px]" strokeWidth={1.7} />
              </button>
            </div>

            <div className="sidebar-rule mx-5" />

            <nav className="scrollbar-dark flex-1 overflow-y-auto px-3 pb-4 pt-3" aria-label="移动端主导航">
              <p className="px-4 pb-2 pt-1 font-mono text-[9px] uppercase tracking-[0.3em] text-[#e3cd9c]/40">
                目录 · Contents
              </p>
              {DRAWER_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    onClick={() => setIsMenuOpen(false)}
                    style={{ '--i': idx }}
                    className={`drawer-link nav-enter ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="ico">
                      <Icon className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <span className="zh">{item.label}</span>
                    <span className="en">{item.en}</span>
                  </NavLink>
                );
              })}
            </nav>

            {/* 底部：手册入口 + 书签句 */}
            <div className="space-y-3 px-5 pb-6 pt-3">
              <div className="sidebar-rule mx-1" />
              <NavLink
                to="/manual"
                onClick={() => setIsMenuOpen(false)}
                className="group relative block rounded-xl border border-[#c9a96a]/35 bg-[#c9a96a]/[0.06] px-3.5 py-3 transition-colors hover:border-[#d6b475]/70 hover:bg-[#c9a96a]/[0.12]"
              >
                <span className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-serif text-[12px] font-semibold tracking-[0.18em] text-[#ecd9ad]">
                    <BookOpen className="h-3.5 w-3.5" />
                    使用手册
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#e3cd9c]/60 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
                <span className="mt-1.5 block font-mono text-[9px] uppercase tracking-[0.2em] text-[#e3cd9c]/45">
                  Guide &amp; Demo
                </span>
              </NavLink>
              <p className="border-l border-[#c9a96a]/50 pl-3 font-serif text-[13px] leading-snug tracking-[0.1em] text-[#f0e4c8]/85">
                从折角处，
                <br />
                继续读下去。
              </p>
              <p className="px-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#e3cd9c]/35">
                Local-first · No cloud sync
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;

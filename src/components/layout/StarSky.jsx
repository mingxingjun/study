import { useEffect, useMemo, useRef } from 'react';

/**
 * 星夜天幕 v3 — 夜航星图
 * - 极光雾团缓慢漂移
 * - 繁星分远近两层，随指针轻微视差
 * - 星轨与星座连线；偶发流星划过
 * 只使用 transform / opacity，减少动画时由 CSS 关闭。
 */
const STAR_COUNT = 72;
const NEAR_COUNT = 14;

/** 确定性伪随机，避免每次渲染星点乱跳 */
const seeded = (index, salt) => {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const CONST_POINTS = [
  [545, 118], [628, 86], [712, 126], [764, 96], [650, 172],
  [724, 208], [790, 188], [742, 264], [668, 286], [690, 356],
  [598, 224], [812, 264], [606, 330], [700, 392], [782, 352],
  [120, 430], [190, 388], [268, 430], [332, 396], [216, 470],
  [296, 498], [388, 472]
];

const StarSky = () => {
  const rootRef = useRef(null);

  const stars = useMemo(
    () =>
      Array.from({ length: STAR_COUNT }, (_, i) => {
        const size = 1 + seeded(i, 1) * 1.9;
        return {
          id: i,
          left: `${(seeded(i, 2) * 100).toFixed(2)}%`,
          top: `${(seeded(i, 3) * 100).toFixed(2)}%`,
          size: `${size.toFixed(2)}px`,
          opacity: (0.3 + seeded(i, 4) * 0.55).toFixed(2),
          duration: `${(4 + seeded(i, 5) * 6).toFixed(2)}s`,
          delay: `${(-seeded(i, 6) * 8).toFixed(2)}s`,
          bright: size > 2.2
        };
      }),
    []
  );

  const nearStars = useMemo(
    () =>
      Array.from({ length: NEAR_COUNT }, (_, i) => ({
        id: i,
        left: `${(seeded(i + 40, 12) * 100).toFixed(2)}%`,
        top: `${(seeded(i + 40, 13) * 100).toFixed(2)}%`,
        size: `${(2.3 + seeded(i + 40, 14) * 1.6).toFixed(2)}px`,
        opacity: (0.55 + seeded(i + 40, 15) * 0.35).toFixed(2),
        duration: `${(3.2 + seeded(i + 40, 16) * 4.2).toFixed(2)}s`,
        delay: `${(-seeded(i + 40, 17) * 6).toFixed(2)}s`
      })),
    []
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let raf = 0;
    let scrollRaf = 0;
    let px = 0;
    let py = 0;

    const apply = () => {
      raf = 0;
      el.style.setProperty('--par-x', `${(px * 18).toFixed(1)}px`);
      el.style.setProperty('--par-y', `${(py * 12).toFixed(1)}px`);
    };

    const onMove = (e) => {
      px = e.clientX / window.innerWidth - 0.5;
      py = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(apply);
    };

    // 滚动时星座与远星缓缓下坠，产生纵向的景深
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        const shift = Math.min(window.scrollY * 0.045, 68);
        el.style.setProperty('--sky-scroll', `${(-shift).toFixed(1)}px`);
      });
    };

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (finePointer) window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      if (finePointer) window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    };
  }, []);

  return (
    <div className="star-sky" ref={rootRef} aria-hidden="true">
      <div className="sky-wheel">
        <span />
        <span />
        <span />
      </div>

      <div className="ambient-aura">
        <span className="aura aura-a" />
        <span className="aura aura-b" />
        <span className="aura aura-c" />
      </div>

      <svg className="sky-constellation" viewBox="0 0 900 620" fill="none">
        <circle cx="660" cy="190" r="150" className="const-arc" />
        <circle cx="660" cy="190" r="236" className="const-arc" strokeDasharray="2 11" />
        <path
          className="const-line"
          d="M545 118L628 86L712 126L764 96M628 86L650 172L724 208L790 188L742 264L668 286L690 356M650 172L598 224L545 118M724 208L812 264M668 286L606 330L700 392L782 352"
        />
        <path
          className="const-line"
          d="M120 430L190 388L268 430L332 396M190 388L216 470L296 498L268 430M296 498L388 472"
          opacity="0.65"
        />
        {CONST_POINTS.map(([cx, cy], i) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r={i % 4 === 0 ? 2.4 : 1.5}
            className="const-dot"
            style={{ '--d': `${(i * 0.37).toFixed(2)}s` }}
          />
        ))}
      </svg>

      <div className="sky-trails">
        <span className="sky-ring" />
        <span className="sky-ring" />
        <span className="sky-ring" />
      </div>

      <div className="sky-stars">
        {stars.map((s) => (
          <span
            key={s.id}
            className={`sky-star${s.bright ? ' is-bright' : ''}`}
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              '--star-o': s.opacity,
              '--star-dur': s.duration,
              '--star-delay': s.delay
            }}
          />
        ))}
      </div>

      <div className="sky-stars sky-stars-near">
        {nearStars.map((s) => (
          <span
            key={s.id}
            className="sky-star is-near"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              '--star-o': s.opacity,
              '--star-dur': s.duration,
              '--star-delay': s.delay
            }}
          />
        ))}
      </div>

      <span className="sky-shoot" />
      <span className="sky-shoot" />
      <span className="sky-shoot is-third" />
      <span className="sky-shoot is-fourth" />
      <div className="sky-grain" />
    </div>
  );
};

export default StarSky;

import { useMemo } from 'react';

/**
 * 星夜背景动效层
 * - 长曝光星轨：以右上角为圆心的三段同心弧，缓慢旋转
 * - 繁星：确定性的随机分布，各自明灭
 * - 流星：每隔十几秒划过一颗
 * 全部只做透明度 / transform 动画，不触发重排；减少动画时由 CSS 关闭。
 */
const STAR_COUNT = 68;

/** 确定性伪随机，避免每次渲染星点乱跳 */
const seeded = (index, salt) => {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const StarSky = () => {
  const stars = useMemo(
    () =>
      Array.from({ length: STAR_COUNT }, (_, i) => {
        const size = 1 + seeded(i, 1) * 1.8;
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

  return (
    <div className="star-sky" aria-hidden="true">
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
      <span className="sky-shoot" />
      <span className="sky-shoot" />
    </div>
  );
};

export default StarSky;

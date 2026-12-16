import { forwardRef, useImperativeHandle, useRef } from 'react';

/**
 * 卡片组件 — "夜航星图 / Nocturne Observatory"
 * 玻璃夜面 + 光标聚光；可开启 3D 倾斜
 * @param {Object} props
 * @param {React.ReactNode} props.children - 卡片内容
 * @param {string} [props.className] - 额外的 CSS 类名
 * @param {boolean} [props.hover=false] - 是否有悬停效果（轻抬 + 金边微光）
 * @param {boolean} [props.elevated=false] - 是否加强投影层次
 * @param {boolean} [props.tilt=false] - 是否启用指针 3D 倾斜
 * @param {React.HTMLAttributes<HTMLDivElement>} props - 其他 div 属性
 */
const Card = forwardRef(({
  children,
  className = '',
  hover = false,
  elevated = false,
  tilt = false,
  onPointerMove,
  onPointerLeave,
  ...props
}, ref) => {
  const innerRef = useRef(null);
  useImperativeHandle(ref, () => innerRef.current);

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'touch' && window.matchMedia('(prefers-reduced-motion: reduce)').matches === false) {
      const el = innerRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        el.style.setProperty('--my', `${e.clientY - rect.top}px`);

        if (tilt) {
          const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -6;
          const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
          el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
        }
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e) => {
    const el = innerRef.current;
    if (el) el.style.transform = '';
    onPointerLeave?.(e);
  };

  return (
    <div
      ref={innerRef}
      className={`
        paper-card
        ${elevated ? 'is-elevated' : ''}
        ${hover ? 'card-hover cursor-pointer' : ''}
        ${tilt ? 'card-tilt' : ''}
        ${className}
      `}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...props}
    >
      {children}
    </div>
  );
});

Card.displayName = 'Card';

export default Card;

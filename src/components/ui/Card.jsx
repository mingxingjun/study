import { forwardRef } from 'react';

/**
 * 卡片组件 — "银夜书页" 设计系统
 * 象牙纸面 + 细金内框 + 轻浮投影；悬停轻抬
 * @param {Object} props
 * @param {React.ReactNode} props.children - 卡片内容
 * @param {string} [props.className] - 额外的 CSS 类名
 * @param {boolean} [props.hover=false] - 是否有悬停效果（轻抬 + 金边微光）
 * @param {boolean} [props.elevated=false] - 是否加强投影层次
 * @param {React.HTMLAttributes<HTMLDivElement>} props - 其他 div 属性
 */
const Card = forwardRef(({
  children,
  className = '',
  hover = false,
  elevated = false,
  ...props
}, ref) => {
  return (
    <div
      ref={ref}
      className={`
        paper-card
        ${elevated ? 'is-elevated' : ''}
        ${hover ? 'card-hover cursor-pointer' : ''}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
});

Card.displayName = 'Card';

export default Card;

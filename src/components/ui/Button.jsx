/**
 * 按钮组件 — "银夜书页" 设计系统
 * 午夜蓝金线主钮 / 象牙底墨线次钮 / 古金实底强调钮 / 透明幽灵钮
 * @param {Object} props
 * @param {React.ReactNode} props.children - 按钮内容
 * @param {string} [props.variant='primary'] - 按钮变体：primary / secondary / accent / ghost
 * @param {string} [props.size='md'] - 按钮尺寸
 * @param {string} [props.className] - 额外的 CSS 类名
 * @param {boolean} [props.disabled=false] - 是否禁用
 * @param {React.ButtonHTMLAttributes<HTMLButtonElement>} props - 其他 button 属性
 */
const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  ...props
}) => {
  const variants = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    accent: 'btn-accent',
    ghost: 'btn-ghost',
    outline: 'btn-outline'
  };

  const sizes = {
    sm: 'px-3.5 py-2 text-[12px]',
    md: 'px-5 py-2.5 text-[13px]',
    lg: 'px-7 py-3.5 text-sm'
  };

  return (
    <button
      className={`
        btn-frame
        ${variants[variant] || variants.primary}
        ${sizes[size] || sizes.md}
        ${className}
      `}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;

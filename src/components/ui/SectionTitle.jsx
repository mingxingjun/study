/**
 * 区块标题 — "银夜书页" 设计系统统一版式
 * 古金菱形定位 + 宋体标题 + Cormorant 拉丁副标 + 金色渐隐细线
 * @param {Object} props
 * @param {string} props.title - 中文标题
 * @param {string} [props.subtitle] - 英文副标
 * @param {React.ReactNode} [props.action] - 右侧操作区
 * @param {React.ReactNode} [props.count] - 可选计数（如资料数量）
 * @param {string} [props.className] - 额外类名
 */
const SectionTitle = ({ title, subtitle, action, count, className = '' }) => (
  <div className={`section-title mb-5 flex flex-wrap items-center gap-3 ${className}`}>
    <span className="section-square h-2 w-2 shrink-0 rotate-45 border border-accent bg-accent/25" />
    <h2 className="font-serif text-[22px] font-bold leading-none tracking-[0.08em] text-primary">
      {title}
    </h2>
    {subtitle && (
      <span className="font-display text-[12px] font-semibold uppercase tracking-[0.26em] text-accent-dark/85">
        {subtitle}
      </span>
    )}
    {count !== undefined && (
      <span className="font-mono text-[11px] tabular-nums text-accent-dark">{count}</span>
    )}
    <span className="section-rule ml-1 h-px flex-1 bg-gradient-to-r from-accent/50 via-primary/20 to-transparent" />
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export default SectionTitle;

/**
 * 折角 / Dog-ear 品牌标记
 * 午夜蓝圆章 + 古金双环 + 折角书页
 * 灵感：读到一半的书页，把右上角折下来；下一页从折角处继续。
 */
const BrandMark = ({ className = '' }) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center ${className}`}
    aria-hidden="true"
  >
    <svg viewBox="0 0 44 44" className="h-full w-full" fill="none">
      {/* 章底与双环 */}
      <circle className="brand-ring" cx="22" cy="22" r="20.6" fill="#0f142b" stroke="#c9a96a" strokeWidth="1" />
      <circle className="brand-ring-inner" cx="22" cy="22" r="17.6" stroke="#c9a96a" strokeOpacity="0.5" strokeWidth="0.6" />
      {/* 书页 */}
      <path className="brand-page" d="M14.5 10.5h10.2l4.8 4.8v18.2h-15z" fill="#f4ead2" />
      {/* 折下来的右上角 */}
      <path className="brand-fold" d="M24.7 10.5l4.8 4.8h-4.8z" fill="#c9a96a" />
      {/* 页面上未读完的三行 */}
      <path
        d="M17.8 22.5h8.4M17.8 26.2h9.4M17.8 29.9h6.2"
        stroke="#161b3a"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.72"
      />
      {/* 环上金菱 */}
      <path d="M22 1.2l1.6 1.9-1.6 1.9-1.6-1.9z" fill="#e6cf9c" />
      <path d="M22 42.8l1.6-1.9-1.6-1.9-1.6 1.9z" fill="#e6cf9c" />
    </svg>
  </span>
);

export default BrandMark;

/**
 * 星盘轨道装饰 — 纯 SVG，慢速旋转由外层 CSS 驱动
 */
const OrbitArt = ({ className = '' }) => (
  <svg className={className} viewBox="0 0 640 640" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="orbitGold" x1="0" y1="0" x2="640" y2="640" gradientUnits="userSpaceOnUse">
        <stop stopColor="#f7e6c0" stopOpacity="0.9" />
        <stop offset="0.5" stopColor="#d6b475" stopOpacity="0.42" />
        <stop offset="1" stopColor="#8f7444" stopOpacity="0.12" />
      </linearGradient>
      <radialGradient id="orbitHalo" cx="0.5" cy="0.5" r="0.5">
        <stop stopColor="#f0d9a8" stopOpacity="0.18" />
        <stop offset="0.55" stopColor="#6f86e8" stopOpacity="0.1" />
        <stop offset="1" stopColor="#050814" stopOpacity="0" />
      </radialGradient>
    </defs>

    <circle cx="320" cy="320" r="290" fill="url(#orbitHalo)" />
    <circle cx="320" cy="320" r="306" stroke="url(#orbitGold)" strokeWidth="1" />
    <circle cx="320" cy="320" r="268" stroke="url(#orbitGold)" strokeWidth="0.8" strokeDasharray="2 10" />

    <g className="orbit-spin-slow">
      <circle cx="320" cy="320" r="228" stroke="url(#orbitGold)" strokeWidth="1.1" strokeDasharray="46 14 4 14" />
      <path d="M320 18v46M320 576v46M18 320h46M576 320h46" stroke="url(#orbitGold)" strokeWidth="1.2" />
      <path d="M320 88v16M320 536v16M88 320h16M536 320h16" stroke="url(#orbitGold)" strokeWidth="1" />
      <circle cx="320" cy="92" r="3.2" fill="#f4dfb6" fillOpacity="0.85" />
      <circle cx="548" cy="320" r="2.4" fill="#d6b475" fillOpacity="0.8" />
    </g>

    <g className="orbit-spin-rev">
      <circle cx="320" cy="320" r="172" stroke="url(#orbitGold)" strokeWidth="0.9" />
      <path d="M320 148l9 38 38 9-38 9-9 38-9-38-38-9 38-9z" stroke="url(#orbitGold)" strokeWidth="1" />
      <circle cx="320" cy="148" r="4" fill="#f2dcb0" className="orbit-pulse" />
      <circle cx="492" cy="320" r="2.8" fill="#d6b475" fillOpacity="0.8" />
    </g>

    <g className="orbit-spin-mid">
      <ellipse cx="320" cy="320" rx="204" ry="80" stroke="url(#orbitGold)" strokeWidth="0.8" transform="rotate(-28 320 320)" />
      <circle cx="115" cy="366" r="3.4" fill="#f4e2ba" className="orbit-pulse" />
      <circle cx="512" cy="244" r="2.4" fill="#c9a96a" fillOpacity="0.9" />
      <path d="M98 368l14 12M512 232l18 8" stroke="url(#orbitGold)" strokeWidth="0.8" />
    </g>

    <circle cx="320" cy="320" r="6" stroke="#f2dcb0" strokeOpacity="0.85" />
    <circle cx="320" cy="320" r="1.8" fill="#f6e3b8" className="orbit-pulse" />
  </svg>
);

export default OrbitArt;

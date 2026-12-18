import { Children, cloneElement, isValidElement } from 'react';

/**
 * 逐字浮现的标题文字
 * 把字符串拆成一个个被遮罩包住的字符，让标题像从星轨里逐字升起；
 * 保留原有的嵌套元素与样式（比如金色句点），并给读屏器留一份完整文本。
 */
const plainText = (node) => {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(plainText).join('');
  if (isValidElement(node)) return plainText(node.props.children);
  return '';
};

const SplitText = ({
  children,
  className = '',
  baseDelay = 0.08,
  step = 0.035,
  charDuration = 0.9,
  as: Tag = 'span'
}) => {
  let charIndex = 0;

  const split = (node, key) => {
    if (node === null || node === undefined || typeof node === 'boolean') return null;

    if (typeof node === 'string' || typeof node === 'number') {
      return Array.from(String(node)).map((ch, i) => {
        if (/\s/.test(ch)) {
          return (
            <span key={`${key}-sp-${i}`} className="split-space" aria-hidden="true">
              &nbsp;
            </span>
          );
        }
        const idx = charIndex;
        charIndex += 1;
        return (
          <span key={`${key}-c-${i}`} className="split-mask" aria-hidden="true">
            <span
              className="split-char"
              style={{
                '--char-delay': `${(baseDelay + idx * step).toFixed(3)}s`,
                '--char-dur': `${charDuration}s`
              }}
            >
              {ch}
            </span>
          </span>
        );
      });
    }

    if (Array.isArray(node)) {
      return Children.map(node, (child, i) => split(child, `${key}-${i}`));
    }

    if (isValidElement(node)) {
      return cloneElement(node, { key: `${key}-el`, 'aria-hidden': true }, split(node.props.children, `${key}-in`));
    }

    return node;
  };

  return (
    <Tag className={`split-text ${className}`}>
      <span className="sr-only">{plainText(children)}</span>
      {split(children, 's')}
    </Tag>
  );
};

export default SplitText;

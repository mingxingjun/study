/**
 * @file 页面版面分析（纯函数）
 * @description 处理页眉页脚、分栏与阅读顺序。
 *              输入是 textLayer.buildPageLines() 的页面模型，输出是按阅读顺序排列的行。
 *              算法不依赖模型：跨页重复文本检测 + 垂直投影找 gutter + 分带 XY-cut。
 */

/** 页眉/页脚极值区（相对页高）；只在这里按位置丢弃短行，正文区靠「跨页重复」判定 */
const MARGIN_BOTTOM = 0.035;
const MARGIN_TOP = 0.965;

/**
 * 归一化用于跨页重复比较的文本：去掉数字、空白与常见页码格式
 * @param {string} text
 * @returns {string}
 */
const normalizeForRepeat = (text) => String(text || '')
    .replace(/第\s*\d+\s*页.*$/,'')
    .replace(/[-—–]?\s*\d+\s*[-—–]?$/,'')
    .replace(/[\d\s]/g, '')
    .slice(0, 40);

/**
 * 统计跨页重复文本（页眉/页脚/水印）
 * @param {Array} pages - [{pageNumber, lines}]
 * @param {number} minRepeatRatio - 至少出现在多少比例的页面上
 * @returns {Set<string>} 需要丢弃的归一化文本
 */
export const detectRepeatedText = (pages, minRepeatRatio = 0.6) => {
    const counts = new Map();
    for (const page of pages) {
        const seen = new Set();
        for (const line of page.lines) {
            const key = normalizeForRepeat(line.text);
            if (!key || key.length < 2) continue;
            if (seen.has(key)) continue;
            seen.add(key);
            counts.set(key, (counts.get(key) || 0) + 1);
        }
    }
    const threshold = Math.max(2, Math.ceil(pages.length * minRepeatRatio));
    const repeated = new Set();
    for (const [key, count] of counts) {
        if (count >= threshold) repeated.add(key);
    }
    return repeated;
};

/**
 * 判断行是否位于页眉/页脚区
 * @param {Object} line
 * @param {number} pageHeight
 * @returns {boolean}
 */
export const isInMargin = (line, pageHeight) => {
    if (!pageHeight) return false;
    return line.y > pageHeight * MARGIN_TOP || line.y < pageHeight * MARGIN_BOTTOM;
};

/**
 * 清理页眉页脚与重复文本
 * @param {Array} pages
 * @returns {{pages: Array, dropped: number}}
 */
export const stripMargins = (pages) => {
    const repeated = detectRepeatedText(pages);
    let dropped = 0;
    const next = pages.map((page) => {
        const lines = page.lines.filter((line) => {
            const margin = isInMargin(line, page.height);
            const repeatedText = repeated.has(normalizeForRepeat(line.text));
            // 正文区只按「跨页重复」删除（页眉/水印）；极值区再叠加位置规则，
            // 但题号行即使落在页脚区也要保留（跨页题的题干可能就在页底）
            const looksLikeQuestion = /^\s*\d{1,3}\s*[.．、)）]/.test(line.text) || /^\s*[A-DＡ-Ｄ]\s*[.．、)）]/.test(line.text);
            const shortInMargin = margin && line.text.trim().length <= 30 && !looksLikeQuestion;
            if (repeatedText || shortInMargin) {
                dropped += 1;
                return false;
            }
            return true;
        });
        return { ...page, lines, droppedHeaderFooter: page.lines.length - lines.length };
    });
    return { pages: next, dropped, repeated };
};

/**
 * 检测分栏位置
 * @param {Array} lines - 正文行
 * @param {number} pageWidth
 * @returns {number|null} 分栏线 x 坐标；单栏返回 null
 */
export const detectColumnSplit = (lines, pageWidth) => {
    if (!lines.length || !pageWidth) return null;
    const step = 4;
    let best = null;
    for (let split = pageWidth * 0.34; split <= pageWidth * 0.66; split += step) {
        let left = 0;
        let right = 0;
        let span = 0;
        for (const line of lines) {
            if (line.x1 <= split + 2) left += 1;
            else if (line.x0 >= split - 2) right += 1;
            else span += 1;
        }
        if (left < 3 || right < 3) continue;
        const score = Math.min(left, right) - span * 2;
        if (!best || score > best.score) {
            best = { split, score, left, right, span };
        }
    }
    if (!best || best.score <= 0) return null;
    // 两栏行数应当大致均衡，避免把「左边正文 + 右边少量注释」误判为两栏
    const balance = Math.min(best.left, best.right) / Math.max(best.left, best.right);
    if (balance < 0.35) return null;
    return best.split;
};

/**
 * 按阅读顺序排列一页的行
 * @param {Array} lines
 * @param {number} pageWidth
 * @returns {Array} 排序后的行
 */
export const orderLines = (lines, pageWidth) => {
    const sorted = [...lines].sort((a, b) => b.y - a.y || a.x0 - b.x0);
    const split = detectColumnSplit(sorted, pageWidth);
    if (split === null) {
        return sorted.map((line) => ({ ...line, column: 0 }));
    }

    // 跨栏行作为分带边界
    const spanning = sorted.filter((line) => line.x0 < split - 5 && line.x1 > split + 5);
    const spanningYs = spanning.map((line) => line.y).sort((a, b) => b - a);
    const bandOf = (line) => {
        let band = 0;
        for (const y of spanningYs) {
            if (line.y < y - 1) band += 1;
        }
        return band;
    };

    const annotated = sorted.map((line) => {
        const isSpan = line.x0 < split - 5 && line.x1 > split + 5;
        const column = isSpan ? 0 : line.x0 < split ? 1 : 2;
        return { ...line, column, band: bandOf(line), isSpan };
    });

    annotated.sort((a, b) => {
        if (a.band !== b.band) return a.band - b.band;
        if (a.isSpan !== b.isSpan) return a.isSpan ? -1 : 1;
        if (a.column !== b.column) return a.column - b.column;
        return b.y - a.y || a.x0 - b.x0;
    });
    return annotated;
};

/**
 * 文档级版面预处理：去页眉页脚 + 按阅读顺序排列
 * @param {Array} pages - [{pageNumber,width,height,bodyFontSize,lines}]
 * @returns {{pages: Array, dropped: number}}
 */
export const preparePages = (pages) => {
    const { pages: cleaned, dropped } = stripMargins(pages);
    const ordered = cleaned.map((page) => ({
        ...page,
        lines: orderLines(page.lines, page.width)
    }));
    return { pages: ordered, dropped };
};

export default preparePages;

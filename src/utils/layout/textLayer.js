/**
 * @file 文本层几何重建（纯函数，浏览器 / Node 通用）
 * @description 把 pdf.js getTextContent() 的 item 列表还原成「行」模型：
 *              - run：一段连续文本，带坐标、字号、字体名
 *              - line：同一基线上的 run 集合，带 bbox
 *              不依赖 DOM，不依赖 pdf.js，便于在 Node 里做回归测试。
 */

import { normalizeCJKIdeographs } from './radicalMap.js';

/** 行聚类容差比例：基线与行内主字号的比例 */
const BASELINE_TOL_RATIO = 0.32;
/** 最小/最大行聚类容差（pt） */
const MIN_BASELINE_TOL = 2.2;
const MAX_BASELINE_TOL = 5.5;

/** 数学字母数字符号（𝐀𝐁𝐂 / 𝟏𝟐𝟑）→ ASCII；部分 PDF 的字体会把选项标签映射到这一段 */
const normalizeMathAlphanumeric = (text) => {
    if (!text) return text;
    return text.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => {
        const cp = ch.codePointAt(0);
        const boldUpper = 0x1d400;
        const boldLower = 0x1d41a;
        const boldDigit = 0x1d7ce;
        if (cp >= boldUpper && cp < boldUpper + 26) return String.fromCharCode(65 + cp - boldUpper);
        if (cp >= boldLower && cp < boldLower + 26) return String.fromCharCode(97 + cp - boldLower);
        if (cp >= boldDigit && cp < boldDigit + 10) return String.fromCharCode(48 + cp - boldDigit);
        return ch;
    });
};

/**
 * 把 pdf.js 文本项转成 run
 * @param {Array} items - pdf.js textContent.items
 * @returns {Array<{text:string,x:number,y:number,width:number,height:number,fontSize:number,fontName:string}>}
 */
export const buildRuns = (items) => {
    const runs = [];
    for (const item of items || []) {
        if (!item || typeof item.str !== 'string' || !item.str.trim()) continue;
        const tr = item.transform;
        if (!Array.isArray(tr) || tr.length < 6) continue;
        const fontSize = Math.abs(tr[3]) || Math.abs(item.height) || 10;
        runs.push({
            text: normalizeMathAlphanumeric(normalizeCJKIdeographs(item.str)),
            x: tr[4],
            y: tr[5],
            width: Math.abs(item.width) || 0,
            height: Math.abs(item.height) || fontSize,
            fontSize,
            fontName: item.fontName || ''
        });
    }
    return runs;
};

/**
 * 估算页面主字号（按字符数加权的中位数）
 * @param {Array} runs
 * @returns {number}
 */
export const estimateBodyFontSize = (runs) => {
    const buckets = new Map();
    for (const run of runs) {
        const size = Math.round(run.fontSize * 2) / 2;
        buckets.set(size, (buckets.get(size) || 0) + run.text.length);
    }
    if (buckets.size === 0) return 10;
    let best = 10;
    let bestCount = 0;
    for (const [size, count] of buckets) {
        if (count > bestCount) {
            best = size;
            bestCount = count;
        }
    }
    return best;
};

/**
 * 把 run 聚合成行
 * @param {Array} runs
 * @param {number} bodyFontSize
 * @returns {Array<Object>} line 列表
 */
export const groupRunsIntoLines = (runs, bodyFontSize) => {
    const tolerance = Math.min(
        MAX_BASELINE_TOL,
        Math.max(MIN_BASELINE_TOL, bodyFontSize * BASELINE_TOL_RATIO)
    );
    const lines = [];
    const sorted = [...runs].sort((a, b) => b.y - a.y || a.x - b.x);
    for (const run of sorted) {
        let target = null;
        for (const line of lines) {
            if (Math.abs(line.y - run.y) <= tolerance) {
                target = line;
                break;
            }
        }
        if (!target) {
            target = { y: run.y, runs: [] };
            lines.push(target);
        }
        target.runs.push(run);
    }

    return lines
        .map((line, index) => {
            line.runs.sort((a, b) => a.x - b.x);
            const text = line.runs.map((r) => r.text).join('');
            const x0 = Math.min(...line.runs.map((r) => r.x));
            const x1 = Math.max(...line.runs.map((r) => r.x + r.width));
            const fontSize = Math.max(...line.runs.map((r) => r.fontSize));
            const height = Math.max(...line.runs.map((r) => r.height));
            return {
                id: index,
                text,
                x0,
                x1,
                y: line.y,
                top: line.y - fontSize * 0.82,
                bottom: line.y + fontSize * 0.28,
                fontSize,
                height,
                runs: line.runs,
                hasFormulaRun: line.runs.some((r) => looksLikeFormulaRun(r, bodyFontSize))
            };
        })
        .sort((a, b) => b.y - a.y || a.x - b.x);
};

/** 数学字体名特征（部分 PDF 会内嵌 Cambria Math / STIX / Symbol 等） */
const MATH_FONT_RE = /math|cambria|cmsy|cmex|stix|symbol|euclid|asana|mtmi|mt-extra/i;

/**
 * 判断一个 run 是否像公式片段：字号明显偏小，或命中数学字体
 * @param {Object} run
 * @param {number} bodyFontSize
 * @returns {boolean}
 */
export const looksLikeFormulaRun = (run, bodyFontSize) => {
    if (!run || !run.text) return false;
    const tiny = run.fontSize < bodyFontSize * 0.82 && run.text.trim().length <= 8;
    return tiny || MATH_FONT_RE.test(run.fontName || '');
};

/**
 * 从 pdf.js 的 textContent 构建页面行模型
 * @param {Object} textContent - page.getTextContent() 的返回值
 * @param {{width:number,height:number}} viewport - 页面尺寸
 * @returns {{width:number,height:number,bodyFontSize:number,lines:Array,runCount:number}}
 */
export const buildPageLines = (textContent, viewport) => {
    const runs = buildRuns(textContent?.items || []);
    const bodyFontSize = estimateBodyFontSize(runs);
    const lines = groupRunsIntoLines(runs, bodyFontSize);
    return {
        width: viewport?.width || 0,
        height: viewport?.height || 0,
        bodyFontSize,
        lines,
        runCount: runs.length
    };
};

export default buildPageLines;

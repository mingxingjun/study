/**
 * @file 无视觉模型文档解析入口（纯函数部分）
 * @description 数字版 PDF 的版面重建与题目切分。
 *              浏览器里由 documentParser 提供每页的 pdf.js textContent，
 *              Node 回归脚本用同一套函数，保证测试与线上行为一致。
 */

import { buildPageLines } from './textLayer.js';
import { preparePages } from './pageLayout.js';
import { splitQuestions, matchQuestionStart } from './questionSplit.js';

/**
 * 从原始页面数据构建文档模型
 * @param {Array<{pageNumber:number,width:number,height:number,items:Array}>} rawPages
 * @returns {{pages:Array, dropped:number}}
 */
export const buildDocumentModel = (rawPages) => {
    const pages = rawPages.map((page) => ({
        pageNumber: page.pageNumber,
        width: page.width,
        height: page.height,
        ...buildPageLines({ items: page.items }, { width: page.width, height: page.height })
    }));
    return preparePages(pages);
};

/**
 * 解析数字版 PDF 的页面数据
 * @param {Array} rawPages
 * @param {Object} [options]
 * @returns {{questions:Array, sections:Array, stats:Object, dropped:number}}
 */
export const parseDigitalDocument = (rawPages, options = {}) => {
    const { pages, dropped } = buildDocumentModel(rawPages);
    const result = splitQuestions(pages, options);
    return { ...result, pages, dropped };
};

/** 供测试使用的题号匹配 */
export const detectQuestionNumber = (text) => matchQuestionStart(text)?.number ?? null;

export { splitQuestions, preparePages, buildPageLines };
export default parseDigitalDocument;

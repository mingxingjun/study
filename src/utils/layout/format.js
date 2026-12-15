/**
 * @file 版面解析结果 → 应用题库结构
 * @description 把 questionSplit 的块转换成 ParseReview / Quiz / WrongBook 直接可用的题目对象。
 *              字段命名与 questionParser.parseQuestionBank 的输出保持一致。
 */

/**
 * 根据题目完整度给出信心度
 * @param {Object} question
 * @returns {'high'|'medium'|'low'}
 */
const getConfidence = (question) => {
    const hasOptions = (question.options || []).length >= 2;
    const hasAnswer = Boolean(question.answer);
    const hasExplanation = Boolean(question.explanation);
    if (hasOptions && (hasAnswer || hasExplanation)) return 'high';
    if (hasOptions || hasAnswer) return 'medium';
    return 'low';
};

/**
 * 将一道版面题目转换为应用题目
 * @param {Object} question - questionSplit 输出
 * @param {number} index - 序号
 * @param {string} materialId - 文档标识
 * @returns {Object}
 */
export const toAppQuestion = (question, index, materialId) => {
    const options = (question.options || []).map((option) => `${option.label}. ${option.text}`.trim());
    const stem = String(question.stem || '').trim();
    return {
        id: `q-layout-${index + 1}`,
        number: String(question.number ?? ''),
        question: stem,
        options,
        answer: question.answer || '',
        explanation: question.explanation || '',
        type: question.type || '',
        confidence: getConfidence(question),
        materialId: materialId || '',
        source: 'layout',
        page: question.page,
        bbox: question.bbox || null,
        hasFormula: Boolean(question.hasFormula),
        fragments: question.fragments || []
    };
};

/**
 * 批量转换
 * @param {Array} questions
 * @param {string} materialId
 * @returns {Array}
 */
export const toAppQuestions = (questions, materialId) => {
    return (questions || []).map((question, index) => toAppQuestion(question, index, materialId));
};

/**
 * 用题干/选项拼出原文预览（没有视觉 OCR 时的 rawText）
 * @param {Array} questions
 * @returns {string}
 */
export const buildRawText = (questions) => {
    return (questions || [])
        .map((question) => {
            const lines = [`${question.number}. ${question.stem}`];
            for (const option of question.options || []) {
                lines.push(`${option.label}. ${option.text}`);
            }
            if (question.answer) lines.push(`答案：${question.answer}`);
            if (question.explanation) lines.push(`解析：${question.explanation}`);
            return lines.join('\n');
        })
        .join('\n\n');
};

export default toAppQuestions;

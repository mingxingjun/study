/**
 * @file 题目切分（纯函数）
 * @description 把按阅读顺序排列的行序列切成题目块：
 *              题号连续性校验 + 章节标题识别 + 选项（含同行多选项）拆分 +
 *              答案/解析识别 + 参考答案区解析 + 公式碎片归并与 bbox 计算。
 *
 *              设计原则：宁可少切（把内容留在上一题），不可错切（把答案编号当新题）。
 */

/** 章节标题：一、选择题（本大题共…） / 第Ⅱ卷 / 第二部分 */
const SECTION_RE = /^\s*(?:[一二三四五六七八九十]{1,3}\s*[、.．]\s*.*?(?:选择|填空|判断|简答|计算|解答|综合|阅读|作文|实验|作图|论述|材料|名词解释|多项选择|单项选择).*?题|第\s*[一二三四五六七八九十ⅠⅡⅢIV]+\s*[卷部分]|第\s*[一二三四五六七八九十]+\s*部分)/;

/** 参考答案区标题 */
const ANSWER_SECTION_RE = /(?:参考答案|答案与解析|答案及解析|试题答案|评分标准)/;

/** 题号：1. / 1、 / 1． / 1) / 1） / 第1题 */
const QUESTION_RE = /^\s*(?:第\s*)?(\d{1,3})\s*([.．、)）])\s*/;

/** 小问：（1） / (1) */
const SUB_QUESTION_RE = /^\s*[（(]\s*(\d{1,2})\s*[)）]\s*/;

/** 选项标签：A. / A、 / A． / A) / （A） */
const OPTION_RE = /^\s*(?:[（(]\s*)?([A-DＡ-Ｄ])\s*(?:[)）]\s*|[.．、)）]\s*)/;

/** 答案行：【答案】A / 答案：A / 参考答案：A */
const ANSWER_RE = /^\s*(?:[【\[]\s*(?:参考答案|正确答案|答案)\s*[】\]]|(?:参考答案|正确答案|答案)\s*[：:])\s*(.*)$/;

/** 解析行：【解析】… / 解析：… / 分析：… / 解答：… */
const EXPLAIN_RE = /^\s*(?:[【\[]\s*(?:解析|详解|分析|解答)\s*[】\]]|(?:解析|详解|分析|解答)\s*[：:])\s*(.*)$/;

/** 判断题答案词 */
const TF_RE = /^(?:正确|错误|对|错|√|×|是|否|T|F|TRUE|FALSE)$/i;

/** 页码行 */
const PAGE_NUMBER_RE = /^\s*(?:第\s*\d+\s*页(?:\s*[（(]?\s*共\s*\d+\s*页\s*[)）]?)?|[-—–]\s*\d+\s*[-—–]|\d+\s*\/\s*\d+)\s*$/;

/** 试卷说明/注意事项文案 */
const INSTRUCTION_RE = /注意事项|考试说明|考生须知|答题前|考生务必|本试卷|满分|考试时间|答题卡|考试结束|请将答案|用2B铅笔|签字笔/;

/**
 * 全角字母转半角（仅用于标签识别）
 * @param {string} ch
 * @returns {string}
 */
const toHalfWidth = (ch) => {
    const code = ch.codePointAt(0);
    if (code >= 0xff21 && code <= 0xff3a) return String.fromCharCode(code - 0xfee0);
    if (code >= 0xff41 && code <= 0xff5a) return String.fromCharCode(code - 0xfee0);
    return ch;
};

/**
 * 规范化行文本：压缩空白、去掉汉字之间的多余空格
 * @param {string} raw
 * @returns {string}
 */
const normalizeLineText = (raw) => {
    let text = String(raw || '').replace(/\u00A0/g, ' ').replace(/[ \t]+/g, ' ').trim();
    text = text.replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1');
    return text;
};

/**
 * 拆分一行内的多个选项（如 "A．48B．20C．24D．12" / "A、pB、Temp"）
 * @param {string} text
 * @returns {Array<{label:string,text:string}>|null}
 */
export const splitInlineOptions = (text, startLabel = 'A') => {
    const re = /([A-Da-dＡ-Ｄ])\s*[.．、)）]\s*/g;
    const markers = [];
    let match;
    while ((match = re.exec(text)) !== null) {
        // 括号内的字母（如 range(a,B)）不是选项标签
        const before = text.slice(0, match.index);
        const openParens = (before.match(/[（(]/g) || []).length - (before.match(/[）)]/g) || []).length;
        if (openParens > 0) continue;
        // 小写字母极易出现在代码/文件名里（a.lcut() / data.txt），必须满足边界条件
        if (/[a-d]/.test(match[1])) {
            const prev = text[match.index - 1] || '';
            const atBoundary = match.index === 0 || /[\s　，。；、）)】\]]/.test(prev);
            if (!atBoundary) continue;
        }
        markers.push({ label: toHalfWidth(match[1]).toUpperCase(), index: match.index, end: re.lastIndex });
    }
    if (markers.length === 0) return null;
    if (markers.length === 1 && markers[0].index > 0) return null;
    // 部分字体把选项标签映射成同一个字符（如全部变成 𝐀）：按出现顺序重排
    const startCode = startLabel.charCodeAt(0);
    const sequential = markers.every((marker, i) => marker.label === String.fromCharCode(startCode + i));
    if (!sequential) {
        markers.forEach((marker, i) => {
            marker.label = String.fromCharCode(startCode + i);
        });
    }
    const options = [];
    for (let i = 0; i < markers.length; i += 1) {
        const start = markers[i].end;
        const end = i + 1 < markers.length ? markers[i + 1].index : text.length;
        options.push({ label: markers[i].label, text: text.slice(start, end).trim() });
    }
    return options;
};

/**
 * 判断一行是否以题号开头
 * @param {string} text
 * @returns {{number:number, rest:string, decimalRisk:boolean}|null}
 */
export const matchQuestionStart = (text) => {
    const match = QUESTION_RE.exec(text);
    if (!match) return null;
    const idx = match[0].length;
    const rest = text.slice(idx).trim();
    // “7.2024 年”这类题号后紧跟数字的情况：标记为歧义，由调用方结合序号连续性判断
    const decimalRisk = /\d/.test(text[idx] || '') || /[.．]/.test(text[idx] || '');
    return { number: Number(match[1]), rest, decimalRisk };
};

/** 判断是否选项行 */
const matchOptionLine = (text) => OPTION_RE.exec(text);

/**
 * 在章节标题行里找被并排写在一起的题号（如 "三、作图题（…）19.2023 年…"）
 * @param {string} text
 * @returns {{number:number,index:number,end:number}|null}
 */
const findEmbeddedQuestion = (text) => {
    const re = /(\d{1,3})\s*[.．、)）]\s*(?=\S)/g;
    let match;
    let best = null;
    while ((match = re.exec(text)) !== null) {
        const number = Number(match[1]);
        if (number < 1 || number > 99) continue;
        if (match.index < 8) continue;
        best = { number, index: match.index, end: re.lastIndex };
    }
    return best;
};

/**
 * 从解析文字中推断答案
 * @param {string} text
 * @returns {string}
 */
export const inferAnswerFromText = (text) => {
    if (!text) return '';
    const byChoose = text.match(/(?:故选|应选|选)\s*[：:]?\s*([A-D]{1,4})(?![A-Za-z])/);
    if (byChoose) return byChoose[1];
    const byAnswer = text.match(/答案\s*[：:]?\s*([A-D]{1,4}|正确|错误|对|错)/);
    if (byAnswer) {
        const value = byAnswer[1];
        if (/^[A-D]+$/.test(value)) return value;
        return TF_RE.test(value) ? (/^(正确|对|是|T|TRUE)$/i.test(value) ? 'true' : 'false') : value;
    }
    const tf = text.match(/(?:故|所以)?(?:本题|该题)?\s*(正确|错误|对|错)(?:[。．.]|$)/);
    if (tf) return /^(正确|对)$/.test(tf[1]) ? 'true' : 'false';
    return '';
};

/** 题型推断 */
const inferType = (block) => {
    if (block.options.length >= 2) {
        if (/^[A-D]{2,}$/.test(block.answer || '')) return 'multiple';
        return 'single';
    }
    if (/[_＿]{2,}/.test(block.stem)) return 'fillblank';
    if (/^(true|false)$/.test(block.answer || '')) return 'truefalse';
    if (block.answer) return 'essay';
    return '';
};

/** 计算 bbox 并集 */
const unionBBox = (lines) => {
    if (!lines.length) return null;
    return {
        x0: Math.min(...lines.map((l) => l.x0)),
        y0: Math.min(...lines.map((l) => l.top)),
        x1: Math.max(...lines.map((l) => l.x1)),
        y1: Math.max(...lines.map((l) => l.bottom))
    };
};

/**
 * 解析参考答案区的一行，提取「题号 → 答案」
 * @param {string} text
 * @param {number|null} lastNumber
 * @returns {Array<{number:number, content:string}>}
 */
export const parseAnswerChunks = (text) => {
    const re = /(?:^|[\s　。；;，,、A-Za-z])(\d{1,3})\s*[．.、)）]\s*/g;
    const markers = [];
    let match;
    while ((match = re.exec(text)) !== null) {
        // match[0] 可能包含前导分隔字符，题号真正的起点要单独定位
        const numberStart = match.index + match[0].indexOf(match[1]);
        markers.push({ number: Number(match[1]), index: numberStart, end: re.lastIndex });
    }
    if (markers.length === 0) return [];
    // 只保留题号递增的标记，过滤公式里的数字
    const kept = [];
    let last = 0;
    for (const marker of markers) {
        if (marker.number <= last && kept.length > 0) continue;
        if (last > 0 && marker.number > last + 6) continue;
        kept.push(marker);
        last = marker.number;
    }
    const chunks = [];
    for (let i = 0; i < kept.length; i += 1) {
        const start = kept[i].end;
        const end = i + 1 < kept.length ? kept[i + 1].index : text.length;
        chunks.push({ number: kept[i].number, content: text.slice(start, end).trim() });
    }
    return chunks;
};

/**
 * 切分整份文档
 * @param {Array} pages - pageLayout.preparePages() 的输出
 * @param {Object} [options]
 * @returns {{questions:Array, sections:Array, stats:Object, unassigned:Array}}
 */
export const splitQuestions = (pages, options = {}) => {
    const questions = [];
    const sections = [];
    const unassigned = [];
    const answerMap = new Map();
    let current = null;
    let mode = 'idle'; // idle | stem | options | answer | explanation
    let expectedNumber = null;
    let inAnswerSection = false;
    let prelude = true;

    const closeCurrent = () => {
        if (!current) return;
        current.type = inferType(current);
        current.bbox = unionBBox(current.lines);
        current.stem = current.stem.trim();
        current.explanation = current.explanation.trim();
        if (!current.answer) {
            const inferred = inferAnswerFromText(current.explanation) || inferAnswerFromText(current.stem);
            if (inferred) current.answer = inferred;
        }
        current.answer = String(current.answer || '').trim();
        current.options = current.options.filter((opt) => opt.text || opt.label);
        current.charCount = current.stem.length + current.options.reduce((sum, opt) => sum + opt.text.length, 0);
        questions.push(current);
        current = null;
        mode = 'idle';
    };

    const appendLine = (line) => {
        if (!current) {
            unassigned.push(line);
            return;
        }
        current.lines.push(line);
        if (line.hasFormulaRun) current.hasFormula = true;
    };

    const pushText = (text, line) => {
        appendLine(line);
        if (!current) return;
        if (mode === 'explanation') {
            current.explanation += (current.explanation ? '\n' : '') + text;
        } else if (mode === 'answer') {
            current.answer += (current.answer ? ' ' : '') + text;
        } else if (mode === 'options' && current.options.length) {
            current.options[current.options.length - 1].text += text;
        } else {
            current.stem += (current.stem ? '\n' : '') + text;
            mode = 'stem';
        }
    };

    const startQuestion = (number, rest, line) => {
        closeCurrent();
        current = {
            number,
            page: line.pageNumber,
            stem: rest,
            options: [],
            answer: '',
            explanation: '',
            fragments: [],
            lines: [line],
            hasFormula: Boolean(line.hasFormulaRun),
            source: 'text-layer'
        };
        expectedNumber = number;
        mode = 'stem';
    };

    for (const page of pages || []) {
        for (let index = 0; index < page.lines.length; index += 1) {
            const line = page.lines[index];
            const text = normalizeLineText(line.text);
            if (!text) continue;
            if (PAGE_NUMBER_RE.test(text)) continue;
            const nextText = normalizeLineText(page.lines[index + 1]?.text || '');
            const lined = { ...line, pageNumber: page.pageNumber };
            if (options.onLine) options.onLine({ page: page.pageNumber, text, expectedNumber, mode, inAnswerSection });

            // 0) 参考答案区
            if (ANSWER_SECTION_RE.test(text) && text.length <= 40) {
                closeCurrent();
                inAnswerSection = true;
                expectedNumber = null;
                sections.push({ title: text, page: page.pageNumber, kind: 'answers' });
                continue;
            }
            if (inAnswerSection) {
                if (SECTION_RE.test(text) && text.length <= 30) continue;
                // 区间答案：1-5C B C D A / 6-10B B CDD
                const rangeRe = /(\d{1,3})\s*[-–~－]\s*(\d{1,3})\s*((?:[A-D][\s　]*){2,})/g;
                let rangeMatch;
                while ((rangeMatch = rangeRe.exec(text)) !== null) {
                    const start = Number(rangeMatch[1]);
                    const end = Number(rangeMatch[2]);
                    const letters = rangeMatch[3].replace(/[\s　]/g, '');
                    if (end - start + 1 !== letters.length) continue;
                    for (let i = 0; i < letters.length; i += 1) {
                        answerMap.set(start + i, { answer: letters[i], text: letters[i] });
                    }
                }
                const chunks = parseAnswerChunks(text);
                for (const chunk of chunks) {
                    if (!chunk.content) continue;
                    const compact = chunk.content.replace(/[\s　]/g, '');
                    const isMultiChoice = /^[A-D](?:[\s　]*[A-D])+$/.test(chunk.content) && compact.length <= 4;
                    const isChoice = !isMultiChoice && /^[A-D]{1,4}(?![A-Za-z])/.test(chunk.content) && chunk.content.length <= 8;
                    const isTf = TF_RE.test(chunk.content);
                    if (answerMap.has(chunk.number) && !isChoice && !isTf && !isMultiChoice) continue;
                    const answer = isChoice
                        ? chunk.content.match(/^[A-D]{1,4}/)[0]
                        : isMultiChoice
                            ? compact
                            : isTf
                                ? (/^(正确|对|是|T|TRUE)$/i.test(chunk.content) ? 'true' : 'false')
                                : chunk.content.length <= 40 ? chunk.content : '';
                    answerMap.set(chunk.number, { answer, text: chunk.content });
                }
                // 兜底：答案与题号粘连时（13.振动音调14.不可再生…），按序往后扫题号
                if (chunks.length > 0) {
                    let next = Math.min(...chunks.map((c) => c.number)) + 1;
                    for (let guard = 0; guard < 12 && next < 300; guard += 1) {
                        if (answerMap.has(next)) {
                            next += 1;
                            continue;
                        }
                        const marker = new RegExp(`${next}\\s*[.．、]\\s*`).exec(text);
                        if (!marker) break;
                        const rest = text.slice(marker.index + marker[0].length);
                        const nextMarker = rest.search(/\d{1,3}\s*[.．、]\s*/);
                        const content = (nextMarker > 0 ? rest.slice(0, nextMarker) : rest).trim().slice(0, 60);
                        if (content) {
                            answerMap.set(next, { answer: content.length <= 40 ? content : '', text: content });
                        }
                        next += 1;
                    }
                }
                continue;
            }

            // 1) 章节标题（可能和第一题的题号并排在同一行）
            const embeddedInHeading = findEmbeddedQuestion(text);
            if (SECTION_RE.test(text) && (embeddedInHeading || text.length <= 120)) {
                closeCurrent();
                expectedNumber = null;
                prelude = false;
                if (embeddedInHeading) {
                    sections.push({ title: text.slice(0, embeddedInHeading.index).trim(), page: page.pageNumber });
                    startQuestion(embeddedInHeading.number, text.slice(embeddedInHeading.end).trim(), lined);
                } else {
                    sections.push({ title: text, page: page.pageNumber });
                }
                continue;
            }

            // 2) 新题（题号连续性 + 小数歧义 + 说明文字过滤）
            const q = matchQuestionStart(text);
            if (q) {
                const tooSmall = current && q.number <= (expectedNumber ?? 0);
                const looksLikeFragment = current && text.length < 6 && q.number !== (expectedNumber ?? 0) + 1;
                const instruction = prelude && INSTRUCTION_RE.test(text);
                const decimalMismatch = q.decimalRisk && Boolean(current) && q.number !== (expectedNumber ?? 0) + 1;
                const afterOption = /^\s*[A-DＡ-Ｄ]\s*[.．、)）]/.test(nextText);
                const firstQuestion = prelude && !instruction && q.number === 1 && text.length > 10;
                if ((prelude && afterOption) || firstQuestion) prelude = false;
                if (!tooSmall && !looksLikeFragment && !instruction && !decimalMismatch && !prelude) {
                    startQuestion(q.number, q.rest, lined);
                    continue;
                }
                if (prelude) continue;
            }

            if (!current) {
                if (prelude) continue;
                unassigned.push(lined);
                continue;
            }

            // 3) 答案行
            const answerMatch = ANSWER_RE.exec(text);
            if (answerMatch) {
                appendLine(lined);
                current.answer = (answerMatch[1] || '').trim();
                mode = 'answer';
                continue;
            }

            // 4) 解析行
            const explainMatch = EXPLAIN_RE.exec(text);
            if (explainMatch) {
                appendLine(lined);
                current.explanation = (explainMatch[1] || '').trim();
                mode = 'explanation';
                continue;
            }

            // 5) 选项行（含同行多选项）
            const opt = matchOptionLine(text);
            if (opt && mode !== 'answer' && mode !== 'explanation') {
                const inline = splitInlineOptions(text, String.fromCharCode(65 + current.options.length));
                if (inline && inline.length >= 1) {
                    appendLine(lined);
                    for (const item of inline) {
                        current.options.push({ label: item.label, text: item.text });
                    }
                    mode = 'options';
                    continue;
                }
            }

            // 6) 公式碎片：只保留几何信息，不污染题干
            if (line.hasFormulaRun && text.length <= 8 && !/[。？?！!]/.test(text)) {
                appendLine(lined);
                current.fragments.push(text);
                current.hasFormula = true;
                continue;
            }

            // 7) 纯标点碎片（如跨行括号被拆出的 "．"）：只计入 bbox，不污染题干
            if (/^[.．,，、;；:：()（）\[\]【】\-—–~～\s]+$/.test(text)) {
                appendLine(lined);
                continue;
            }

            // 8) 普通续行（含小问编号）
            pushText(text, lined);
        }
    }
    closeCurrent();

    // 参考答案区回填
    let filled = 0;
    for (const question of questions) {
        const entry = answerMap.get(question.number);
        if (!entry) continue;
        if (!question.answer && entry.answer) {
            question.answer = entry.answer;
            filled += 1;
        }
        if (!question.explanation && entry.text && entry.text.length > 8) {
            question.explanation = entry.text;
        }
        if (!question.type) question.type = inferType(question);
    }

    const stats = {
        total: questions.length,
        withOptions: questions.filter((q) => q.options.length >= 2).length,
        withAnswer: questions.filter((q) => q.answer).length,
        withExplanation: questions.filter((q) => q.explanation).length,
        withFormula: questions.filter((q) => q.hasFormula).length,
        sections: sections.length,
        unassigned: unassigned.length,
        pages: (pages || []).length,
        answerKeyFilled: filled,
        answerKeySize: answerMap.size,
        inAnswerSection
    };

    if (options.includeUnassigned) {
        return { questions, sections, stats, unassigned, answerMap };
    }
    return { questions, sections, stats, answerMap };
};

export default splitQuestions;

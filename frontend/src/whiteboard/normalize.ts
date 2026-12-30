const LOOKS_LIKE_MATH = /[+×÷*=<>]|[0-9][-/]|[-/][0-9]/
/** 算式只去掉這些標點，其他符號一律保留，避免不同的算式被當成同一題；「x^2」視同「x²」 */
const MATH_PUNCTUATION = /[?,;:'"‘’“”。、「」『』]|\.(?![0-9])|\^(?=[0-9])/g
const PUNCTUATION = /[^\p{L}\p{N}]/gu

/**
 * 比對問題用的正規化：忽略大小寫、全半形、空白與標點，但算式會保留運算符號。
 * 與後端 app/services/generators/demo.py 的 normalize_question 規則相同，
 * 用來決定示範模式要對哪一堂課顯示建議追問。
 */
export function normalizeQuestion(text: string): string {
  const compact = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/⁄/g, '/')
    .replace(/\s+/g, '')
  return compact.replace(LOOKS_LIKE_MATH.test(compact) ? MATH_PUNCTUATION : PUNCTUATION, '')
}

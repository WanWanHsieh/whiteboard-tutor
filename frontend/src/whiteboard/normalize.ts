/**
 * 比對問題用的正規化：忽略大小寫、全半形、空白與標點。
 * 與後端 app/services/generators/demo.py 的 normalize_question 規則相同，
 * 用來決定示範模式要對哪一堂課顯示建議追問。
 */
export function normalizeQuestion(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

// Personal dictionary ("我的字典").
//
// Words the learner saves from any study screen are kept in localStorage so
// they survive reloads. Same module-level store + listener pattern as
// useHideKanji: every component calling the hook stays in sync without a
// Context provider.
import { useState, useEffect, useCallback } from 'react'
import { toPlainText } from './furigana.js'

const KEY = 'myDictionary'
const listeners = new Set()

let entries = []
try {
  const raw = localStorage.getItem(KEY)
  if (raw) entries = JSON.parse(raw)
  if (!Array.isArray(entries)) entries = []
} catch {
  entries = []
}

/** Stable id for a word: its plain text (kanji kept, readings dropped). */
export function wordKey(word) {
  return toPlainText(word.jp)
}

function commit(next) {
  entries = next
  try {
    localStorage.setItem(KEY, JSON.stringify(entries))
  } catch {
    // ignore persistence failures (private mode, quota)
  }
  listeners.forEach((l) => l(entries))
}

export function useDictionary() {
  const [value, setValue] = useState(entries)

  useEffect(() => {
    const listener = (v) => setValue(v)
    listeners.add(listener)
    listener(entries)
    return () => listeners.delete(listener)
  }, [])

  const has = useCallback((word) => value.some((e) => e.key === wordKey(word)), [value])

  // `word` is { jp, reading?, zh, pos?, note_zh?, example_jp?, example_zh? };
  // `source` is a short label for where it was saved from.
  const add = useCallback((word, source) => {
    const key = wordKey(word)
    if (entries.some((e) => e.key === key)) return
    commit([{ ...word, key, source, addedAt: Date.now() }, ...entries])
  }, [])

  const remove = useCallback((word) => {
    const key = word.key ?? wordKey(word)
    commit(entries.filter((e) => e.key !== key))
  }, [])

  return { entries: value, has, add, remove }
}

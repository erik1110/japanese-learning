import { useDictionary } from '../utils/useDictionary.js'

/**
 * Toggle button that saves a word to / removes it from「我的字典」.
 */
export default function AddToDictButton({ word, source }) {
  const { has, add, remove } = useDictionary()
  const saved = has(word)

  function handleClick(e) {
    e.stopPropagation()
    if (saved) remove(word)
    else add(word, source)
  }

  return (
    <button
      type="button"
      className={`dict-btn ${saved ? 'saved' : ''}`}
      onClick={handleClick}
      title={saved ? '從我的字典移除' : '加入我的字典'}
      aria-pressed={saved}
    >
      {saved ? '★ 已加入' : '☆ 加入字典'}
    </button>
  )
}

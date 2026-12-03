import { useState } from 'react'
import Furigana from '../components/Furigana.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useDictionary } from '../utils/useDictionary.js'
import { toPlainText } from '../utils/furigana.js'

// 「我的字典」: every word the learner saved with ☆ 加入字典, newest first.
// Stored only in this browser (localStorage).
export default function Dictionary({ navigate }) {
  const { entries, remove } = useDictionary()
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const shown = q
    ? entries.filter((w) =>
        [toPlainText(w.jp), w.reading, w.zh, w.source]
          .filter(Boolean)
          .some((s) => s.toLowerCase().includes(q)),
      )
    : entries

  return (
    <div className="view">
      <h1 className="view-title">我的字典</h1>
      <p className="view-sub">
        共 {entries.length} 個單字 · 在單字卡上按「☆ 加入字典」即可收藏 · 只存在這個瀏覽器
      </p>

      {entries.length === 0 ? (
        <div className="dict-empty">
          <p>字典還是空的。</p>
          <button className="btn-primary" onClick={() => navigate('anime')}>
            去動漫日語找單字
          </button>
        </div>
      ) : (
        <>
          <input
            className="dict-search"
            type="search"
            placeholder="搜尋日文、讀音、中文或出處"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="dict-list">
            {shown.map((w) => (
              <div key={w.key} className="dict-card">
                <div className="dict-head">
                  <span className="dict-jp">
                    <Furigana text={w.jp} />
                  </span>
                  {w.reading && w.reading !== toPlainText(w.jp) && (
                    <span className="dict-reading">{w.reading}</span>
                  )}
                  <SpeakButton text={w.jp} label="" />
                  <button
                    className="dict-remove"
                    onClick={() => remove(w)}
                    title="從字典移除"
                    aria-label={`移除 ${toPlainText(w.jp)}`}
                  >
                    ✕
                  </button>
                </div>
                <div className="dict-zh">{w.zh}</div>
                {w.note_zh && <p className="dict-note">{w.note_zh}</p>}
                {w.example_jp && (
                  <div className="dict-example">
                    <Furigana text={w.example_jp} />
                    <div className="example-zh">{w.example_zh}</div>
                  </div>
                )}
                <div className="song-vocab-meta">
                  {w.pos && <span className="song-tag">{w.pos}</span>}
                  {w.level && w.level !== '—' && (
                    <span className="song-tag song-tag-level">{w.level}</span>
                  )}
                  {w.source && <span className="song-tag">{w.source}</span>}
                </div>
              </div>
            ))}
            {shown.length === 0 && <p className="dict-empty">找不到符合的單字。</p>}
          </div>
        </>
      )}
    </div>
  )
}

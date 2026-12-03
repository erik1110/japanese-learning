import { useState, useRef, useEffect } from 'react'
import { ANIME_WORKS, ANIME_NOTE, getAnimeWork } from '../data/index.js'
import Furigana from '../components/Furigana.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import AddToDictButton from '../components/AddToDictButton.jsx'
import { toPlainText } from '../utils/furigana.js'
import { speak, cancelSpeech, isSpeechSupported } from '../utils/speech.js'

// Browse anime practice lines: work → scenario → lines. Every line is an
// original sentence written to fit the work's tone (see ANIME_NOTE), not a
// real quote, so the disclaimer is always shown. Works that also carry
// `vocab` / `phrases` get extra tabs for word and phrase study; vocab cards can
// be saved to「我的字典」.
const WORK_TABS = [
  { key: 'scenes', label: '情境對話' },
  { key: 'vocab', label: '單字' },
  { key: 'phrases', label: '片語・句型' },
]

export default function Anime() {
  const [workId, setWorkId] = useState(null)
  const [tab, setTab] = useState('scenes')
  const [scenarioIndex, setScenarioIndex] = useState(null)
  const [playingIndex, setPlayingIndex] = useState(-1)
  const stopRef = useRef(false)

  useEffect(() => {
    return () => {
      stopRef.current = true
      cancelSpeech()
    }
  }, [scenarioIndex])

  function stopAll() {
    stopRef.current = true
    cancelSpeech()
    setPlayingIndex(-1)
  }

  function playAll(lines) {
    stopRef.current = false
    const playFrom = (i) => {
      if (stopRef.current || i >= lines.length) {
        setPlayingIndex(-1)
        return
      }
      setPlayingIndex(i)
      speak(lines[i].jp, {
        onEnd: () => playFrom(i + 1),
        onError: () => playFrom(i + 1),
      })
    }
    playFrom(0)
  }

  // Work picker
  if (!workId) {
    return (
      <div className="view">
        <h1 className="view-title">動漫日語</h1>
        <p className="view-sub">
          {ANIME_WORKS.length} 部作品 · 每部數種情境 · 配合作品語氣的原創練習句
        </p>
        <p className="anime-note">⚠️ {ANIME_NOTE}</p>
        <div className="category-grid">
          {ANIME_WORKS.map((w) => (
            <button
              key={w.id}
              className="category-card"
              onClick={() => {
                setWorkId(w.id)
                setTab('scenes')
              }}
            >
              <span className="category-icon">{w.icon}</span>
              <span className="category-name">{w.title_zh}</span>
              <span className="category-count">
                {w.scenarios.length} 種情境
                {w.vocab && ` · ${w.vocab.length} 單字`}
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const work = getAnimeWork(workId)

  // Scenario picker
  if (scenarioIndex === null) {
    return (
      <div className="view">
        <button className="back-link" onClick={() => setWorkId(null)}>
          ← 返回作品
        </button>
        <h1 className="view-title">
          {work.icon} {work.title_zh}
        </h1>
        <p className="view-sub">
          <Furigana text={work.title_jp} />
        </p>
        {work.vocab && (
          <div className="song-tabs">
            {WORK_TABS.map((t) => (
              <button
                key={t.key}
                className={`song-tab ${tab === t.key ? 'active' : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        {tab === 'vocab' && work.vocab && <VocabTab work={work} />}
        {tab === 'phrases' && work.phrases && <PhrasesTab work={work} />}
        {(tab === 'scenes' || !work.vocab) && (
        <div className="scenario-list">
          {work.scenarios.map((sc, i) => (
            <button
              key={i}
              className="scenario-item"
              onClick={() => {
                setScenarioIndex(i)
                setPlayingIndex(-1)
              }}
            >
              <div className="scenario-title-zh">{sc.title_zh}</div>
              <div className="scenario-title-jp">{sc.lines.length} 句對話</div>
            </button>
          ))}
        </div>
        )}
      </div>
    )
  }

  const scenario = work.scenarios[scenarioIndex]

  return (
    <div className="view dialogue">
      <button
        className="back-link"
        onClick={() => {
          stopAll()
          setScenarioIndex(null)
        }}
      >
        ← 返回情境
      </button>
      <h1 className="view-title">
        {work.icon} {scenario.title_zh}
      </h1>
      <p className="view-sub">{work.title_zh}</p>
      <p className="anime-note">⚠️ {ANIME_NOTE}</p>

      <div className="dialogue-controls">
        {playingIndex === -1 ? (
          <button
            className="btn-primary"
            onClick={() => playAll(scenario.lines)}
            disabled={!isSpeechSupported()}
          >
            ▶ 播放整段
          </button>
        ) : (
          <button className="btn-ghost" onClick={stopAll}>
            ⏹ 停止
          </button>
        )}
      </div>

      <div className="dialogue-lines">
        {scenario.lines.map((line, i) => (
          <div key={i} className={`dialogue-line ${playingIndex === i ? 'playing' : ''}`}>
            <div className="anime-speaker">
              <Furigana text={line.speaker_jp} />
              <span className="anime-speaker-zh">{line.speaker_zh}</span>
            </div>
            <div className="line-body">
              <div className="line-jp">
                <Furigana text={line.jp} />
              </div>
              <div className="line-zh">{line.zh}</div>
            </div>
            <SpeakButton text={line.jp} label="" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- 單字 ----------
function VocabTab({ work }) {
  const source = `${work.title_zh}`
  return (
    <>
      <p className="song-tab-hint">
        {work.vocab.length} 個單字，可點 🔊 聽發音，按「☆ 加入字典」收藏到「我的字典」。
      </p>
      <div className="song-vocab-grid">
        {work.vocab.map((w) => (
          <div key={toPlainText(w.jp)} className="song-vocab-card">
            <div className="song-vocab-head">
              <span className="song-vocab-jp">
                <Furigana text={w.jp} />
              </span>
              <SpeakButton text={w.jp} label="" />
            </div>
            <div className="song-vocab-zh">{w.zh}</div>
            {w.note_zh && <p className="dict-note">{w.note_zh}</p>}
            {w.example_jp && (
              <div className="dict-example">
                <Furigana text={w.example_jp} />
                <div className="example-zh">{w.example_zh}</div>
              </div>
            )}
            <div className="song-vocab-meta">
              <span className="song-tag">{w.pos}</span>
              {w.level !== '—' && <span className="song-tag song-tag-level">{w.level}</span>}
              <AddToDictButton word={w} source={source} />
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

// ---------- 片語・句型 ----------
function PhrasesTab({ work }) {
  return (
    <>
      <p className="song-tab-hint">{work.phrases.length} 個片語與句型，每條附說明與另造例句。</p>
      <div className="grammar-list">
        {work.phrases.map((g, i) => (
          <div key={i} className="grammar-card">
            <div className="grammar-head">
              <span className="grammar-num">{i + 1}</span>
              <span className="grammar-pattern">
                <Furigana text={g.pattern} />
              </span>
            </div>
            <div className="grammar-title">{g.title_zh}</div>
            <p className="grammar-explain">
              <Furigana text={g.explanation_zh} />
            </p>
            <div className="grammar-example">
              <div className="example-row">
                <span className="example-jp">
                  <Furigana text={g.example_jp} />
                </span>
                <SpeakButton text={g.example_jp} label="" />
              </div>
              <div className="example-zh">{g.example_zh}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

import { useEffect, useState } from 'react'
import {
  getJapaneseVoices,
  getPreferredVoiceName,
  setPreferredVoiceName,
  onVoicesChanged,
  voiceQuality,
  isSpeechSupported,
  speak,
} from '../utils/speech.js'

const SAMPLE = 'こんにちは。今日{きょう}もいっしょに日本語{にほんご}を勉強{べんきょう}しましょう。'

function label(v) {
  const q = voiceQuality(v)
  const tag = q >= 90 ? '（自然）' : q >= 65 ? '（高品質）' : ''
  return `${v.name}${tag}`
}

/**
 * Global Japanese voice selector. The choice is stored in localStorage and used
 * by every 🔊 button; "自動" picks the most natural voice available.
 */
export default function VoicePicker({ className = '' }) {
  const [voices, setVoices] = useState(() => getJapaneseVoices())
  const [chosen, setChosen] = useState(() => getPreferredVoiceName())

  useEffect(() => {
    const refresh = () => {
      setVoices(getJapaneseVoices())
      setChosen(getPreferredVoiceName())
    }
    refresh()
    return onVoicesChanged(refresh)
  }, [])

  if (!isSpeechSupported()) return null

  const best = voices[0]
  const onlyBasic = voices.length > 0 && voiceQuality(best) < 65

  function handleChange(e) {
    setPreferredVoiceName(e.target.value)
    speak(SAMPLE)
  }

  return (
    <div className={`voice-picker ${className}`}>
      <label>
        <span className="voice-picker-label">🔊 發音聲音</span>
        <select value={chosen} onChange={handleChange}>
          <option value="">自動（{best ? best.name : '系統預設'}）</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {label(v)}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="voice-picker-test" onClick={() => speak(SAMPLE)}>
        試聽
      </button>
      {(voices.length === 0 || onlyBasic) && (
        <p className="voice-picker-tip">
          想要更自然的聲音：用 Microsoft Edge 開啟本站（內建 Nanami、Keita 自然語音），或在 Mac
          「系統設定 → 輔助使用 → 朗讀內容 → 系統聲音 → 管理聲音」下載日文的 Kyoko（加強版）/ O-ren（高級）。
        </p>
      )}
    </div>
  )
}

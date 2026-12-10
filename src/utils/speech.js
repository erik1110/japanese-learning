// Text-to-speech using the browser's built-in SpeechSynthesis API.
// No audio files are shipped: the browser renders Japanese on the fly.
//
// To sound natural rather than robotic we:
//   * pick the most natural Japanese voice the browser offers (Edge "Natural"
//     voices, Google, macOS Premium/Enhanced…), or the one the user chose,
//   * speak a whole sentence per utterance so the engine keeps its intonation
//     (splitting at every 、 resets the pitch contour and sounds choppy),
//   * keep kanji in the text so the engine can apply word pitch accent —
//     all-kana input is read flat. Readings are still used where kanji would
//     be ambiguous on its own (a lone single-kanji word such as 長{おさ}).
//   * switch to a second voice for a different speaker in a dialogue.
import { parseFurigana } from './furigana.js'

// One global playback speed used by every feature that plays audio.
// 1.0 is the synth's "normal"; slightly slower is clearer for learners
// without dragging the vowels out.
export const DEFAULT_RATE = 0.9

// Pause lengths (ms).
const SENT_PAUSE = 150 // between sentences (the engine adds its own gap too)
const SPEAKER_PAUSE = 600 // between two different speakers

const VOICE_KEY = 'ttsVoice'

// --- Voice selection ------------------------------------------------------
let cachedVoices = null
const voiceListeners = new Set()

const FEMALE_HINTS = ['kyoko', 'o-ren', 'female', '女', 'nanami', 'aoi', 'mayu', 'shiori', 'haruka', 'sayaka', 'ayumi', 'mizuki', 'google']
const MALE_HINTS = ['otoya', 'hattori', 'male', '男', 'keita', 'ichiro', 'daichi', 'naoki']

function nameMatches(voice, hints) {
  const n = (voice.name || '').toLowerCase()
  return hints.some((h) => n.includes(h))
}

function genderOf(voice) {
  // Check male first: "female" contains "male".
  if (nameMatches(voice, MALE_HINTS) && !nameMatches(voice, ['female'])) return 'm'
  if (nameMatches(voice, FEMALE_HINTS)) return 'f'
  return '?'
}

// Higher = more natural sounding.
export function voiceQuality(voice) {
  const n = (voice.name || '').toLowerCase()
  if (n.includes('natural')) return 100 // Microsoft Edge neural voices
  if (n.includes('online')) return 90
  if (n.includes('google')) return 80
  if (n.includes('premium')) return 75 // macOS downloadable voices
  if (n.includes('siri')) return 70
  if (n.includes('enhanced')) return 65
  return voice.localService === false ? 40 : 30
}

export function getJapaneseVoices() {
  const all = (typeof window !== 'undefined' && window.speechSynthesis?.getVoices?.()) || []
  const seen = new Set()
  return all
    .filter((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('ja'))
    .filter((v) => (seen.has(v.name) ? false : seen.add(v.name)))
    .sort((a, b) => voiceQuality(b) - voiceQuality(a))
}

export function getPreferredVoiceName() {
  try {
    return localStorage.getItem(VOICE_KEY) || ''
  } catch {
    return ''
  }
}

export function setPreferredVoiceName(name) {
  try {
    if (name) localStorage.setItem(VOICE_KEY, name)
    else localStorage.removeItem(VOICE_KEY)
  } catch {
    // ignore persistence failures
  }
  cachedVoices = null
  voiceListeners.forEach((l) => l())
}

// Subscribe to voice-list / preference changes. Returns an unsubscribe fn.
export function onVoicesChanged(fn) {
  voiceListeners.add(fn)
  return () => voiceListeners.delete(fn)
}

// Returns an ordered list of Japanese voices: index 0 is the primary speaker
// (the user's choice, else the most natural voice), index 1 (if available) is a
// contrasting voice — ideally the other gender — used for the second speaker.
function pickJapaneseVoices() {
  if (cachedVoices) return cachedVoices
  const ja = getJapaneseVoices()
  if (ja.length === 0) return []

  const preferred = getPreferredVoiceName()
  const primary = ja.find((v) => v.name === preferred) || ja[0]
  const others = ja.filter((v) => v !== primary)
  const g = genderOf(primary)
  const secondary =
    others.find((v) => g !== '?' && genderOf(v) !== '?' && genderOf(v) !== g) || others[0]

  cachedVoices = secondary ? [primary, secondary] : [primary]
  return cachedVoices
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoices = null
    voiceListeners.forEach((l) => l())
  }
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

// --- Text preparation ----------------------------------------------------
// Furigana markup → text for the speech engine. Multi-kanji words are kept as
// kanji so the engine can apply proper word accent (they are rarely ambiguous);
// single-kanji pieces (後{あと}/後{うし}ろ, 何{なに}/何{なん}, 長{おさ}…) are
// replaced by their reading because the engine would have to guess them.
export function toSpeechText(markup) {
  return parseFurigana(markup)
    .map((t) => (t.reading && t.text.length === 1 ? t.reading : t.text))
    .join('')
}

// Split only at sentence ends (not at 、) so each sentence keeps its natural
// intonation; very long single utterances are also cut off by some engines.
function splitSentences(text) {
  const out = []
  let buf = ''
  for (const ch of text) {
    buf += ch
    if ('。！？!?'.includes(ch)) {
      out.push({ text: buf, pause: SENT_PAUSE })
      buf = ''
    }
  }
  if (buf.trim()) out.push({ text: buf, pause: 0 })
  return out
}

// Build the ordered pieces with voice index + trailing pause for one line.
function buildPieces(text, voiceCount) {
  // Split into spans: quoted speaker turns (「…」) and narration in between.
  const spans = []
  const re = /「([^」]*)」/g
  let last = 0
  let m
  let quoteIdx = 0
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) spans.push({ text: text.slice(last, m.index), voiceIdx: 0 })
    // Alternate between the (up to two) available voices for each quote.
    const voiceIdx = voiceCount > 1 ? quoteIdx % 2 : 0
    spans.push({ text: m[1], voiceIdx })
    quoteIdx += 1
    last = re.lastIndex
  }
  if (last < text.length) spans.push({ text: text.slice(last), voiceIdx: 0 })
  if (spans.length === 0) spans.push({ text, voiceIdx: 0 })

  const pieces = []
  spans.forEach((span, si) => {
    const sub = splitSentences(span.text)
    sub.forEach((s, i) => {
      if (!s.text.trim()) return
      const isLastOfSpan = i === sub.length - 1
      let pause = s.pause
      // Add a clear gap when the next span is a different speaker.
      if (isLastOfSpan && si < spans.length - 1) {
        pause = Math.max(pause, SPEAKER_PAUSE)
      }
      pieces.push({ text: s.text, voiceIdx: span.voiceIdx, pause })
    })
  })
  return pieces
}

// --- Playback -------------------------------------------------------------
let playToken = 0 // bumped to invalidate an in-flight sequence
let pendingTimer = null
let activeFinish = null // the current sequence's completion callback

// Run the current sequence's finish callback exactly once. Called both on
// natural completion and when a sequence is superseded/cancelled, so callers
// (e.g. a SpeakButton's spinner) can always reset their state.
function finishActive() {
  const fn = activeFinish
  activeFinish = null
  if (fn) fn()
}

function stopChain() {
  playToken += 1
  if (pendingTimer) {
    clearTimeout(pendingTimer)
    pendingTimer = null
  }
}

/**
 * Speak a furigana-markup string in Japanese.
 * @param {string} markup  e.g. "犬{いぬ}が好{す}きです。"
 * @param {object} [opts]  { rate, onEnd, onError, voiceIndex }
 *   voiceIndex forces a speaker voice for the whole line (e.g. dialogue turns);
 *   otherwise quotes 「…」 alternate voices automatically.
 */
export function speak(markup, opts = {}) {
  if (!isSpeechSupported()) return null
  const synth = window.speechSynthesis
  cancelSpeech() // stop anything playing and invalidate previous sequence
  const token = playToken

  const rate = opts.rate ?? DEFAULT_RATE
  const voices = pickJapaneseVoices()
  const pieces = buildPieces(toSpeechText(markup), voices.length)

  if (pieces.length === 0) {
    opts.onEnd?.()
    return null
  }

  activeFinish = opts.onEnd || null

  let idx = 0
  const playNext = () => {
    if (token !== playToken) return // a newer call (or cancel) superseded us
    if (idx >= pieces.length) {
      finishActive()
      return
    }
    const piece = pieces[idx]
    idx += 1
    const u = new SpeechSynthesisUtterance(piece.text)
    u.lang = 'ja-JP'
    u.rate = rate
    const vi = opts.voiceIndex != null ? opts.voiceIndex : piece.voiceIdx
    const voice = voices.length ? voices[vi % voices.length] : null
    if (voice) u.voice = voice
    u.onend = () => {
      if (token !== playToken) return
      if (piece.pause > 0) {
        pendingTimer = setTimeout(playNext, piece.pause)
      } else {
        playNext()
      }
    }
    u.onerror = () => {
      if (token !== playToken) return
      playNext() // skip the failed piece and continue
    }
    synth.speak(u)
  }

  playNext()
  return true
}

export function cancelSpeech() {
  stopChain()
  if (isSpeechSupported()) window.speechSynthesis.cancel()
  finishActive() // let the superseded/stopped caller reset its UI
}

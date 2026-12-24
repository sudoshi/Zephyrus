/**
 * Client-side calm, clear, professional neural voice engine for Eddy 2.0.
 *
 * Speech synthesis priority:
 *  1. Server neural TTS (`POST /api/eddy/tts` → local Piper/Kokoro or Gemini HD TTS WAV).
 *  2. Graceful browser Web Speech fallback choosing the calmest available natural English voice.
 */

export const EDDY_CALM_VOICES = [
  { id: 'Charon', label: 'Charon · Calm & authoritative' },
  { id: 'Orus', label: 'Orus · Confident & executive' },
  { id: 'Kore', label: 'Kore · Crisp & clear' },
  { id: 'Aoede', label: 'Aoede · Warm & steady' },
] as const;

export type EddyVoiceId = (typeof EDDY_CALM_VOICES)[number]['id'];

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

function xsrfHeader(): Record<string, string> {
  const match = typeof document !== 'undefined' ? document.cookie.match(/XSRF-TOKEN=([^;]+)/) : null;
  return match ? { 'X-XSRF-TOKEN': decodeURIComponent(match[1]) } : {};
}

/**
 * Strip Markdown, tables, and code fences into calm, natural spoken sentences.
 */
export function markdownToSpoken(md: string, maxChars = 650): string {
  const plain = md
    .replace(/```[\s\S]*?```/g, ' I included a formatted block in chat. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~>]+/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxChars) return plain;
  const cut = plain.slice(0, maxChars);
  const lastSentence = cut.lastIndexOf('. ');
  return lastSentence > 120 ? cut.slice(0, lastSentence + 1) : `${cut.trim()}…`;
}

export function stopEddySpeech(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export async function speakEddyText(
  rawText: string,
  opts: { voice?: string; volume?: number; preferServer?: boolean } = {},
): Promise<'server' | 'browser' | 'none'> {
  const spoken = markdownToSpoken(rawText);
  if (!spoken) return 'none';

  stopEddySpeech();
  const volume = Math.max(0, Math.min(1, opts.volume ?? 0.9));

  if (opts.preferServer !== false) {
    try {
      const res = await fetch('/api/eddy/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...xsrfHeader() },
        credentials: 'same-origin',
        body: JSON.stringify({ text: spoken, voice: opts.voice || 'Charon' }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = volume;
        activeAudio = audio;
        activeObjectUrl = url;
        audio.onended = () => {
          if (activeObjectUrl === url) {
            URL.revokeObjectURL(url);
            activeObjectUrl = null;
            activeAudio = null;
          }
        };
        await audio.play();
        return 'server';
      }
    } catch {
      // Fall through cleanly to browser Web Speech synthesis.
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(spoken);
    utter.rate = 0.96;
    utter.pitch = 0.98;
    utter.volume = volume;
    const voices = window.speechSynthesis.getVoices();
    const calmVoice =
      voices.find((v) => /natural|neural|samantha|daniel|google us english/i.test(v.name) && v.lang.startsWith('en')) ??
      voices.find((v) => v.lang.startsWith('en'));
    if (calmVoice) utter.voice = calmVoice;
    window.speechSynthesis.speak(utter);
    return 'browser';
  }

  return 'none';
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function createBrowserDictation(callbacks: {
  onTranscript: (text: string) => void;
  onEnd: () => void;
}): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = 'en-US';
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (event) => {
    let transcript = '';
    for (let i = 0; i < event.results.length; i += 1) {
      transcript += event.results[i][0]?.transcript ?? '';
    }
    callbacks.onTranscript(transcript.trim());
  };
  rec.onerror = callbacks.onEnd;
  rec.onend = callbacks.onEnd;
  return rec;
}

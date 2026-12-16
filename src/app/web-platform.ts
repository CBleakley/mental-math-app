import { WebAudioCues } from '../adapters/web/web-audio-cues';
import { WebClock } from '../adapters/web/web-clock';
import { WebSpeechInput } from '../adapters/web/web-speech-input';
import { WebSpeechOutput } from '../adapters/web/web-speech-output';
import { WebVoiceStore } from '../adapters/web/web-voice-store';
import { WebWakeLock } from '../adapters/web/web-wake-lock';
import type { Platform } from './platform';

export function createWebPlatform(): Platform {
  const clock = new WebClock();
  return {
    clock,
    speechOutput: new WebSpeechOutput({ clock }),
    speechInput: new WebSpeechInput({ clock }),
    audioCues: new WebAudioCues(),
    wakeLock: new WebWakeLock(),
    voiceStore: new WebVoiceStore(),
  };
}

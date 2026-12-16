import { useState, useSyncExternalStore } from 'react';

import { SessionLogOverlay } from '../ui/dev/SessionLogOverlay';
import { Screens } from '../ui/Screens';
import { SAMPLE_PHRASE } from '../ui/screens/SettingsScreen';
import type { Platform } from './platform';
import { Trainer } from './trainer';

export interface TrainerAppProps {
  createPlatform: () => Platform;
  /** Adds the hidden event-log button (`?dev=log`). */
  showLog?: boolean;
}

/** The real app: the screens driven by a Trainer. */
export function TrainerApp({ createPlatform, showLog = false }: TrainerAppProps) {
  const [trainer] = useState(() => new Trainer(createPlatform()));
  const { state, voices, selectedVoiceId } = useSyncExternalStore(trainer.subscribe, trainer.getView);
  const betweenSessions = state.phase === 'idle' || state.phase === 'summary';

  return (
    <>
      <Screens
        state={state}
        voices={voices}
        selectedVoiceId={selectedVoiceId}
        onStart={trainer.start}
        onEnd={trainer.end}
        onDone={trainer.done}
        onSelectVoice={trainer.selectVoice}
        onPlaySample={() => trainer.playSample(SAMPLE_PHRASE)}
      />
      {showLog && betweenSessions ? <SessionLogOverlay logs={trainer.logs} /> : null}
    </>
  );
}

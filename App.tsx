import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';

import { TrainerApp } from './src/app/TrainerApp';
import { createWebPlatform } from './src/app/web-platform';
import { SpeechInputDevScreen } from './src/ui/dev/SpeechInputDevScreen';
import { SpeechOutputDevScreen } from './src/ui/dev/SpeechOutputDevScreen';
import { useAppFonts } from './src/ui/fonts';
import { PreviewApp } from './src/ui/preview/PreviewApp';

// Dev pages, opened on web with ?dev=<name>: speech, speech-input, preview, or log (the real
// app plus a button for the session event log). ?state=<name> also opens the preview.
const params = new URLSearchParams(
  Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : '',
);
const devPage = params.get('dev');
const showPreview = devPage === 'preview' || params.has('state');

export default function App() {
  if (devPage === 'speech') return <SpeechOutputDevScreen />;
  if (devPage === 'speech-input') return <SpeechInputDevScreen />;
  return <MainApp />;
}

function MainApp() {
  const fontsReady = useAppFonts();
  if (!fontsReady) return null;
  return (
    <>
      {showPreview ? (
        <PreviewApp />
      ) : (
        <TrainerApp createPlatform={createWebPlatform} showLog={devPage === 'log'} />
      )}
      <StatusBar style="light" />
    </>
  );
}

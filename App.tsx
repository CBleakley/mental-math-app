import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';

import { SpeechInputDevScreen } from './src/ui/dev/SpeechInputDevScreen';
import { SpeechOutputDevScreen } from './src/ui/dev/SpeechOutputDevScreen';
import { useAppFonts } from './src/ui/fonts';
import { PreviewApp } from './src/ui/preview/PreviewApp';

// Dev pages, opened on web with ?dev=<name>.
const devPage =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('dev')
    : null;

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
      <PreviewApp />
      <StatusBar style="light" />
    </>
  );
}

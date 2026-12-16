import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SessionEvent } from '../../core/contracts';

export interface SessionLogOverlayProps {
  logs: readonly { startedAt: string; voiceId: string | null; events: readonly SessionEvent[] }[];
}

/**
 * Hidden event log (open the app with `?dev=log`): a button between sessions that opens every
 * session since the page loaded, to read, copy or download as JSON. Web only. The log lives
 * in memory, so save it before reloading the page.
 */
export function SessionLogOverlay({ logs }: SessionLogOverlayProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');

  if (!open) {
    return (
      <Pressable role="button" onPress={() => setOpen(true)} style={styles.openButton}>
        <Text style={styles.buttonText}>Log</Text>
      </Pressable>
    );
  }

  const json = () => JSON.stringify(logs, null, 2);
  const copy = () => {
    navigator.clipboard.writeText(json()).then(
      () => setStatus('Copied'),
      () => setStatus('Copy failed'),
    );
  };
  const close = () => {
    setOpen(false);
    setStatus('');
  };

  return (
    <View style={styles.page}>
      <View style={styles.buttons}>
        <Button label="Close" onPress={close} />
        <Button label="Copy" onPress={copy} />
        <Button label="Download" onPress={() => download(json())} />
        <Text style={styles.status}>{status}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {logs.length === 0 ? <Text>No sessions yet.</Text> : null}
        {logs.map((log, i) => (
          <View key={log.startedAt}>
            <Text style={styles.heading}>
              Session {i + 1} · {log.startedAt}
            </Text>
            <Text selectable style={styles.log}>
              {log.events.map((event) => describeEvent(event, log.events[0].at)).join('\n')}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable role="button" onPress={onPress} style={styles.button}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

/** One line: seconds since the session started, the type, then the other fields. */
export function describeEvent(event: SessionEvent, startedAt: number): string {
  const { type, at, ...rest } = event;
  const fields = Object.entries(rest).map(([key, value]) => `${key}=${JSON.stringify(value)}`);
  return [((at - startedAt) / 1000).toFixed(3), type, ...fields].join(' ');
}

function download(json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `mental-maths-log-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  link.click();
  // Safari reads the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const styles = StyleSheet.create({
  openButton: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    backgroundColor: '#444',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  page: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#fff' },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  button: { backgroundColor: '#222', borderRadius: 6, paddingVertical: 10, paddingHorizontal: 14 },
  buttonText: { color: '#fff', fontWeight: '600' },
  status: { color: '#333' },
  content: { padding: 12, gap: 16 },
  heading: { fontWeight: '600', marginBottom: 4 },
  log: { fontFamily: 'monospace', fontSize: 11, color: '#333' },
});

import { fireEvent, render, screen } from '@testing-library/react-native';

import { describeEvent, SessionLogOverlay } from './SessionLogOverlay';

it('describes an event on one line, timed from the session start', () => {
  expect(describeEvent({ type: 'command', at: 3500, problemId: 'addition:47+38', command: 'skip' }, 1000)).toBe(
    '2.500 command problemId="addition:47+38" command="skip"',
  );
});

it('opens and closes the log', async () => {
  await render(
    <SessionLogOverlay
      logs={[{ startedAt: '2026-01-01T00:00:00.000Z', voiceId: null, events: [{ type: 'session-start', at: 10, durationMs: 300000 }] }]}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Log' }));
  expect(screen.getByText(/0\.000 session-start durationMs=300000/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(screen.getByRole('button', { name: 'Log' })).toBeOnTheScreen();
});

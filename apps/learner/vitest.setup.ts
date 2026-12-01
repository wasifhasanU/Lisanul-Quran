// Dexie needs IndexedDB, which jsdom does not provide.
import 'fake-indexeddb/auto';

// jsdom has no Web Audio; the app's tones degrade to silence, but the
// constructor must exist so nothing throws during a lesson.
class StubAudioContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  createOscillator() {
    return {
      type: 'sine',
      frequency: { setValueAtTime() {} },
      connect() {
        return { connect() {} };
      },
      start() {},
      stop() {},
    };
  }
  createGain() {
    return {
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {
        return { connect() {} };
      },
    };
  }
  resume() {
    return Promise.resolve();
  }
}

Object.defineProperty(window, 'AudioContext', { value: StubAudioContext, writable: true });
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }),
});

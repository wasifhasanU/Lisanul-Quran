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

// jsdom has no IntersectionObserver, which Motion uses to animate a section
// into view as the path is scrolled. Nothing is observed in a test, so a stub
// that reports nothing is enough.
class StubIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
  root = null;
  rootMargin = '';
  thresholds: number[] = [];
}

Object.defineProperty(window, 'IntersectionObserver', {
  value: StubIntersectionObserver,
  writable: true,
});
Object.defineProperty(globalThis, 'IntersectionObserver', {
  value: StubIntersectionObserver,
  writable: true,
});

import { PageTurnSound } from "./PageTurnSound";
let context: any, source: any, gain: any;
beforeEach(() => {
  localStorage.clear();
  source = {
    playbackRate: { value: 1 },
    connect: jest.fn(),
    disconnect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
  };
  gain = {
    connect: jest.fn(),
    disconnect: jest.fn(),
    gain: {
      setValueAtTime: jest.fn(),
      linearRampToValueAtTime: jest.fn(),
      exponentialRampToValueAtTime: jest.fn(),
    },
  };
  context = {
    state: "running",
    sampleRate: 24000,
    currentTime: 4,
    destination: {},
    createBuffer: jest.fn(() => ({
      getChannelData: () => new Float32Array(14400),
    })),
    createBufferSource: jest.fn(() => source),
    createBiquadFilter: jest.fn(() => ({
      frequency: {},
      Q: {},
      connect: jest.fn(),
      disconnect: jest.fn(),
    })),
    createGain: jest.fn(() => gain),
    resume: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
  };
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    writable: true,
    value: jest.fn(() => context),
  });
});
test("audio is created only after interaction and the rustle has a quiet finite envelope", async () => {
  const sound = new PageTurnSound();
  sound.play();
  expect(window.AudioContext).not.toHaveBeenCalled();
  await sound.unlock();
  sound.play();
  expect(source.start).toHaveBeenCalledTimes(1);
  expect(source.stop).toHaveBeenCalledWith(4.53);
  expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.105, 4.055);
  expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(
    0.0001,
    4.5,
  );
  sound.dispose();
  expect(context.close).toHaveBeenCalled();
});
test("muting stops playback, persists the choice and does not restart on later turns", async () => {
  const sound = new PageTurnSound();
  await sound.unlock();
  sound.play();
  sound.setEnabled(false);
  expect(localStorage.getItem("arts-diary-page-sound")).toBe("muted");
  context.createBufferSource.mockClear();
  sound.play();
  expect(context.createBufferSource).not.toHaveBeenCalled();
  expect(new PageTurnSound().isEnabled).toBe(false);
  sound.dispose();
});
test("cleanup releases audio without changing an enabled preference", async () => {
  localStorage.setItem("arts-diary-page-sound", "enabled");
  const sound = new PageTurnSound();
  await sound.unlock();
  sound.dispose();
  expect(localStorage.getItem("arts-diary-page-sound")).toBe("enabled");
  expect(new PageTurnSound().isEnabled).toBe(true);
});
test("a missing audio API or denied resume never prevents navigation", async () => {
  Object.defineProperty(window, "AudioContext", {
    value: undefined,
    writable: true,
    configurable: true,
  });
  const absent = new PageTurnSound();
  await expect(absent.unlock()).resolves.toBeUndefined();
  expect(() => absent.play()).not.toThrow();
  Object.defineProperty(window, "AudioContext", {
    value: jest.fn(() => context),
    writable: true,
  });
  context.state = "suspended";
  context.resume.mockRejectedValue(new Error("denied"));
  const denied = new PageTurnSound();
  await expect(denied.unlock()).resolves.toBeUndefined();
  expect(() => denied.play()).not.toThrow();
  await Promise.resolve();
  denied.dispose();
});

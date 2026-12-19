"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Callout, Select, Switch, Text, TextField } from "@radix-ui/themes";
import Link from "next/link";
import { Check, Download, FolderOpen, Loader2, Mic, Minus, Pencil, Play, Plus, Sparkles, Square, Trash2 } from "lucide-react";
import BentoPageLayout from "@/app/components/BentoPageLayout";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { cn } from "@/app/lib/utils";
import { BIT_DEPTHS, type BitDepth, concatChunks, encodeWav, formatDuration, meterPosition, safeFileName } from "./wav";
import { deleteTake, listTakes, saveTake, takeFileExtension, type Take, type TakeFile } from "./takesStore";
import { chooseFolder, downloadTake, folderAccess, folderSupported, forgetFolder, savedFolder, writeTake, type TakesFolder } from "./takesFolder";
import { LyricsPanel, SongBar, useRecordingSong } from "./SongPanel";
import { startClick } from "./clickTrack";
import { DEFAULT_FX, PRESET_OPTIONS, cleanFx, isDry, type FxSettings } from "./effects";
import { MAX_BPM, MIN_BPM, clampBpm } from "@/app/music/songwriter/Tempo";

/**
 * A two-input recorder for a USB interface like the Scarlett 2i2: pick the
 * device, watch the meters, press record, get WAV files.
 *
 * Audio comes in through getUserMedia with every voice-call treatment
 * (echo cancellation, noise suppression, auto gain) turned off — left on, the
 * browser mixes the interface down to one processed channel. An AudioWorklet
 * hands back the raw float samples, so the WAV is exactly what the converter
 * produced, at the device's own sample rate.
 *
 * Inputs are not played back here. The interface's Direct Monitor does that
 * with no latency and no risk of feedback.
 */

/** Whether the browser can write to a folder never changes while the page is open. */
const noSubscription = () => () => {};

const SETTINGS_KEY = "recorder-settings";
const FX_KEY = "recorder-fx";

function loadFx(): FxSettings {
  try {
    const raw = localStorage.getItem(FX_KEY);
    if (raw) return cleanFx(JSON.parse(raw));
  } catch {
    // Bad JSON or no storage: no effects.
  }
  return DEFAULT_FX;
}
const BLOCK = 2048;
const FLOOR_DB = -60;
const TICKS = [-48, -36, -24, -12, -6, -3, 0];

interface Settings {
  deviceId?: string;
  bitDepth: BitDepth;
  split: boolean;
  armed: [boolean, boolean];
  /** Play a click through the output while a take records. */
  click: boolean;
  clickBpm: number;
  /** 0 to 1. */
  clickVolume: number;
  /** With no folder to write into, save each finished take as a WAV download. */
  autoSave: boolean;
}

const DEFAULT_SETTINGS: Settings = { bitDepth: 24, split: false, armed: [true, true], click: false, clickBpm: 120, clickVolume: 0.6, autoSave: true };

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // Bad JSON or no storage: defaults.
  }
  return DEFAULT_SETTINGS;
}

/**
 * Runs on the audio thread. Gathers BLOCK frames, then posts the block's peaks
 * (always, for the meters) and its samples (only while recording). On stop it
 * posts whatever is left of the last block, marked final, so the take ends
 * where the button was pressed.
 */
const WORKLET = `
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.recording = false;
    this.reset();
    this.port.onmessage = (e) => {
      if (e.data === "start") {
        this.reset();
        this.recording = true;
      } else if (e.data === "stop") {
        this.post(true);
        this.recording = false;
        this.reset();
      }
    };
  }
  reset() {
    this.buf = [new Float32Array(${BLOCK}), new Float32Array(${BLOCK})];
    this.n = 0;
    this.peaks = [0, 0];
    this.channels = 0;
  }
  post(final) {
    const msg = { peaks: this.peaks, channels: this.channels, final };
    if (this.recording) {
      msg.data = [this.buf[0].slice(0, this.n), this.buf[1].slice(0, this.n)];
      this.port.postMessage(msg, [msg.data[0].buffer, msg.data[1].buffer]);
    } else {
      this.port.postMessage(msg);
    }
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const l = input[0];
    const r = input.length > 1 ? input[1] : input[0];
    this.channels = input.length;
    for (let i = 0; i < l.length; i++) {
      const a = l[i], b = r[i];
      this.buf[0][this.n] = a;
      this.buf[1][this.n] = b;
      const pa = a < 0 ? -a : a, pb = b < 0 ? -b : b;
      if (pa > this.peaks[0]) this.peaks[0] = pa;
      if (pb > this.peaks[1]) this.peaks[1] = pb;
      this.n++;
      if (this.n === ${BLOCK}) {
        this.post(false);
        this.buf = [new Float32Array(${BLOCK}), new Float32Array(${BLOCK})];
        this.n = 0;
        this.peaks = [0, 0];
      }
    }
    return true;
  }
}
registerProcessor("capture", Capture);
`;

interface Graph {
  ctx: AudioContext;
  stream: MediaStream;
  node: AudioWorkletNode;
}

type Status = "idle" | "opening" | "ready" | "recording" | "error";

/**
 * With a songId (from Songwriter's Record button) the song's lyrics sit beside
 * the controls, takes are named after it, and its editor is one tap away.
 */
export default function RecorderContent({ songId }: { songId?: string } = {}) {
  const songState = useRecordingSong(songId);
  const songTitle = songState?.status === "ready" ? songState.sheet.title || "Untitled" : null;
  const [lastTake, setLastTake] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [channels, setChannels] = useState(0);
  const [sampleRate, setSampleRate] = useState(0);
  const [suspended, setSuspended] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [clipped, setClipped] = useState<[boolean, boolean]>([false, false]);
  const [takes, setTakes] = useState<Take[]>([]);
  const [fx, setFx] = useState<FxSettings>(DEFAULT_FX);
  const updateFx = (patch: Partial<FxSettings>) => {
    const next = { ...fx, ...patch };
    setFx(next);
    try {
      localStorage.setItem(FX_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the choice lasts until reload.
    }
  };

  const graph = useRef<Graph | null>(null);
  const chunks = useRef<[Float32Array[], Float32Array[]]>([[], []]);
  const recordStart = useRef(0);
  const finishTake = useRef<(() => void) | null>(null);
  // Meter state lives outside React: it changes every frame.
  const levels = useRef<[number, number]>([0, 0]);
  const holds = useRef<[{ v: number; t: number }, { v: number; t: number }]>([
    { v: 0, t: 0 },
    { v: 0, t: 0 },
  ]);
  const meterEls = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const holdEls = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const settingsLoaded = useRef(false);
  const takeCount = useRef(0);

  const isRecording = status === "recording";

  // Settings and saved takes, once on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage isn't there during the server render
    setSettings(loadSettings());
    setFx(loadFx());
    settingsLoaded.current = true;
    listTakes().then(setTakes, () => {});
  }, []);

  useEffect(() => {
    if (!settingsLoaded.current) return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    takeCount.current = takes.length;
  }, [takes]);

  /**
   * The folder on this computer takes are written into, where the browser
   * can do that (takesFolder.ts). `ready` is the permission to write, which
   * the browser takes back on every reload until a click gives it again.
   */
  const canUseFolder = useSyncExternalStore(noSubscription, folderSupported, () => false);
  const [folder, setFolder] = useState<{ handle: TakesFolder; ready: boolean } | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const folderRef = useRef(folder);
  useEffect(() => {
    folderRef.current = folder;
  }, [folder]);

  useEffect(() => {
    let cancelled = false;
    void savedFolder().then(async (handle) => {
      if (!handle || cancelled) return;
      const ready = await folderAccess(handle);
      if (!cancelled) setFolder({ handle, ready });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Write a take into the folder and mark it saved, here and in the browser's copy. */
  const saveToFolder = useCallback(async (take: Take, into: TakesFolder) => {
    try {
      await writeTake(into, take);
      const saved = { ...take, savedTo: into.name };
      void saveTake(saved);
      setTakes((prev) => prev.map((t) => (t.id === take.id ? { ...t, savedTo: into.name } : t)));
      setFolderError(null);
    } catch {
      setFolderError(`Couldn't write "${take.name}" to ${into.name}. The take is still here: download it, or allow the folder again.`);
      setFolder((f) => (f && f.handle === into ? { ...f, ready: false } : f));
    }
  }, []);

  /** Save a take as WAV downloads and mark it saved. */
  const saveAsDownload = useCallback((take: Take) => {
    downloadTake(take);
    const saved = { ...take, savedTo: "Downloads" };
    void saveTake(saved);
    setTakes((prev) => prev.map((t) => (t.id === take.id ? saved : t)));
  }, []);

  const pickFolder = async () => {
    const handle = await chooseFolder();
    if (!handle) return;
    setFolderError(null);
    setFolder({ handle, ready: await folderAccess(handle, true) });
  };
  const allowFolder = async () => {
    if (!folder) return;
    setFolderError(null);
    setFolder({ handle: folder.handle, ready: await folderAccess(folder.handle, true) });
  };
  /** Takes not yet written anywhere: made while the folder waited, or before there was one. */
  const unsaved = takes.filter((t) => !t.savedTo);
  const saveAllToFolder = async () => {
    if (!folder?.ready) return;
    for (const t of unsaved) await saveToFolder(t, folder.handle);
  };
  const stopUsingFolder = () => {
    void forgetFolder();
    setFolder(null);
    setFolderError(null);
  };

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);

  const closeGraph = useCallback(() => {
    const g = graph.current;
    graph.current = null;
    if (!g) return;
    g.node.port.onmessage = null;
    g.node.disconnect();
    g.stream.getTracks().forEach((t) => t.stop());
    void g.ctx.close();
  }, []);

  const refreshDevices = useCallback(async () => {
    const all = await navigator.mediaDevices.enumerateDevices();
    const inputs = all.filter((d) => d.kind === "audioinput" && d.deviceId !== "communications");
    setDevices(inputs);
    return inputs;
  }, []);

  /** Open a device and start the meters. With no id, picks the saved one, then a Focusrite, then the default. */
  const open = useCallback(
    async (wantedId?: string) => {
      closeGraph();
      setStatus("opening");
      setError(null);
      try {
        // Labels (and so the Scarlett) only show once permission is granted.
        let inputs = await refreshDevices();
        let id = wantedId;
        if (!id || !inputs.some((d) => d.deviceId === id)) {
          const saved = loadSettings().deviceId;
          const focusrite = inputs.find((d) => /scarlett|focusrite/i.test(d.label));
          id = inputs.find((d) => d.deviceId === saved)?.deviceId ?? focusrite?.deviceId ?? undefined;
        }

        const capture = (deviceId?: string) =>
          navigator.mediaDevices.getUserMedia({
            audio: {
              deviceId: deviceId && deviceId !== "default" ? { exact: deviceId } : undefined,
              channelCount: { ideal: 2 },
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          });
        let stream = await capture(id);

        // First grant: now the labels are there, so look for the Scarlett again.
        if (!id) {
          inputs = await refreshDevices();
          const focusrite = inputs.find((d) => /scarlett|focusrite/i.test(d.label));
          if (focusrite && focusrite.deviceId !== stream.getAudioTracks()[0]?.getSettings().deviceId) {
            stream.getTracks().forEach((t) => t.stop());
            id = focusrite.deviceId;
            stream = await capture(id);
          }
        }

        const track = stream.getAudioTracks()[0];
        const trackSettings = track.getSettings();
        const ctx = new AudioContext(trackSettings.sampleRate ? { sampleRate: trackSettings.sampleRate } : undefined);
        const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
        await ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);

        const source = ctx.createMediaStreamSource(stream);
        const node = new AudioWorkletNode(ctx, "capture", {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          channelCountMode: "max",
          channelInterpretation: "discrete",
        });
        // A silent path to the speakers keeps the node pulled by the graph. Nothing is heard.
        const mute = ctx.createGain();
        mute.gain.value = 0;
        source.connect(node).connect(mute).connect(ctx.destination);

        node.port.onmessage = (e: MessageEvent<{ peaks: [number, number]; channels: number; data?: [Float32Array, Float32Array]; final: boolean }>) => {
          const { peaks, data, final } = e.data;
          for (const ch of [0, 1] as const) {
            levels.current[ch] = Math.max(levels.current[ch], peaks[ch]);
            if (peaks[ch] >= 0.999) {
              setClipped((c) => (c[ch] ? c : ch === 0 ? [true, c[1]] : [c[0], true]));
            }
          }
          if (e.data.channels) setChannels(e.data.channels);
          if (data) {
            chunks.current[0].push(data[0]);
            chunks.current[1].push(data[1]);
          }
          if (final) finishTake.current?.();
        };

        graph.current = { ctx, stream, node };
        setSampleRate(ctx.sampleRate);
        setChannels(trackSettings.channelCount ?? 0);
        setSuspended(ctx.state === "suspended");
        ctx.onstatechange = () => setSuspended(ctx.state === "suspended");
        const usedId = id || trackSettings.deviceId;
        if (usedId) update({ deviceId: usedId });
        track.onended = () => {
          setStatus("error");
          setError("The audio interface was disconnected. Plug it back in and pick it again.");
        };
        setStatus("ready");
      } catch (err) {
        closeGraph();
        setStatus("error");
        const name = err instanceof DOMException ? err.name : "";
        setError(
          name === "NotAllowedError"
            ? "The browser wasn't allowed to use audio inputs. Allow the microphone for this site (the icon in the address bar), then try again."
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "That input isn't available. Check the Scarlett is plugged in, then pick it from the list."
              : `Couldn't open the input: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    },
    [closeGraph, refreshDevices, update],
  );

  // If the microphone was allowed on an earlier visit, connect straight away.
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((p) => {
        if (!cancelled && p.state === "granted") void open();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      closeGraph();
    };
  }, [open, closeGraph]);

  // Re-list devices when something is plugged in or out.
  useEffect(() => {
    const onChange = () => void refreshDevices();
    navigator.mediaDevices?.addEventListener("devicechange", onChange);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", onChange);
  }, [refreshDevices]);

  // An AudioContext made without a click can start suspended; the next click starts it.
  useEffect(() => {
    if (!suspended) return;
    const resume = () => void graph.current?.ctx.resume();
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, [suspended]);

  // Meters: peak with a fall-off, and a peak-hold line that sits for a second and a half.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const shown: [number, number] = [0, 0];
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      for (const ch of [0, 1] as const) {
        const incoming = levels.current[ch];
        levels.current[ch] = 0;
        // Fall about 24 dB a second.
        shown[ch] = Math.max(incoming, shown[ch] * Math.pow(10, (-24 * dt) / 20));
        const hold = holds.current[ch];
        if (incoming >= hold.v || now - hold.t > 1500) {
          hold.v = incoming >= hold.v ? incoming : shown[ch];
          hold.t = now;
        }
        const fill = meterEls.current[ch];
        if (fill) fill.style.transform = `scaleX(${1 - meterPosition(shown[ch], FLOOR_DB)})`;
        const holdEl = holdEls.current[ch];
        if (holdEl) {
          const pos = meterPosition(hold.v, FLOOR_DB);
          holdEl.style.left = `${pos * 100}%`;
          holdEl.style.opacity = pos > 0.01 ? "1" : "0";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Recording clock.
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      const g = graph.current;
      if (g) setElapsed(g.ctx.currentTime - recordStart.current);
    }, 200);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Don't let a stray tab close throw away a take in progress.
  useEffect(() => {
    if (!isRecording) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isRecording]);

  const start = useCallback(async () => {
    const g = graph.current;
    if (!g || !settings.armed.some(Boolean)) return;
    await g.ctx.resume();
    chunks.current = [[], []];
    recordStart.current = g.ctx.currentTime;
    setElapsed(0);
    setClipped([false, false]);
    g.node.port.postMessage("start");
    setStatus("recording");
  }, [settings.armed]);

  const stop = useCallback(() => {
    const g = graph.current;
    if (!g) return;
    const { armed, bitDepth, split } = settings;
    const rate = g.ctx.sampleRate;
    finishTake.current = () => {
      finishTake.current = null;
      const [l, r] = [concatChunks(chunks.current[0]), concatChunks(chunks.current[1])];
      chunks.current = [[], []];
      const wav = (chs: Float32Array[]) => new Blob([encodeWav(chs, rate, bitDepth)], { type: "audio/wav" });
      const files: TakeFile[] = [];
      if (armed[0] && armed[1] && !split) files.push({ label: "Stereo", blob: wav([l, r]) });
      else {
        if (armed[0]) files.push({ label: "Input 1", blob: wav([l]) });
        if (armed[1]) files.push({ label: "Input 2", blob: wav([r]) });
      }
      const now = new Date();
      const take: Take = {
        id: crypto.randomUUID(),
        name: `${songTitle ? `${songTitle} · ` : ""}Take ${takeCount.current + 1} ${now.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`,
        createdAt: now.getTime(),
        durationSec: l.length / rate,
        sampleRate: rate,
        bitDepth,
        files,
        ...(songId ? { songId } : {}),
      };
      void saveTake(take);
      setTakes((prev) => [take, ...prev]);
      const into = folderRef.current;
      if (into?.ready) void saveToFolder(take, into.handle);
      // A folder that is picked but not allowed yet keeps the take for it.
      else if (!into && settings.autoSave) saveAsDownload(take);
      setLastTake(take.name);
      setStatus("ready");
    };
    g.node.port.postMessage("stop");
  }, [settings, songId, songTitle, saveToFolder, saveAsDownload]);

  // Space bar starts and stops, unless you're typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.closest("[role=listbox],[role=combobox],audio"))) return;
      e.preventDefault();
      // A focused button would also click on keyup.
      (document.activeElement as HTMLElement | null)?.blur();
      if (status === "recording") stop();
      else if (status === "ready") void start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, start, stop]);

  const renameTake = (id: string, name: string) => {
    const take = takes.find((t) => t.id === id);
    if (!take || take.name === name) return;
    const next = { ...take, name };
    void saveTake(next);
    setTakes((prev) => prev.map((t) => (t.id === id ? next : t)));
  };

  const removeTake = (take: Take) => {
    const kept = take.savedTo ? ` The files already saved in ${take.savedTo} stay there.` : "";
    if (!window.confirm(`Delete "${take.name}"? This can't be undone.${kept}`)) return;
    void deleteTake(take.id);
    setTakes((prev) => prev.filter((t) => t.id !== take.id));
  };

  const connected = status === "ready" || status === "recording";
  const noneArmed = !settings.armed.some(Boolean);

  // The click. Its tempo is the song's until it is changed here; after that
  // (and with no song) it is whatever was last set.
  const songTempo = songState?.status === "ready" ? songState.sheet.tempo : null;
  const [bpmTouched, setBpmTouched] = useState(false);
  const clickBpm = clampBpm(!bpmTouched && songTempo ? songTempo : settings.clickBpm);
  const setClickBpm = (next: number) => {
    setBpmTouched(true);
    update({ clickBpm: clampBpm(next) });
  };
  const [testingClick, setTestingClick] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);
  const clickLive = useRef({ bpm: clickBpm, volume: settings.clickVolume });
  useEffect(() => {
    clickLive.current = { bpm: clickBpm, volume: settings.clickVolume };
  }, [clickBpm, settings.clickVolume]);
  const clicking = (isRecording && settings.click) || (testingClick && !isRecording);
  useEffect(() => {
    if (!clicking) return;
    const stopClick = startClick(
      () => clickLive.current.bpm,
      () => clickLive.current.volume,
      (b) => setBeat(b.index % 4)
    );
    return () => {
      stopClick();
      setBeat(null);
    };
  }, [clicking]);

  return (
    <BentoPageLayout title='Recorder' hideTitle={!!songId} maxWidth='w-full'>
      {songId && songState && (
        <div className='shrink-0 pb-4'>
          <SongBar songId={songId} state={songState} />
        </div>
      )}
      {/* With a song, two columns on a wide screen: the controls on the left,
          the lyrics on the right for the whole page. Narrower, the lyrics come
          straight after the record button. */}
      <div
        className={
          songId
            ? "grid gap-4 pb-8 lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:grid-rows-1 lg:pb-0"
            : "grid gap-4 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        }
      >
        {/* The controls. On a wide screen they are one column that scrolls by
            itself beside the lyrics, so the page never scrolls around a
            scrolling panel; narrower, `contents` lets each card take its own
            place in the page's single column (record first, setup last). */}
        <div className={songId ? "contents lg:flex lg:min-h-0 lg:flex-col lg:gap-4 lg:overflow-y-auto lg:pr-1" : "contents"}>
        <div className={songId ? "order-4 lg:order-none" : "lg:col-start-1"}>
        <Bento title='Input'>
          {!connected && status !== "opening" ? (
            <div className='flex flex-col items-start gap-3'>
              <Text size='2' className='text-ink-muted'>
                Plug in the Scarlett, then connect. The browser will ask to use your microphone; that&apos;s how it reaches audio interfaces too.
              </Text>
              <Button data-track='recorder.connect-audio-interface' variant='primary' size='lg' onClick={() => void open()}>
                <Mic size={16} /> Connect audio interface
              </Button>
            </div>
          ) : (
            <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
              <Select.Root
                size='3'
                value={settings.deviceId && devices.some((d) => d.deviceId === settings.deviceId) ? settings.deviceId : undefined}
                onValueChange={(id) => {
                  update({ deviceId: id });
                  void open(id);
                }}
                disabled={isRecording || status === "opening"}
              >
                <Select.Trigger aria-label='Audio input' placeholder='Choose an input' className='w-full sm:flex-1 min-w-0' />
                <Select.Content position='popper'>
                  {devices.map((d, i) => (
                    <Select.Item key={d.deviceId} value={d.deviceId}>
                      {d.label || `Input ${i + 1}`}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
              <Text size='2' className='text-ink-muted tabular-nums shrink-0'>
                {status === "opening" ? "Connecting…" : `${sampleRate ? `${(sampleRate / 1000).toLocaleString()} kHz` : ""}${channels ? ` · ${channels === 1 ? "mono" : `${channels} channels`}` : ""}`}
              </Text>
            </div>
          )}
          {error && (
            <Callout.Root color='red' className='mt-3'>
              <Callout.Text>{error}</Callout.Text>
            </Callout.Root>
          )}
          {connected && channels === 1 && (
            <Callout.Root color='amber' className='mt-3'>
              <Callout.Text>This input is giving one channel, so Input 2 will be a copy of Input 1. If this is the Scarlett, pick its stereo entry (often “Analogue 1 + 2”) from the list.</Callout.Text>
            </Callout.Root>
          )}
          {connected && suspended && (
            <Text as='p' size='2' className='mt-3 text-ink-muted'>
              Click anywhere to start the meters.
            </Text>
          )}
        </Bento>

        </div>

        <div className={songId ? "order-5 lg:order-none" : "lg:col-start-1"}>
        <Bento title='Levels'>
          <div className='flex flex-col gap-4'>
            {([0, 1] as const).map((ch) => (
              <div key={ch} className='flex items-center gap-3'>
                <ToggleButton
                  data-track='recorder.arm-input'
                  pressed={settings.armed[ch]}
                  onClick={() => update({ armed: ch === 0 ? [!settings.armed[0], settings.armed[1]] : [settings.armed[0], !settings.armed[1]] })}
                  disabled={isRecording}
                  size='lg'
                  className='w-24 shrink-0'
                  title={settings.armed[ch] ? "Will record. Click to leave this input out." : "Won't record. Click to include this input."}
                >
                  Input {ch + 1}
                </ToggleButton>
                <div className={cn("relative flex-1 h-6 rounded-sm overflow-hidden bg-surface-sunken", !settings.armed[ch] && "opacity-40")}>
                  <div
                    className='absolute inset-0'
                    style={{
                      background:
                        "linear-gradient(to right, var(--color-success) 0%, var(--color-success) 80%, color-mix(in oklch, var(--color-success), var(--color-danger)) 90%, var(--color-danger) 100%)",
                    }}
                  />
                  <div
                    ref={(el) => {
                      meterEls.current[ch] = el;
                    }}
                    className='absolute inset-0 bg-surface-sunken origin-right'
                    style={{ transform: "scaleX(1)" }}
                  />
                  <div
                    ref={(el) => {
                      holdEls.current[ch] = el;
                    }}
                    className='absolute top-0 bottom-0 w-0.5 -ml-px bg-ink-primary opacity-0'
                  />
                  {TICKS.slice(0, -1).map((db) => (
                    <div key={db} className='absolute top-0 bottom-0 w-px bg-surface-base/60' style={{ left: `${(1 - db / FLOOR_DB) * 100}%` }} />
                  ))}
                </div>
                <button
                  data-track='recorder.clip'
                  type='button'
                  onClick={() => setClipped((c) => (ch === 0 ? [false, c[1]] : [c[0], false]))}
                  className={cn(
                    "w-14 h-8 shrink-0 rounded-sm text-xs font-bold tracking-wide transition-colors",
                    clipped[ch] ? "bg-danger text-ink-on-primary" : "bg-surface-sunken text-ink-muted",
                  )}
                  title={clipped[ch] ? "This input hit 0 dB. Turn its gain down. Click to reset." : "Lights if the input hits 0 dB"}
                >
                  CLIP
                </button>
              </div>
            ))}
            <div className='relative h-4 ml-[6.75rem] mr-[4.25rem] text-[11px] text-ink-muted tabular-nums'>
              {TICKS.map((db) => (
                <span key={db} className='absolute -translate-x-1/2' style={{ left: `${(1 - db / FLOOR_DB) * 100}%` }}>
                  {db}
                </span>
              ))}
            </div>
            <Text size='2' className='text-ink-muted'>
              Set levels with the gain knobs on the Scarlett: aim for peaks around −12 and never let CLIP light. To hear yourself, use the interface&apos;s Direct Monitor; this page doesn&apos;t play the inputs back.
            </Text>
          </div>
        </Bento>

        </div>

        <div className={songId ? "order-6 lg:order-none" : "lg:col-start-1"}>
        <Bento title='Effects'>
          <div className='flex flex-col gap-3' data-testid='effects'>
            {([1, 2] as const).map((input) => {
              const key = input === 1 ? "input1" : "input2";
              return (
                <div key={input} className='flex items-center gap-3'>
                  <Text size='2' className='w-16 shrink-0'>
                    Input {input}
                  </Text>
                  <Select.Root value={fx[key] || "none"} onValueChange={(v) => updateFx({ [key]: v === "none" ? "" : v })}>
                    <Select.Trigger aria-label={`Input ${input} effects`} className='flex-1 min-w-0' />
                    <Select.Content position='popper'>
                      <Select.Item value='none'>None (dry)</Select.Item>
                      {PRESET_OPTIONS.map((p) => (
                        <Select.Item key={p.key} value={p.key}>
                          {p.label}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select.Root>
                </div>
              );
            })}
            <Text size='2' className='text-ink-muted'>
              Takes record dry. Pick a chain for what&apos;s on each input (your guitar, your voice), then use Play with effects or Download mix on a take.
              These are the same presets as the desktop Recorder&apos;s editor.
            </Text>
          </div>
        </Bento>
        </div>

        <div className={songId ? "order-1 lg:order-none" : "lg:col-start-1"}>
        <Bento title='Record'>
          <div className='flex flex-col items-center gap-4 py-2'>
            {songId && !connected && status !== "opening" && (
              <Button data-track='recorder.connect-audio-interface-2' variant='primary' size='lg' onClick={() => void open()}>
                <Mic size={16} /> Connect audio interface
              </Button>
            )}
            <button
              data-track='recorder.record-toggle'
              type='button'
              onClick={() => (isRecording ? stop() : void start())}
              disabled={!connected || (noneArmed && !isRecording)}
              aria-label={isRecording ? "Stop recording" : "Start recording"}
              className={cn(
                "flex items-center justify-center w-24 h-24 rounded-full border-4 transition-colors",
                "border-danger disabled:opacity-40 disabled:cursor-not-allowed",
                isRecording ? "bg-danger" : "bg-transparent hover:bg-danger/10",
              )}
            >
              {isRecording ? <span className='w-8 h-8 rounded-sm bg-ink-on-primary' /> : <span className='w-12 h-12 rounded-full bg-danger' />}
            </button>
            <div className={cn("font-mono text-4xl tabular-nums", isRecording ? "text-danger" : "text-ink-muted")}>{formatDuration(elapsed)}</div>
            <Text size='2' className='text-ink-muted text-center'>
              {noneArmed
                ? "Turn on Input 1 or Input 2 to record."
                : isRecording
                  ? "Recording. Space or the button stops."
                  : `Space or the button starts. ${settings.armed[0] && settings.armed[1] ? (settings.split ? "Each input gets its own mono file." : "Input 1 goes left, Input 2 right, in one stereo file.") : `Input ${settings.armed[0] ? 1 : 2} records to a mono file.`}`}
            </Text>
            {songId && lastTake && !isRecording && (
              <div
                className='flex w-full flex-wrap items-center justify-center gap-3 rounded-md bg-surface-sunken px-4 py-3'
                role='status'
                data-testid='take-saved'
              >
                <Text size='2'>Saved &ldquo;{lastTake}&rdquo;.</Text>
                <Button asChild variant='primary' size='lg'>
                  <Link data-track='recorder.edit-song' href={`/music/songwriter/${songId}/edit`}>
                    <Pencil size={16} /> Edit song
                  </Link>
                </Button>
              </div>
            )}
          </div>
          <div className='flex flex-col gap-3 pt-4 mt-2 border-t border-line-subtle sm:flex-row sm:items-center sm:justify-between'>
            <Text as='label' size='2' className='flex items-center gap-2'>
              <Switch checked={settings.split} onCheckedChange={(split) => update({ split })} disabled={isRecording || !(settings.armed[0] && settings.armed[1])} />
              Separate file for each input
            </Text>
            <div className='flex items-center gap-2'>
              <Text size='2' className='text-ink-muted'>
                Format
              </Text>
              <Select.Root value={String(settings.bitDepth)} onValueChange={(v) => update({ bitDepth: Number(v) as BitDepth })} disabled={isRecording}>
                <Select.Trigger aria-label='Bit depth' />
                <Select.Content position='popper'>
                  {BIT_DEPTHS.map((b) => (
                    <Select.Item key={b.value} value={String(b.value)}>
                      WAV {b.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </div>
          </div>
          <div className='flex flex-wrap items-center gap-x-4 gap-y-3 pt-4 mt-4 border-t border-line-subtle' data-testid='click-track'>
            <Text as='label' size='2' className='flex items-center gap-2'>
              <Switch checked={settings.click} onCheckedChange={(click) => update({ click })} />
              Click track
            </Text>
            <div className='flex items-center gap-1' role='group' aria-label='Click tempo'>
              <Button data-track='recorder.slower' size='icon-lg' variant='secondary' onClick={() => setClickBpm(clickBpm - 1)} disabled={clickBpm <= MIN_BPM} aria-label='Slower'>
                <Minus size={16} />
              </Button>
              <TextField.Root
                type='number'
                inputMode='numeric'
                min={MIN_BPM}
                max={MAX_BPM}
                value={clickBpm}
                onChange={(e) => e.target.value && setClickBpm(Number(e.target.value))}
                aria-label='Beats per minute'
                className='w-20 text-center tabular-nums'
                size='3'
              />
              <Button data-track='recorder.faster' size='icon-lg' variant='secondary' onClick={() => setClickBpm(clickBpm + 1)} disabled={clickBpm >= MAX_BPM} aria-label='Faster'>
                <Plus size={16} />
              </Button>
              <Text size='2' className='ml-1 text-ink-muted'>
                BPM{!bpmTouched && songTempo ? " · from the song" : ""}
              </Text>
            </div>
            <label className='flex items-center gap-2 text-sm text-ink-muted'>
              Volume
              <input
                data-track='recorder.click-volume'
                type='range'
                min={0}
                max={1}
                step={0.05}
                value={settings.clickVolume}
                onChange={(e) => update({ clickVolume: Number(e.target.value) })}
                aria-label='Click volume'
                className='w-24 accent-[var(--ds-color-primary-solid)]'
              />
            </label>
            <div className='flex items-center gap-2 sm:ml-auto'>
              <span className='flex gap-1' aria-hidden>
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={cn("h-2.5 w-2.5 rounded-full", beat === i ? (i === 0 ? "bg-danger" : "bg-primary-solid") : "bg-surface-sunken")}
                  />
                ))}
              </span>
              <ToggleButton data-track='recorder.testing-click' pressed={testingClick && !isRecording} onClick={() => setTestingClick((t) => !t)} disabled={isRecording} size='lg'>
                {testingClick && !isRecording ? "Stop click" : "Test click"}
              </ToggleButton>
            </div>
            <Text size='1' className='w-full text-ink-muted'>
              Plays through your output while a take records, accenting beat one. Wear headphones, or the microphones will record it too.
            </Text>
          </div>
        </Bento>

        </div>

        {/* Without a song, takes get the right-hand column on a wide screen,
            as tall as the controls beside them and scrolling inside that. */}
        <div className={songId ? "order-3 lg:order-none" : "lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:h-0 lg:min-h-full"}>
        <Bento title={`Takes${takes.length ? ` (${takes.length})` : ""}`} fill={!songId} bodyClassName={songId ? undefined : "flex flex-col gap-3"}>
          {/* Where takes go on this computer. */}
          <div className={cn("flex flex-col gap-2", songId && "mb-3")} data-testid='takes-folder'>
            {!folder ? (
              <>
                <Text as='label' size='2' className='flex items-center gap-2' data-testid='auto-save'>
                  <Switch checked={settings.autoSave} onCheckedChange={(autoSave) => update({ autoSave })} />
                  Save each take as a WAV file
                </Text>
                <Text size='1' className='text-ink-muted'>
                  {settings.autoSave
                    ? "When a take finishes it is saved to your Downloads folder, or wherever this browser saves files."
                    : "Takes stay in this browser; download the ones you want."}
                  {canUseFolder && " Or pick a folder and each take is written straight into it."}
                </Text>
                {canUseFolder && (
                  <div>
                    <Button data-track='recorder.save-takes-to-a-folder' variant='secondary' onClick={() => void pickFolder()} data-testid='choose-folder'>
                      <FolderOpen size={16} /> Save takes to a folder
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className='flex flex-wrap items-center gap-2'>
                <Text size='2' className='min-w-0 flex-1 truncate text-ink-primary' data-testid='folder-name'>
                  <FolderOpen size={16} className='mr-1.5 inline align-text-bottom' aria-hidden />
                  {folder.ready ? "Saving takes to " : "Takes went to "}
                  <span className='font-semibold'>{folder.handle.name}</span>
                </Text>
                {!folder.ready && (
                  <Button data-track='recorder.allow-this-folder-again' variant='primary' onClick={() => void allowFolder()} data-testid='allow-folder'>
                    Allow this folder again
                  </Button>
                )}
                <Button data-track='recorder.change' variant='secondary' onClick={() => void pickFolder()}>
                  Change
                </Button>
                <Button data-track='recorder.stop' variant='ghost' onClick={stopUsingFolder}>
                  Stop
                </Button>
              </div>
            )}
            {folder && !folder.ready && !folderError && (
              <Text size='1' className='text-ink-muted'>
                The browser asks again each time the page is opened. Until you allow it, takes wait here and can be saved once you do.
              </Text>
            )}
            {folder?.ready && unsaved.length > 0 && (
              <div>
                <Button data-track='recorder.save-unsaved-to-folder' variant='secondary' size='sm' onClick={() => void saveAllToFolder()} data-testid='save-unsaved'>
                  <FolderOpen size={14} /> Save {unsaved.length === 1 ? "1 unsaved take" : `${unsaved.length} unsaved takes`} to {folder.handle.name}
                </Button>
              </div>
            )}
            {folderError && (
              <Text size='1' className='text-danger' role='alert'>
                {folderError}
              </Text>
            )}
          </div>
          {takes.length === 0 ? (
            <Text size='2' className='text-ink-muted'>
              Nothing recorded yet. Takes also stay here, in this browser, until you delete them.
            </Text>
          ) : (
            <ul className='flex flex-col divide-y divide-line-subtle'>
              {takes.map((take) => (
                <TakeRow
                  key={take.id}
                  take={take}
                  fx={fx}
                  onRename={(name) => renameTake(take.id, name)}
                  onDelete={() => removeTake(take)}
                  onSaveToFolder={folder?.ready ? () => void saveToFolder(take, folder.handle) : undefined}
                />
              ))}
            </ul>
          )}
        </Bento>
        </div>
        </div>

        {songState && (
          <div className='order-2 lg:order-none lg:min-h-0'>
            <LyricsPanel state={songState} songId={songId!} recording={isRecording} />
          </div>
        )}
        {/* Narrow screens scroll the page with the lyrics, which takes the
            record button out of view; this keeps a way to stop on screen. */}
        {songId && isRecording && (
          <button
            data-track='recorder.stop-2'
            type='button'
            onClick={stop}
            className='fixed bottom-[calc(1.5rem+var(--mode-bar-h,0px))] left-1/2 z-40 flex h-14 -translate-x-1/2 items-center gap-3 rounded-full bg-danger px-6 text-17 font-semibold text-ink-on-primary shadow-xl lg:hidden'
            data-testid='floating-stop'
          >
            <span className='h-4 w-4 rounded-sm bg-ink-on-primary' aria-hidden />
            Stop · <span className='font-mono tabular-nums'>{formatDuration(elapsed)}</span>
          </button>
        )}
      </div>
    </BentoPageLayout>
  );
}

function TakeRow({
  take,
  fx,
  onRename,
  onDelete,
  onSaveToFolder,
}: {
  take: Take;
  fx: FxSettings;
  onRename: (name: string) => void;
  onDelete: () => void;
  /** Write this take's files into the chosen folder; absent when there is none to write to. */
  onSaveToFolder?: () => void;
}) {
  const [name, setName] = useState(take.name);
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    const made = take.files.map((f) => URL.createObjectURL(f.blob));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs are made here so they can be revoked on unmount
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [take.files]);

  const commit = () => {
    const trimmed = name.trim();
    if (trimmed) onRename(trimmed);
    else setName(take.name);
  };

  const fileName = (f: TakeFile) => `${safeFileName(take.name)}${take.files.length > 1 ? ` - ${f.label}` : ""}.${takeFileExtension(f.blob)}`;
  const sketch = take.bitDepth === 0;

  return (
    <li className='flex flex-col gap-2 py-3 first:pt-0 last:pb-0'>
      <div className='flex items-center gap-2'>
        <TextField.Root
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          aria-label='Take name'
          className='flex-1 min-w-0'
        />
        <Button data-track='recorder.delete' size='icon' variant='danger' onClick={onDelete} aria-label={`Delete ${take.name}`}>
          <Trash2 size={16} />
        </Button>
      </div>
      <Text size='1' className='text-ink-muted tabular-nums'>
        {formatDuration(take.durationSec)} ·{" "}
        {sketch ? "Sketch from the home page" : `${take.bitDepth === 32 ? "32-bit float" : `${take.bitDepth}-bit`} · ${(take.sampleRate / 1000).toLocaleString()} kHz`} ·{" "}
        {new Date(take.createdAt).toLocaleString()}
      </Text>
      {take.savedTo ? (
        <Text size='1' className='text-ink-muted' data-testid='take-saved'>
          <Check size={14} className='mr-1 inline align-text-bottom' aria-hidden />
          {take.savedTo === "Downloads" ? "Saved to Downloads" : `Saved in ${take.savedTo}`}
        </Text>
      ) : (
        onSaveToFolder && (
          <div>
            <Button data-track='recorder.save-to-folder' variant='secondary' size='sm' onClick={onSaveToFolder}>
              <FolderOpen size={14} /> Save to folder
            </Button>
          </div>
        )
      )}
      {take.files.map((f, i) => (
        <div key={f.label} className='flex flex-col gap-2 sm:flex-row sm:items-center'>
          {take.files.length > 1 && (
            <Text size='2' className='w-16 shrink-0'>
              {f.label}
            </Text>
          )}
          <audio controls preload='metadata' src={urls[i]} className='w-full sm:flex-1 h-9' />
          <Button asChild variant='secondary'>
            <a data-track='recorder.a' href={urls[i]} download={fileName(f)}>
              <Download size={16} /> {take.files.length > 1 ? f.label : takeFileExtension(f.blob).toUpperCase()}
            </a>
          </Button>
        </div>
      ))}
      {!isDry(fx) && <TakeFx take={take} fx={fx} />}
    </li>
  );
}

/** Play a take through the chosen presets, or download it mixed with them. */
function TakeFx({ take, fx }: { take: Take; fx: FxSettings }) {
  const [playing, setPlaying] = useState<"loading" | "playing" | null>(null);
  const [rendering, setRendering] = useState(false);
  const [fxError, setFxError] = useState<string | null>(null);
  const playback = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => playback.current?.stop(), []);

  const togglePlay = async () => {
    if (playback.current) {
      playback.current.stop();
      return;
    }
    setFxError(null);
    setPlaying("loading");
    try {
      const { playWithEffects } = await import("./effectsGraph");
      const p = await playWithEffects(take, fx);
      playback.current = p;
      setPlaying("playing");
      await p.ended;
    } catch {
      setFxError("Couldn't play this take with effects.");
    } finally {
      playback.current = null;
      setPlaying(null);
    }
  };

  const downloadMix = async () => {
    setFxError(null);
    setRendering(true);
    try {
      const { renderWithEffects } = await import("./effectsGraph");
      const blob = await renderWithEffects(take, fx);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeFileName(take.name)} - Mix.wav`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setFxError("Couldn't render the mix.");
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className='flex flex-wrap items-center gap-2' data-testid='take-fx'>
      <Sparkles size={16} className='text-ink-muted' aria-hidden />
      <Button data-track='recorder.toggle-play' variant='secondary' onClick={() => void togglePlay()} disabled={playing === "loading"}>
        {playing === "loading" ? <Loader2 size={16} className='animate-spin' /> : playing ? <Square size={16} /> : <Play size={16} />}
        {playing === "playing" ? "Stop" : "Play with effects"}
      </Button>
      <Button data-track='recorder.download-mix' variant='secondary' onClick={() => void downloadMix()} disabled={rendering}>
        {rendering ? <Loader2 size={16} className='animate-spin' /> : <Download size={16} />} Download mix
      </Button>
      {fxError && (
        <Text size='2' className='text-danger'>
          {fxError}
        </Text>
      )}
    </div>
  );
}

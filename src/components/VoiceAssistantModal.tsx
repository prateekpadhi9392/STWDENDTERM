import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  formatINR,
  formatMonthLabel,
  getCurrentMonthISO,
  getDaysInMonth,
  getTodayISO,
} from '../types/expense';

export type VoiceStatus = 'idle' | 'listening' | 'processing' | 'speaking';

interface VoiceActionResult {
  type: 'none' | 'add_expense' | 'set_budget' | 'filter_category';
  date?: string;
  category?: string;
  amount?: number;
}

interface VoiceTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
  actionSummary?: string;
  audioBase64?: string | null;
}

interface VoiceAssistantModalProps {
  open: boolean;
  selectedMonth: string;
  monthExpenses: Expense[];
  previousMonthSpent: number;
  totalSpent: number;
  avgDailySpending: number;
  monthlyBudget: number | null;
  onClose: () => void;
  onAddExpense: (input: {
    date: string;
    category: ExpenseCategory;
    amount: number;
  }) => Promise<void>;
  onSaveBudget: (amount: number) => Promise<void>;
  onSelectCategoryFilter: (cat: ExpenseCategory | 'All') => void;
}

const VOICE_QUICK_COMMANDS = [
  'Log ₹180 for Food today',
  'How much did I spend this month?',
  'What is my safe daily budget?',
  'Set monthly budget to ₹15,000',
];

const BAR_COUNT = 28;
const IDLE_BARS = Array.from({ length: BAR_COUNT }, (_, i) => {
  const centerDist = Math.abs(i - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
  return 0.18 + (1 - centerDist) * 0.28;
});

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function VoiceAssistantModal({
  open,
  selectedMonth,
  monthExpenses,
  previousMonthSpent,
  totalSpent,
  avgDailySpending,
  monthlyBudget,
  onClose,
  onAddExpense,
  onSaveBudget,
  onSelectCategoryFilter,
}: VoiceAssistantModalProps) {
  const shouldReduceMotion = useReducedMotion();
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [textCommand, setTextCommand] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [bars, setBars] = useState<number[]>(IDLE_BARS);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);

  const daysInMonth = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);
  const isCurrentMonth = selectedMonth === getCurrentMonthISO();
  const todayDay = new Date().getDate();
  const remainingDays = isCurrentMonth
    ? Math.max(1, daysInMonth - todayDay + 1)
    : daysInMonth;
  const monthLabel = formatMonthLabel(selectedMonth);

  const categoryBreakdown = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => {
      const items = monthExpenses.filter((e) => e.category === cat);
      const total = items.reduce((s, e) => s + e.amount, 0);
      const sharePct = totalSpent > 0 ? (total / totalSpent) * 100 : 0;
      return {
        category: cat,
        total,
        count: items.length,
        sharePct,
      };
    });
  }, [monthExpenses, totalSpent]);

  const stopPlayback = useCallback(() => {
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      playbackAudioRef.current.src = '';
      playbackAudioRef.current = null;
    }
  }, []);

  const stopCaptureResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setBars(IDLE_BARS);
  }, []);

  useEffect(() => {
    if (!open) {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors on close
        }
      }
      stopCaptureResources();
      stopPlayback();
      setStatus('idle');
    }
  }, [open, stopCaptureResources, stopPlayback]);

  // Animate wave bars smoothly during processing / speaking when not live mic analyzing
  useEffect(() => {
    if (!open || (status !== 'processing' && status !== 'speaking')) {
      return;
    }
    if (shouldReduceMotion) {
      setBars(
        Array.from({ length: BAR_COUNT }, (_, i) =>
          0.32 + 0.25 * Math.sin((i / BAR_COUNT) * Math.PI),
        ),
      );
      return;
    }

    let frame = 0;
    let active = true;
    const tick = () => {
      if (!active) return;
      frame += 0.14;
      const amp = status === 'speaking' ? 0.52 : 0.26;
      setBars(
        Array.from({ length: BAR_COUNT }, (_, i) => {
          const env = Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
          const wave =
            Math.abs(Math.sin(frame + i * 0.45)) * 0.65 +
            Math.abs(Math.cos(frame * 0.7 - i * 0.3)) * 0.35;
          return Math.min(1, Math.max(0.14, 0.16 + env * amp * wave));
        }),
      );
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setBars(IDLE_BARS);
    };
  }, [open, status, shouldReduceMotion]);

  const playBase64Wav = useCallback(
    async (base64Audio: string) => {
      stopPlayback();
      try {
        const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
        playbackAudioRef.current = audio;
        setStatus('speaking');
        audio.onended = () => {
          setStatus('idle');
          playbackAudioRef.current = null;
        };
        audio.onerror = () => {
          setStatus('idle');
          playbackAudioRef.current = null;
        };
        await audio.play();
      } catch {
        setStatus('idle');
      }
    },
    [stopPlayback],
  );

  const executeParsedAction = useCallback(
    async (action: VoiceActionResult | undefined): Promise<string | undefined> => {
      if (!action || action.type === 'none') return undefined;

      if (
        action.type === 'add_expense' &&
        typeof action.amount === 'number' &&
        action.amount > 0 &&
        action.category &&
        EXPENSE_CATEGORIES.includes(action.category as ExpenseCategory)
      ) {
        const date =
          action.date && /^\d{4}-\d{2}-\d{2}$/.test(action.date)
            ? action.date
            : getTodayISO();
        await onAddExpense({
          date,
          category: action.category as ExpenseCategory,
          amount: action.amount,
        });
        return `Logged ${action.category} · ${formatINR(action.amount)} (${date})`;
      }

      if (
        action.type === 'set_budget' &&
        typeof action.amount === 'number' &&
        action.amount > 0
      ) {
        await onSaveBudget(action.amount);
        return `Monthly budget updated to ${formatINR(action.amount)}`;
      }

      if (action.type === 'filter_category' && action.category) {
        if (
          action.category === 'All' ||
          EXPENSE_CATEGORIES.includes(action.category as ExpenseCategory)
        ) {
          onSelectCategoryFilter(action.category as ExpenseCategory | 'All');
          return `Filtered ledger view to ${action.category}`;
        }
      }

      return undefined;
    },
    [onAddExpense, onSaveBudget, onSelectCategoryFilter],
  );

  const sendToVoiceAssistant = useCallback(
    async (payload: { audioBase64?: string; mimeType?: string; transcript?: string }) => {
      setErrorMsg('');
      setStatus('processing');

      const optimisticUserText = payload.transcript?.trim();
      if (optimisticUserText) {
        setTurns((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, role: 'user', text: optimisticUserText },
        ]);
      }

      try {
        const res = await fetch('/api/voice-assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            todayISO: getTodayISO(),
            speakReply: voiceEnabled,
            history: turns.slice(-4).map((t) => ({ role: t.role, text: t.text })),
            context: {
              monthLabel,
              totalSpent,
              previousMonthSpent,
              monthlyBudget,
              transactionCount: monthExpenses.length,
              avgDailySpending,
              remainingDays,
              categories: categoryBreakdown,
              recentExpenses: monthExpenses.slice(0, 10).map((e) => ({
                date: e.date,
                category: e.category,
                amount: e.amount,
              })),
            },
          }),
        });

        const data = (await res.json()) as {
          transcript?: string;
          reply?: string;
          action?: VoiceActionResult;
          audioBase64?: string | null;
          error?: string;
        };

        if (!res.ok || !data.reply) {
          throw new Error(data.error || 'Voice assistant could not process your request.');
        }

        const actionSummary = await executeParsedAction(data.action);

        setTurns((prev) => {
          const next = [...prev];
          if (!optimisticUserText && data.transcript) {
            next.push({
              id: `u-${Date.now()}`,
              role: 'user',
              text: data.transcript,
            });
          }
          next.push({
            id: `m-${Date.now() + 1}`,
            role: 'model',
            text: data.reply!,
            actionSummary,
            audioBase64: data.audioBase64 ?? null,
          });
          return next;
        });

        if (voiceEnabled && data.audioBase64) {
          await playBase64Wav(data.audioBase64);
        } else {
          setStatus('idle');
        }
      } catch (err) {
        setStatus('idle');
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to reach Gemini Voice Assistant.',
        );
      }
    },
    [
      voiceEnabled,
      turns,
      monthLabel,
      totalSpent,
      previousMonthSpent,
      monthlyBudget,
      monthExpenses,
      avgDailySpending,
      remainingDays,
      categoryBreakdown,
      executeParsedAction,
      playBase64Wav,
    ],
  );

  const startRecording = async () => {
    setErrorMsg('');
    stopPlayback();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setErrorMsg(
        'Microphone capture is not supported in this browser. Type a command or tap a quick prompt below.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        stopCaptureResources();

        if (blob.size < 300) {
          setStatus('idle');
          setErrorMsg('Recording was too short. Hold or speak for at least a second.');
          return;
        }

        try {
          const audioBase64 = await blobToBase64(blob);
          await sendToVoiceAssistant({ audioBase64, mimeType });
        } catch (encErr) {
          setStatus('idle');
          setErrorMsg(
            encErr instanceof Error ? encErr.message : 'Could not process audio.',
          );
        }
      };

      // Live Web Audio AnalyserNode for real-time reactive waveform graphic
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (AudioCtx && !shouldReduceMotion) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateWave = () => {
          if (!audioContextRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const nextBars = Array.from({ length: BAR_COUNT }, (_, idx) => {
            const binIdx = Math.min(
              dataArray.length - 1,
              Math.floor((idx / BAR_COUNT) * (dataArray.length * 0.75)),
            );
            const norm = dataArray[binIdx] / 255;
            return Math.min(1, Math.max(0.14, 0.14 + norm * 0.86));
          });
          setBars(nextBars);
          rafRef.current = requestAnimationFrame(updateWave);
        };
        rafRef.current = requestAnimationFrame(updateWave);
      }

      mediaRecorderRef.current = recorder;
      recorder.start();
      setStatus('listening');
    } catch {
      stopCaptureResources();
      setStatus('idle');
      setErrorMsg(
        'Microphone access was denied. You can still type commands or tap any voice preset below.',
      );
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === 'recording'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSubmitTextCommand = (e: FormEvent) => {
    e.preventDefault();
    const clean = textCommand.trim();
    if (!clean || status === 'processing') return;
    setTextCommand('');
    void sendToVoiceAssistant({ transcript: clean });
  };

  const statusLabel =
    status === 'listening'
      ? 'Listening to your voice… tap Stop when done'
      : status === 'processing'
      ? 'Transcribing & checking your ledger…'
      : status === 'speaking'
      ? 'Speaking response with Gemini Voice'
      : 'Tap the microphone to log expenses or ask about your ₹ budget';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#29262A]/55 backdrop-blur-[3px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-assistant-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-[#FAF8F4] border border-[#C6A66B]/45 rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Top Burgundy Studio Header + Emblem Graphic */}
            <div className="relative bg-gradient-to-br from-[#641D32] via-[#4F1627] to-[#3A111D] text-[#FAF8F4] px-6 py-5 border-b border-[#C6A66B]/30">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-[#C6A66B]/60 bg-[#2A0B14] shrink-0">
                    {!emblemFailed ? (
                      <img
                        src="/src/assets/images/voice_assistant_emblem_1794981406468.jpg"
                        alt="Campus Fin acoustic compass emblem"
                        referrerPolicy="no-referrer"
                        onError={() => setEmblemFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#C6A66B]">
                        <Mic className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="voice-assistant-title"
                      className="font-display text-lg font-bold tracking-tight text-[#FAF8F4]"
                    >
                      CAMPUS FIN · Voice Assistant
                    </h2>
                    <p className="text-xs text-[#FAF8F4]/75 truncate">
                      {monthLabel} · Hands-free expense logging &amp; spoken guidance
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (voiceEnabled) stopPlayback();
                      setVoiceEnabled((v) => !v);
                    }}
                    aria-label={voiceEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/18 border border-white/15 rounded-xl transition-colors"
                  >
                    {voiceEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#C6A66B]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-[#FAF8F4]/60" />
                    )}
                    <span className="hidden sm:inline">
                      {voiceEnabled ? 'Voice On' : 'Muted'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close voice assistant"
                    className="p-2 text-[#FAF8F4]/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Acoustic Waveform & Microphone Stage */}
              <div className="mt-5 flex flex-col items-center">
                <div className="relative w-full h-20 flex items-center justify-center gap-1.5 px-4">
                  {bars.map((val, idx) => (
                    <div
                      key={idx}
                      className={`w-1.5 rounded-full transition-all duration-75 ${
                        status === 'listening'
                          ? 'bg-[#C6A66B]'
                          : status === 'speaking'
                          ? 'bg-[#A6B3A1]'
                          : status === 'processing'
                          ? 'bg-[#E5C88B]/80'
                          : 'bg-white/30'
                      }`}
                      style={{ height: `${Math.round(val * 64)}px` }}
                    />
                  ))}
                </div>

                <div className="mt-3 flex items-center gap-3">
                  {status === 'listening' ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#29262A] bg-[#C6A66B] hover:bg-[#D7B980] rounded-2xl shadow-md transition-colors"
                    >
                      <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Stop &amp; Send</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      disabled={status === 'processing'}
                      className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#29262A] bg-[#FAF8F4] hover:bg-[#EFE9DE] disabled:opacity-60 rounded-2xl shadow-md transition-colors"
                    >
                      {status === 'processing' ? (
                        <MicOff className="w-4 h-4 text-[#641D32]" aria-hidden="true" />
                      ) : (
                        <Mic className="w-4 h-4 text-[#641D32]" aria-hidden="true" />
                      )}
                      <span>
                        {status === 'processing'
                          ? 'Processing Voice...'
                          : status === 'speaking'
                          ? 'Interrupt & Speak'
                          : 'Tap to Speak'}
                      </span>
                    </button>
                  )}

                  {status === 'speaking' && (
                    <button
                      type="button"
                      onClick={() => {
                        stopPlayback();
                        setStatus('idle');
                      }}
                      className="px-4 py-3 text-xs font-semibold text-[#FAF8F4] bg-white/12 hover:bg-white/20 border border-white/15 rounded-2xl transition-colors"
                    >
                      Stop Audio
                    </button>
                  )}
                </div>

                <p className="mt-2.5 text-xs text-[#FAF8F4]/80 text-center">
                  {statusLabel}
                </p>
              </div>
            </div>

            {/* Body: Quick Voice Presets, Transcript Thread & Input */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {/* Quick Commands */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B646D] mb-2">
                  Try Saying or Tap a Command
                </p>
                <div className="flex flex-wrap gap-2">
                  {VOICE_QUICK_COMMANDS.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      disabled={status === 'processing' || status === 'listening'}
                      onClick={() => void sendToVoiceAssistant({ transcript: cmd })}
                      className="px-3 py-1.5 text-xs font-medium text-[#641D32] bg-white hover:bg-[#641D32]/8 border border-[#E6E1D8] hover:border-[#C6A66B] rounded-xl transition-colors disabled:opacity-50"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                >
                  {errorMsg}
                </p>
              )}

              {/* Conversation Log */}
              {turns.length > 0 && (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                        turn.role === 'user'
                          ? 'bg-[#641D32] text-[#FAF8F4] ml-auto max-w-md'
                          : 'bg-white border border-[#E6E1D8] text-[#29262A] max-w-lg'
                      }`}
                    >
                      <p>{turn.text}</p>
                      {turn.actionSummary && (
                        <div className="mt-2 pt-2 border-t border-[#E6E1D8] flex items-center gap-1.5 text-xs font-semibold text-[#4B5B47]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{turn.actionSummary}</span>
                        </div>
                      )}
                      {turn.role === 'model' && turn.audioBase64 && (
                        <button
                          type="button"
                          onClick={() => void playBase64Wav(turn.audioBase64!)}
                          className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#641D32] hover:underline"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Replay Voice</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Typed Command Fallback */}
              <form onSubmit={handleSubmitTextCommand} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={textCommand}
                  onChange={(e) => setTextCommand(e.target.value)}
                  maxLength={500}
                  placeholder="Or type a voice command (e.g., Log ₹140 for Books today)..."
                  aria-label="Type a command for voice assistant"
                  className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#E6E1D8] rounded-xl text-[#29262A] placeholder:text-[#A39B9F] focus:outline-none focus:ring-2 focus:ring-[#641D32]/15 focus:border-[#641D32]"
                />
                <button
                  type="submit"
                  disabled={status === 'processing' || status === 'listening' || !textCommand.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] disabled:opacity-55 rounded-xl transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

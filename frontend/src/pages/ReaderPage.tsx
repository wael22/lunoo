import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  Calculator,
  Camera,
  CameraOff,
  ChevronLeft,
  EyeOff,
  Focus,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Paintbrush,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Scissors,
  Search,
  Shield,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trophy,
  Type,
  Volume2,
  Zap,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useGamificationStore } from '@/store/useGamificationStore';
import { useReaderStore } from '@/store/useReaderStore';
import { lessonsService } from '@/services/lessons.service';
import { sessionsService } from '@/services/sessions.service';
import { geminiService } from '@/services/gemini.service';
import { settingsService } from '@/services/settings.service';
import {
  cleanWord,
  computeSimilarity,
  enrichArabicTypography,
  parseSentenceWords,
  resolveLessonImageUrl,
  splitSentences,
  splitSyllables,
  stripPunctuation,
} from '@/utils/reading';
import { useFaceMonitor } from '@/features/camera/useFaceMonitor';
import { CameraCalibrationModal } from '@/features/camera/CameraCalibrationModal';
import { ReadingTimer } from '@/features/timer/ReadingTimer';
import { Mascot } from '@/components/common/Mascot';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

type ReaderTab = 'read' | 'coach' | 'detective' | 'echo' | 'comprehension' | 'math';

const ToggleSwitch: React.FC<{ checked: boolean; onChange: () => void }> = ({ checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onChange}
    className={`relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
      checked ? 'bg-[#2A46E6]' : 'bg-[#D1D5DB]'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
        checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
      }`}
    />
  </button>
);

const TAB_CONFIG: { id: ReaderTab; icon: React.ElementType; color: string }[] = [
  { id: 'read', icon: BookOpen, color: '#2A46E6' },
  { id: 'coach', icon: Mic, color: '#6B5BFF' },
  { id: 'detective', icon: Search, color: '#FF8E7A' },
  { id: 'echo', icon: Music, color: '#E84393' },
  { id: 'comprehension', icon: Sparkles, color: '#00B894' },
  { id: 'math', icon: Calculator, color: '#6B5BFF' },
];

const THEME_CLASSES = {
  light: 'bg-white text-[#1D2445] border-[#E6E1D6]',
  sepia: 'bg-[#FBF5E6] text-[#4A3B28] border-[#E6D7B9]',
  dark: 'bg-[#1F2133] text-[#EEF2FF] border-[#383A59]',
  custom: 'bg-[#EEF2FF] text-[#1D2445] border-[#3B6CFF]',
};

export const ReaderPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const studentName = user?.nom_enfant || 'Enfant';

  const { activeSkin, coins, combo, addCoins, addXp, setCombo, syncToServer } = useGamificationStore();
  const {
    customLesson,
    readingLang,
    theme,
    fontSize,
    letterSpacing,
    lineHeight,
    speed,
    dyslexicFont,
    syllabicMode,
    alternatingColors,
    rulerEnabled,
    tunnelEnabled,
    hidePunctuation,
    focusMode,
    paintMode,
    voiceControl,
    setReadingLang,
    setTheme,
    setFontSize,
    setLetterSpacing,
    setLineHeight,
    setSpeed,
    toggle,
  } = useReaderStore();

  const { data: lessons = [] } = useQuery({
    queryKey: ['lessons', 'all'],
    queryFn: () => lessonsService.getLessons('all'),
  });

  const allLessons = useMemo(
    () => (customLesson ? [customLesson, ...lessons] : lessons),
    [customLesson, lessons]
  );

  const [selectedIdx, setSelectedIdx] = useState(0);
  useEffect(() => {
    const paramId = Number(searchParams.get('lesson'));
    if (paramId && allLessons.length > 0) {
      const idx = allLessons.findIndex((l) => l.id === paramId);
      if (idx >= 0) setSelectedIdx(idx);
    }
  }, [searchParams, allLessons]);

  const currentLesson = allLessons[selectedIdx];

  // Auto-detect language from lesson content
  useEffect(() => {
    if (currentLesson) {
      const isAr = /[؀-ۿ]/.test(currentLesson.titre || currentLesson.texte);
      setReadingLang(isAr ? 'ar' : 'fr');
    }
  }, [currentLesson, setReadingLang]);

  const sentences = useMemo(
    () => (currentLesson ? splitSentences(currentLesson.texte) : []),
    [currentLesson]
  );

  const [activeTab, setActiveTab] = useState<ReaderTab>('read');
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [activeWordKey, setActiveWordKey] = useState<string | null>(null);
  const [revealedWords, setRevealedWords] = useState<Record<string, boolean>>({});
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [statusText, setStatusText] = useState(() => t('reader.statusReady'));

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const karaokeTimerRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const heatmapRef = useRef<Record<string, number>>({});
  const isSequenceRef = useRef(false);

  // Ruler / tunnel position
  const [rulerY, setRulerY] = useState(200);
  const [rulerX, setRulerX] = useState(0.5);
  const [rulerPinned, setRulerPinned] = useState(false);

  // Paint mode (interactive word hiding)
  const [paintedWords, setPaintedWords] = useState<Record<string, boolean>>({});
  const isPaintingRef = useRef(false);

  // Coach mode
  const [coachIdx, setCoachIdx] = useState(0);
  const [coachPhase, setCoachPhase] = useState<'idle' | 'ai_speaking' | 'child_turn' | 'feedback'>('idle');
  const [coachFeedback, setCoachFeedback] = useState('');
  const [coachSuccess, setCoachSuccess] = useState(false);

  // Voice control
  const voiceRecRef = useRef<{ stop: () => void } | null>(null);

  // Combo tracking
  const lastDistractionTimeRef = useRef(Date.now());
  const comboTimerRef = useRef<number | null>(null);

  // Camera & Calibration
  const [blinkPct, setBlinkPct] = useState(50);
  const [distTol, setDistTol] = useState(20);
  const [calibOpen, setCalibOpen] = useState(false);
  const calibShownRef = useRef(false);

  useEffect(() => {
    settingsService.getSettings(studentName).then((cfg) => {
      setBlinkPct(cfg.yeux || 50);
      setDistTol(cfg.dist || 20);
    }).catch(() => {});
  }, [studentName]);

  // Auto-open calibration popup on first load
  useEffect(() => {
    if (!calibShownRef.current) {
      calibShownRef.current = true;
      setCalibOpen(true);
    }
  }, []);

  const pauseAudio = useCallback(() => {
    audioRef.current?.pause();
    window.speechSynthesis?.pause();
    setIsPaused(true);
  }, []);

  const resumeAudio = useCallback(() => {
    audioRef.current?.play().catch(() => {});
    window.speechSynthesis?.resume();
    setIsPaused(false);
  }, []);

  const { videoRef, streamRef, metrics, startCamera, stopCamera, resetCounters } = useFaceMonitor({
    blinkThreshold: blinkPct / 100,
    distTolerance: distTol,
    isReadingActive: isPlayingAll && !isPaused,
    onDistractionPause: pauseAudio,
    onDistractionResume: resumeAudio,
  });

  // Auto-start AI Guardian camera when model is ready
  useEffect(() => {
    if (metrics.isLoaded && !metrics.cameraActive && !metrics.cameraError) {
      startCamera();
    }
  }, [metrics.isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live smart slowdown & Guardian IA event logging
  const lastGuardianLogRef = useRef<Record<string, number>>({});
  const logGuardian = useCallback(
    (event_type: 'distraction' | 'too_close' | 'fatigue' | 'slowdown' | 'blink_spike', details = '') => {
      if (!user) return;
      const now = Date.now();
      if (now - (lastGuardianLogRef.current[event_type] || 0) < 15_000) return;
      lastGuardianLogRef.current[event_type] = now;
      sessionsService.logGuardianEvent({ nom_eleve: studentName, event_type, details }).catch(() => {});
    },
    [user, studentName]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = metrics.isFrowning ? Math.max(0.7, Number((speed * 0.8).toFixed(2))) : speed;
    }
    if (metrics.isFrowning && isPlayingAll) logGuardian('slowdown', '0.8x');
  }, [metrics.isFrowning, speed, isPlayingAll, logGuardian]);

  useEffect(() => {
    if (metrics.isTooClose) logGuardian('too_close');
  }, [metrics.isTooClose, logGuardian]);

  useEffect(() => {
    if (metrics.isFatigued) logGuardian('fatigue');
  }, [metrics.isFatigued, logGuardian]);

  useEffect(() => {
    if (metrics.isBlinkSpike) logGuardian('blink_spike');
  }, [metrics.isBlinkSpike, logGuardian]);

  useEffect(() => {
    if (metrics.distractions > 0) logGuardian('distraction', String(metrics.distractions));
  }, [metrics.distractions, logGuardian]);

  // Bilan modal
  const [timerResetKey, setTimerResetKey] = useState(0);
  const [bilanOpen, setBilanOpen] = useState(false);
  const [bilanData, setBilanData] = useState<{
    time: number;
    blinks: number;
    distractions: number;
    aiMessage: string;
  } | null>(null);

  // --- COMBO TRACKING ---
  useEffect(() => {
    if (!isPlayingAll || isPaused) {
      if (comboTimerRef.current) clearInterval(comboTimerRef.current);
      return;
    }
    comboTimerRef.current = window.setInterval(() => {
      const elapsed = (Date.now() - lastDistractionTimeRef.current) / 1000;
      const newCombo = Math.min(5, Math.floor(elapsed / 10));
      setCombo(newCombo);
    }, 2000);
    return () => {
      if (comboTimerRef.current) clearInterval(comboTimerRef.current);
    };
  }, [isPlayingAll, isPaused, setCombo]);

  useEffect(() => {
    if (metrics.distractions > 0) {
      lastDistractionTimeRef.current = Date.now();
      setCombo(0);
    }
  }, [metrics.distractions, setCombo]);

  // --- VOICE CONTROL ---
  const startVoiceControl = useCallback(() => {
    const W = window as unknown as {
      webkitSpeechRecognition?: new () => SpeechRecognition;
      SpeechRecognition?: new () => SpeechRecognition;
    };
    const SR = W.webkitSpeechRecognition || W.SpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = true;
    rec.lang = readingLang === 'ar' ? 'ar-SA' : 'fr-FR';
    rec.onresult = (e: SpeechRecognitionEvent) => {
      const cmd = e.results[e.results.length - 1][0].transcript.trim().toLowerCase();
      const has = (words: string[]) => words.some((w) => cmd.includes(w));
      if (has(['اقرا', 'أقرا', 'ابدأ', 'lis', 'commence', 'play'])) {
        handlePlayAllRef.current?.();
      } else if (has(['توقف', 'stop', 'arrête'])) {
        stopAllAudioRef.current?.();
      } else if (has(['pause', 'انتظر'])) {
        pauseAudio();
      }
    };
    rec.onend = () => {
      if (voiceControl) {
        try { rec.start(); } catch { /* ignore */ }
      }
    };
    rec.start();
    voiceRecRef.current = rec;
  }, [readingLang, voiceControl, pauseAudio]);

  const stopVoiceControl = useCallback(() => {
    voiceRecRef.current?.stop();
    voiceRecRef.current = null;
  }, []);

  useEffect(() => {
    if (voiceControl) startVoiceControl();
    else stopVoiceControl();
    return stopVoiceControl;
  }, [voiceControl, startVoiceControl, stopVoiceControl]);

  // Refs for voice control callbacks
  const handlePlayAllRef = useRef<(() => void) | null>(null);
  const stopAllAudioRef = useRef<(() => void) | null>(null);

  const stopAllAudio = useCallback(() => {
    isSequenceRef.current = false;
    setIsPlayingAll(false);
    setIsPaused(false);
    setActiveSentenceIdx(null);
    setActiveWordKey(null);
    setStatusText(t('reader.statusReady'));
    if (karaokeTimerRef.current) clearInterval(karaokeTimerRef.current);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    window.speechSynthesis?.cancel();
  }, [t]);

  const finishSession = useCallback(async () => {
    stopAllAudio();
    setTimerResetKey((k) => k + 1);
    const duration = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000));
    if (duration < 5) return;
    const heatmapJson = JSON.stringify(heatmapRef.current);
    addXp(Math.max(10, Math.floor(duration / 2)));
    await syncToServer();

    if (user && currentLesson) {
      sessionsService.saveSession({
        nom: studentName,
        matricule: '',
        titre: currentLesson.titre,
        time: duration,
        blinks: metrics.blinks,
        dist: metrics.distractions,
        heatmap: heatmapJson,
      }).catch(() => {});
    }

    confetti({ particleCount: 120, spread: 80 });
    setBilanData({
      time: duration,
      blinks: metrics.blinks,
      distractions: metrics.distractions,
      aiMessage: t('app.loading'),
    });
    setBilanOpen(true);

    try {
      const res = await geminiService.generateBilan({
        nom: studentName,
        time: duration,
        blinks: metrics.blinks,
        dist: metrics.distractions,
        heatmap: heatmapJson,
        coins,
      });
      setBilanData((prev) => (prev ? { ...prev, aiMessage: res.message } : prev));
    } catch {
      setBilanData((prev) => (prev ? { ...prev, aiMessage: t('reader.bilanFallback') } : prev));
    }
  }, [stopAllAudio, addXp, syncToServer, user, currentLesson, studentName, metrics.blinks, metrics.distractions, t, coins]);

  const playSentence = useCallback(
    async (idx: number) => {
      if (idx >= sentences.length) {
        stopAllAudio();
        return;
      }

      const rawSentence = sentences[idx];
      const tokens = parseSentenceWords(rawSentence);
      const cleanSentence = tokens.map((tk) => tk.clean).join(' ');
      if (!cleanSentence) return;

      setActiveSentenceIdx(idx);
      setStatusText(t('app.loading'));
      if (karaokeTimerRef.current) clearInterval(karaokeTimerRef.current);

      const startKaraoke = (durationSec: number) => {
        const stepMs = Math.max(200, ((durationSec / Math.max(1, tokens.length)) * 1000) / speed);
        let wordIdx = 0;
        setActiveWordKey(`${idx}-0`);
        karaokeTimerRef.current = window.setInterval(() => {
          wordIdx++;
          if (wordIdx < tokens.length) {
            setActiveWordKey(`${idx}-${wordIdx}`);
          } else if (karaokeTimerRef.current) {
            clearInterval(karaokeTimerRef.current);
          }
        }, stepMs);
      };

      const sentenceStartTime = Date.now();
      const MIN_SENTENCE_MS = 2000;

      const onSentenceDone = () => {
        if (karaokeTimerRef.current) clearInterval(karaokeTimerRef.current);
        addCoins(1);
        const elapsed = Date.now() - sentenceStartTime;
        const advance = () => {
          if (isSequenceRef.current) {
            playSentence(idx + 1);
          } else {
            setActiveSentenceIdx(null);
            setActiveWordKey(null);
            setStatusText(t('reader.statusReady'));
          }
        };
        if (elapsed < MIN_SENTENCE_MS && isSequenceRef.current) {
          setTimeout(advance, MIN_SENTENCE_MS - elapsed);
        } else {
          advance();
        }
      };

      try {
        const b64 = await lessonsService.getTtsAudio(cleanSentence, readingLang);
        if (b64 && b64 !== 'ERREUR') {
          const audio = new Audio(`data:audio/mp3;base64,${b64}`);
          audioRef.current = audio;
          audio.playbackRate = metrics.isFrowning ? Math.max(0.7, speed - 0.2) : speed;
          audio.onloadedmetadata = () => {
            setStatusText(t('reader.statusReading'));
            startKaraoke(audio.duration || tokens.length * 0.5);
            audio.play().catch(() => {});
          };
          audio.onended = onSentenceDone;
          audio.onerror = onSentenceDone;
          return;
        }
      } catch {
        // Fallback to Web Speech API
      }

      const utt = new SpeechSynthesisUtterance(cleanSentence);
      utt.lang = readingLang === 'fr' ? 'fr-FR' : 'ar-SA';
      utt.rate = speed;
      utt.onstart = () => {
        setStatusText(t('reader.statusReading'));
        startKaraoke(tokens.length * 0.45);
      };
      utt.onend = onSentenceDone;
      utt.onerror = onSentenceDone;
      window.speechSynthesis.speak(utt);
    },
    [sentences, readingLang, speed, metrics.isFrowning, addCoins, stopAllAudio, t]
  );

  const handlePlayAll = () => {
    if (sentences.length === 0) return;
    stopAllAudio();
    sessionStartRef.current = Date.now();
    lastDistractionTimeRef.current = Date.now();
    heatmapRef.current = {};
    resetCounters();
    setCombo(0);
    isSequenceRef.current = true;
    setIsPlayingAll(true);
    playSentence(0);
  };

  // Keep refs in sync for voice control
  handlePlayAllRef.current = handlePlayAll;
  stopAllAudioRef.current = stopAllAudio;

  const handleWordClick = async (word: string, key: string, isHidden: boolean) => {
    if (isHidden && !revealedWords[key]) {
      setRevealedWords((prev) => ({ ...prev, [key]: true }));
      addCoins(2);
    }
    const cleaned = cleanWord(word);
    heatmapRef.current[cleaned] = (heatmapRef.current[cleaned] || 0) + 1;
    if (user && currentLesson) {
      sessionsService.saveDifficultWord({
        nom: studentName,
        matricule: '',
        mot: cleaned,
        titre_lecon: currentLesson.titre,
      }).catch(() => {});
    }
    try {
      const b64 = await lessonsService.getTtsAudio(cleaned, readingLang);
      if (b64 && b64 !== 'ERREUR') {
        const audio = new Audio(`data:audio/mp3;base64,${b64}`);
        audio.playbackRate = speed;
        audio.play().catch(() => {});
        return;
      }
    } catch {
      // Fallback
    }
    const utt = new SpeechSynthesisUtterance(cleaned);
    utt.lang = readingLang === 'fr' ? 'fr-FR' : 'ar-SA';
    window.speechSynthesis.speak(utt);
  };

  // Detective mode state
  const [detectiveTargets, setDetectiveTargets] = useState<Record<string, string>>({});
  const [detectiveInputs, setDetectiveInputs] = useState<Record<string, string>>({});
  const [detectiveSolved, setDetectiveSolved] = useState<Record<string, boolean>>({});

  const initDetective = () => {
    const targets: Record<string, string> = {};
    sentences.forEach((s, sIdx) => {
      parseSentenceWords(s).forEach((tok, wIdx) => {
        if (tok.clean.length > 2 && Math.random() < 0.25) {
          targets[`${sIdx}-${wIdx}`] = tok.clean;
        }
      });
    });
    setDetectiveTargets(targets);
    setDetectiveInputs({});
    setDetectiveSolved({});
    setActiveTab('detective');
  };

  // Echo mode state
  const [echoFeedback, setEchoFeedback] = useState('');
  const handleEchoSpeak = (targetSentence: string) => {
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => { lang: string; onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; start: () => void };
      SpeechRecognition?: new () => { lang: string; onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; start: () => void };
    };
    const SR = w.webkitSpeechRecognition || w.SpeechRecognition;
    if (!SR) {
      setEchoFeedback(t('reader.echoNoSpeech'));
      return;
    }
    const rec = new SR();
    rec.lang = readingLang === 'ar' ? 'ar-SA' : 'fr-FR';
    setEchoFeedback(t('reader.echoListening'));
    let gotResult = false;
    rec.onresult = (ev) => {
      gotResult = true;
      const spoken = ev.results[0][0].transcript;
      const score = computeSimilarity(spoken, targetSentence);
      if (score >= 40) {
        addCoins(5);
        confetti({ particleCount: 50, spread: 50 });
        setEchoFeedback(t('reader.echoBravo', { score }));
      } else {
        setEchoFeedback(t('reader.echoAlmost', { score, spoken }));
      }
    };
    rec.onerror = () => {
      setEchoFeedback(t('reader.echoError', 'Erreur micro. Réessaie.'));
    };
    rec.onend = () => {
      if (!gotResult) setEchoFeedback(t('reader.echoNoResult', 'Pas de voix détectée. Réessaie.'));
    };
    rec.start();
  };

  // Comprehension state
  const [compAnswer, setCompAnswer] = useState('');
  const [compResult, setCompResult] = useState<{ correct: boolean; message: string } | null>(null);
  const [compLoading, setCompLoading] = useState(false);

  const handleEvaluateComprehension = async (answerText: string) => {
    if (!currentLesson || !answerText.trim()) return;
    setCompLoading(true);
    try {
      const res = await geminiService.evaluateAnswer(
        currentLesson.texte,
        currentLesson.q_question,
        answerText,
        currentLesson.q_reponse
      );
      setCompResult(res);
      if (res.correct) {
        addCoins(20);
        confetti({ particleCount: 100, spread: 70 });
      }
    } finally {
      setCompLoading(false);
    }
  };

  // --- COACH MODE ---
  const startCoachSentence = useCallback(
    async (idx: number) => {
      if (idx >= sentences.length) {
        setCoachPhase('idle');
        setCoachFeedback(t('reader.coachDone'));
        addCoins(20);
        confetti({ particleCount: 100, spread: 70 });
        return;
      }
      setCoachIdx(idx);
      setCoachPhase('ai_speaking');
      setCoachFeedback('');

      const rawSentence = sentences[idx];
      const tokens = parseSentenceWords(rawSentence);
      const cleanSentence = tokens.map((tk) => tk.clean).join(' ');

      try {
        const b64 = await lessonsService.getTtsAudio(cleanSentence, readingLang);
        if (b64 && b64 !== 'ERREUR') {
          const audio = new Audio(`data:audio/mp3;base64,${b64}`);
          audioRef.current = audio;
          audio.playbackRate = speed;
          audio.onended = () => {
            setCoachPhase('child_turn');
            setCoachFeedback(t('reader.coachYourTurn'));
          };
          audio.play().catch(() => {});
          return;
        }
      } catch { /* fallback */ }

      const utt = new SpeechSynthesisUtterance(cleanSentence);
      utt.lang = readingLang === 'fr' ? 'fr-FR' : 'ar-SA';
      utt.rate = speed;
      utt.onend = () => {
        setCoachPhase('child_turn');
        setCoachFeedback(t('reader.coachYourTurn'));
      };
      window.speechSynthesis.speak(utt);
    },
    [sentences, readingLang, speed, addCoins, t]
  );

  const handleCoachListen = useCallback(
    (sentenceIdx: number) => {
      const W = window as unknown as {
        webkitSpeechRecognition?: new () => SpeechRecognition;
        SpeechRecognition?: new () => SpeechRecognition;
      };
      const SR = W.webkitSpeechRecognition || W.SpeechRecognition;
      if (!SR) {
        setCoachFeedback(t('reader.coachNoSpeech'));
        return;
      }
      const rec = new SR();
      rec.lang = readingLang === 'ar' ? 'ar-SA' : 'fr-FR';
      setCoachFeedback(t('reader.coachListening'));
      setCoachPhase('child_turn');
      rec.onresult = (ev: SpeechRecognitionEvent) => {
        const spoken = ev.results[0][0].transcript;
        const target = parseSentenceWords(sentences[sentenceIdx]).map((tk) => tk.clean).join(' ');
        const score = computeSimilarity(spoken, target);
        setCoachPhase('feedback');
        if (score >= 40) {
          addCoins(10);
          confetti({ particleCount: 50, spread: 50 });
          setCoachSuccess(true);
          setCoachFeedback(t('reader.coachExcellent', { score, spoken }));
          setTimeout(() => startCoachSentence(sentenceIdx + 1), 2000);
        } else {
          setCoachSuccess(false);
          setCoachFeedback(t('reader.coachAlmost', { score, spoken }));
        }
      };
      rec.onerror = () => {
        setCoachFeedback(t('reader.coachMicError'));
        setCoachPhase('child_turn');
      };
      rec.start();
    },
    [readingLang, sentences, addCoins, startCoachSentence, t]
  );

  // Math state
  const [mathProblem, setMathProblem] = useState(() => {
    const a = 6;
    const b = 3;
    return { a, b, op: '+', ans: a + b, choices: [9, 7, 11] };
  });
  const [mathMsg, setMathMsg] = useState('');

  const nextMath = () => {
    const a = Math.floor(Math.random() * 10) + 2;
    const b = Math.floor(Math.random() * 9) + 1;
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    const op = Math.random() > 0.5 ? '+' : '-';
    const ans = op === '+' ? hi + lo : hi - lo;
    const wrong1 = ans + 2;
    const wrong2 = Math.max(0, ans - 1);
    const choices = [ans, wrong1, wrong2].sort(() => Math.random() - 0.5);
    setMathProblem({ a: hi, b: lo, op, ans, choices });
    setMathMsg('');
  };

  const lessonImage = currentLesson ? resolveLessonImageUrl(currentLesson.image_url) : '';
  const isArabicText = currentLesson ? /[\u0600-\u06FF]/.test(currentLesson.texte) : readingLang === 'ar';

  const dyslexiaTools = [
    { key: 'dyslexicFont', label: t('reader.tools.dyslexicFont'), Icon: Type },
    { key: 'syllabicMode', label: t('reader.tools.syllables'), Icon: Scissors },
    { key: 'alternatingColors', label: t('reader.tools.colors'), Icon: Palette },
    { key: 'rulerEnabled', label: t('reader.tools.ruler'), Icon: Ruler },
    { key: 'tunnelEnabled', label: t('reader.tools.tunnel'), Icon: Focus },
    { key: 'hidePunctuation', label: t('reader.tools.punctuation'), Icon: EyeOff },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Alerts from MediaPipe */}
      {metrics.isTooClose && (
        <div className="p-3 rounded-2xl bg-[#FFEDE9] border border-[#FF8E7A] text-[#8f2e2e] font-bold text-center text-sm">
          {t('reader.camera.tooClose')}
        </div>
      )}
      {metrics.isFatigued && (
        <div className="p-3 rounded-2xl bg-[#FFF5D6] border border-[#FFC629] text-[#7a5811] font-bold text-center text-sm">
          {t('reader.camera.fatigue')}
        </div>
      )}
      {isPaused && metrics.isDistracted && (
        <div className="p-3 rounded-2xl bg-[#FFEDE9] border border-[#FF8E7A] text-[#8f2e2e] font-bold text-center text-sm">
          {t('reader.camera.distracted')}
        </div>
      )}

      {/* ═══════ TOP BAR ═══════ */}
      <div className="bg-white border border-[#E6E1D6] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="h-9 w-9 flex items-center justify-center rounded-xl hover:bg-[#EEF2FF] transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 text-[#5D6485]" />
          </button>

          <div className="flex items-center gap-2">
            <select
              aria-label={t('reader.selectLesson')}
              value={selectedIdx}
              onChange={(e) => {
                stopAllAudio();
                setSelectedIdx(Number(e.target.value));
                setRevealedWords({});
              }}
              className="h-9 px-3 rounded-xl border border-[#E6E1D6] bg-white font-bold text-sm max-w-[260px] text-[#1D2445]"
            >
              {allLessons.map((l, idx) => (
                <option key={l.id} value={idx}>
                  {l.titre}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setReadingLang(readingLang === 'ar' ? 'fr' : 'ar')}
              className="h-9 px-3 rounded-xl border border-[#E6E1D6] text-xs font-bold text-[#5D6485] hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              {readingLang === 'ar' ? 'AR' : 'FR'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ReadingTimer onComplete={() => finishSession()} resetKey={timerResetKey} />

          {isPlayingAll && (
            <button
              type="button"
              onClick={isPaused ? resumeAudio : pauseAudio}
              className="h-9 w-9 flex items-center justify-center rounded-xl border border-[#E6E1D6] hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              {isPaused ? <Play className="w-4 h-4 text-[#2A46E6]" /> : <Pause className="w-4 h-4 text-[#5D6485]" />}
            </button>
          )}

          {combo > 0 && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFEDE9] text-sm font-bold text-[#FF8E7A]">
              <span>x{combo}</span>
            </div>
          )}

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF2FF] text-sm font-bold text-[#2A46E6]">
            <Zap className="w-3.5 h-3.5" />
            <span>+{useGamificationStore.getState().xp} XP</span>
          </div>

          <button
            type="button"
            onClick={finishSession}
            className="h-9 px-4 flex items-center gap-2 rounded-xl bg-[#2A46E6] text-white text-sm font-bold hover:bg-[#1D3AD4] transition cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            {t('reader.endSession')}
          </button>
        </div>
      </div>

      {/* ═══════ MODE TABS ═══════ */}
      <div className="flex flex-wrap gap-2">
        {TAB_CONFIG.map(({ id, icon: TabIcon, color }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => (id === 'detective' ? initDetective() : setActiveTab(id))}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                isActive
                  ? 'bg-[#2A46E6] text-white border-[#2A46E6]'
                  : 'bg-white text-[#1D2445] border-[#E6E1D6] hover:border-[#3B6CFF]'
              }`}
            >
              <TabIcon className="w-4 h-4" style={isActive ? undefined : { color }} />
              {t(`reader.modes.${id}`)}
            </button>
          );
        })}
      </div>

      {/* ═══════ MAIN GRID ═══════ */}
      <div className={`grid grid-cols-1 ${focusMode ? '' : 'lg:grid-cols-12'} gap-6`}>
        {/* ── LEFT: Reading Surface + Audio Controls ── */}
        <section className={focusMode ? '' : 'lg:col-span-8'}>
          <Card className={`p-6 sm:p-8 relative overflow-hidden border ${THEME_CLASSES[theme]}`}>
            {lessonImage && activeTab === 'read' && (
              <div className="mb-6 flex justify-center">
                <img
                  src={lessonImage}
                  alt={currentLesson?.titre}
                  className="max-h-56 rounded-2xl border border-[#E6E1D6] object-contain"
                />
              </div>
            )}

            {/* TAB: READING & DETECTIVE */}
            {(activeTab === 'read' || activeTab === 'detective') && (
              <div
                dir={isArabicText ? 'rtl' : 'ltr'}
                onMouseMove={(e) => {
                  if ((rulerEnabled || tunnelEnabled) && !rulerPinned) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setRulerY(e.clientY - rect.top);
                    setRulerX((e.clientX - rect.left) / rect.width);
                  }
                }}
                onTouchMove={(e) => {
                  if ((rulerEnabled || tunnelEnabled) && !rulerPinned && e.touches[0]) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setRulerY(e.touches[0].clientY - rect.top);
                    setRulerX((e.touches[0].clientX - rect.left) / rect.width);
                  }
                }}
                onMouseUp={() => { isPaintingRef.current = false; }}
                onClick={(e) => {
                  if (rulerEnabled || tunnelEnabled) {
                    if (tunnelEnabled && !rulerEnabled) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setRulerY(e.clientY - rect.top);
                      setRulerX((e.clientX - rect.left) / rect.width);
                    }
                    setRulerPinned((p) => !p);
                  }
                }}
                className={`relative select-text ${dyslexicFont ? 'font-dyslexic' : isArabicText ? 'font-arabic' : ''} ${
                  metrics.isTooClose ? 'blur-[2px]' : ''
                }`}
                style={{
                  fontSize: `${fontSize}px`,
                  letterSpacing: `${letterSpacing}px`,
                  lineHeight,
                }}
              >
                {rulerEnabled && (
                  <div
                    className="pointer-events-none absolute inset-x-0 h-12 bg-[#FFC629]/25 border-y-2 border-[#FFC629] transition-all duration-75"
                    style={{ top: `${Math.max(0, rulerY - 24)}px` }}
                  />
                )}

                {tunnelEnabled && (
                  <div
                    className="pointer-events-none absolute inset-0 transition-[background] duration-75"
                    style={{
                      background: `radial-gradient(circle 160px at ${rulerX * 100}% ${rulerY}px, transparent 60%, rgba(41,41,67,0.55) 100%)`,
                    }}
                  />
                )}

                {sentences.map((sentence, sIdx) => {
                  const isSentenceActive = activeSentenceIdx === sIdx;
                  const tokens = parseSentenceWords(sentence);
                  return (
                    <span
                      key={sIdx}
                      onClick={(e) => {
                        if (activeTab === 'read' && !paintMode) {
                          e.stopPropagation();
                          stopAllAudio();
                          playSentence(sIdx);
                        }
                      }}
                      className={`inline rounded-xl px-1 transition cursor-pointer ${
                        isSentenceActive ? 'bg-[#2A46E6]/15 ring-2 ring-[#2A46E6]/30' : ''
                      }`}
                    >
                      {tokens.map((tok, wIdx) => {
                        const key = `${sIdx}-${wIdx}`;
                        const displayWord = hidePunctuation ? stripPunctuation(tok.clean) : tok.clean;
                        const isWordActive = activeWordKey === key;
                        const isPainted = paintedWords[key];

                        if (activeTab === 'detective' && detectiveTargets[key]) {
                          const solved = detectiveSolved[key];
                          return (
                            <input
                              key={key}
                              type="text"
                              disabled={solved}
                              value={detectiveInputs[key] || ''}
                              placeholder="?"
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDetectiveInputs((prev) => ({ ...prev, [key]: val }));
                                if (val.trim().toLowerCase() === detectiveTargets[key].toLowerCase()) {
                                  setDetectiveSolved((prev) => ({ ...prev, [key]: true }));
                                  addCoins(5);
                                  confetti({ particleCount: 40, spread: 50 });
                                }
                              }}
                              className={`inline-block w-28 mx-1 px-2 py-0.5 text-center rounded-xl border-2 text-base font-bold ${
                                solved
                                  ? 'border-[#BDEAC7] bg-[#E9F9ED] text-[#1f6b56]'
                                  : 'border-[#2A46E6] bg-white text-[#1D2445]'
                              }`}
                            />
                          );
                        }

                        if (paintMode) {
                          return (
                            <span
                              key={key}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                isPaintingRef.current = true;
                                setPaintedWords((prev) => ({ ...prev, [key]: !prev[key] }));
                              }}
                              onMouseEnter={() => {
                                if (isPaintingRef.current) {
                                  setPaintedWords((prev) => ({ ...prev, [key]: !prev[key] }));
                                }
                              }}
                              className={`inline-block mx-1 px-1 rounded-lg cursor-pointer select-none ${
                                isPainted ? 'paint-word-hidden' : 'hover:bg-[#FFC629]/30'
                              }`}
                            >
                              {displayWord}
                            </span>
                          );
                        }

                        if ((tok.isHidden && !revealedWords[key]) || (isPainted && !revealedWords[key])) {
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleWordClick(tok.clean, key, true);
                              }}
                              className="inline-flex items-center px-3 mx-1 rounded-xl bg-[#1D2445] text-transparent hover:bg-[#2A46E6] transition cursor-pointer"
                            >
                              {displayWord}
                            </button>
                          );
                        }

                        const colorClass = alternatingColors
                          ? wIdx % 2 === 0
                            ? 'text-[#2A46E6]'
                            : 'text-[#1f6b56]'
                          : '';

                        const renderWord = () => {
                          if (syllabicMode) {
                            return splitSyllables(displayWord).map((syl, syIdx) => (
                              <span
                                key={syIdx}
                                className={syIdx % 2 === 0 ? 'text-[#2A46E6]' : 'text-[#d96b6b]'}
                              >
                                {syl}
                              </span>
                            ));
                          }
                          if (isArabicText && !alternatingColors) {
                            return enrichArabicTypography(displayWord).map((seg, si) => (
                              <span
                                key={si}
                                className={
                                  seg.type === 'article'
                                    ? 'typo-article'
                                    : seg.type === 'vowel'
                                      ? 'typo-vowel'
                                      : seg.type === 'shadda'
                                        ? 'typo-shadda'
                                        : ''
                                }
                              >
                                {seg.text}
                              </span>
                            ));
                          }
                          return displayWord;
                        };

                        return (
                          <span
                            key={key}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleWordClick(tok.clean, key, tok.isHidden);
                            }}
                            className={`inline-block mx-1 px-1 rounded-lg transition hover:bg-[#FFC629]/30 ${colorClass} ${
                              isWordActive ? 'bg-[#FFC629]/60 scale-105 font-bold' : ''
                            }`}
                          >
                            {renderWord()}
                          </span>
                        );
                      })}{' '}
                    </span>
                  );
                })}
              </div>
            )}

            {/* TAB: COACH MODE */}
            {activeTab === 'coach' && (
              <div className="space-y-5 py-4">
                <div className="text-center space-y-2">
                  <div className="text-4xl">🤖</div>
                  <h3 className="font-display text-xl font-bold text-[#2A46E6]">
                    {t('reader.coachTitle')}
                  </h3>
                  <p className="text-sm text-[#5D6485]">
                    {t('reader.coachSubtitle')}
                  </p>
                </div>

                {coachFeedback && (
                  <div
                    className={`p-4 rounded-2xl text-center font-bold text-sm ${
                      coachPhase === 'feedback' && coachSuccess
                        ? 'bg-[#E9F9ED] text-[#1f6b56]'
                        : coachPhase === 'feedback'
                          ? 'bg-[#FFF5D6] text-[#7a5811]'
                          : 'bg-[#EEF2FF] text-[#2A46E6]'
                    }`}
                  >
                    {coachFeedback}
                  </div>
                )}

                <div className="space-y-3" dir={isArabicText ? 'rtl' : 'ltr'}>
                  {sentences.map((s, idx) => {
                    const isActive = coachIdx === idx && coachPhase !== 'idle';
                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-2xl border transition ${
                          isActive
                            ? 'border-[#2A46E6] bg-[#EEF2FF] ring-2 ring-[#2A46E6]/30'
                            : 'border-[#E6E1D6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <span className={`text-lg font-semibold ${isActive ? 'text-[#2A46E6]' : ''}`}>
                            {s}
                          </span>
                          <div className="flex gap-2 shrink-0">
                            {coachPhase === 'child_turn' && coachIdx === idx && (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleCoachListen(idx)}
                              >
                                <Mic className="w-4 h-4" />
                                {t('reader.coachSpeak')}
                              </Button>
                            )}
                          </div>
                        </div>
                        {coachPhase === 'ai_speaking' && coachIdx === idx && (
                          <Badge tone="primary" className="mt-2">{t('reader.coachAiSpeaking')}</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-center gap-3">
                  {coachPhase === 'idle' && (
                    <Button
                      variant="primary"
                      onClick={() => {
                        setCoachIdx(0);
                        startCoachSentence(0);
                      }}
                    >
                      <Play className="w-4 h-4" />
                      {t('reader.coachStart')}
                    </Button>
                  )}
                  {coachPhase !== 'idle' && (
                    <Button
                      variant="danger"
                      onClick={() => {
                        setCoachPhase('idle');
                        setCoachFeedback('');
                        audioRef.current?.pause();
                        window.speechSynthesis?.cancel();
                      }}
                    >
                      <Square className="w-4 h-4" />
                      {t('reader.coachStop')}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* TAB: ECHO MODE */}
            {activeTab === 'echo' && (
              <div className="space-y-4">
                <p className="text-sm text-[#5D6485]">
                  {t('reader.echoHint')}
                </p>
                {echoFeedback && <Badge tone="primary">{echoFeedback}</Badge>}
                <div className="space-y-3" dir={isArabicText ? 'rtl' : 'ltr'}>
                  {sentences.map((s, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-[#E6E1D6] flex items-center justify-between gap-4"
                    >
                      <span className="text-lg font-semibold">{s}</span>
                      <div className="flex gap-2 shrink-0">
                        <Button size="sm" variant="outline" onClick={() => playSentence(idx)}>
                          <Volume2 className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="primary" onClick={() => handleEchoSpeak(s)}>
                          <Mic className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: COMPREHENSION */}
            {activeTab === 'comprehension' && (
              <div className="space-y-5 max-w-xl mx-auto text-center py-4">
                <Sparkles className="w-10 h-10 text-[#2A46E6] mx-auto" />
                <h3 className="font-display text-xl font-bold">
                  {currentLesson?.q_question || t('reader.compNoQuestion')}
                </h3>
                {currentLesson?.q_question && (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={compAnswer}
                        onChange={(e) => setCompAnswer(e.target.value)}
                        placeholder={t('reader.compPlaceholder')}
                        className="flex-1 h-11 px-4 rounded-xl border border-[#E6E1D6] bg-white text-[#1D2445]"
                      />
                      <Button
                        onClick={() => handleEvaluateComprehension(compAnswer)}
                        disabled={compLoading}
                      >
                        {compLoading ? t('app.loading') : t('reader.compCheck')}
                      </Button>
                    </div>
                    {compResult && (
                      <div
                        className={`p-4 rounded-2xl font-bold ${
                          compResult.correct
                            ? 'bg-[#E9F9ED] text-[#1f6b56]'
                            : 'bg-[#FFF5D6] text-[#7a5811]'
                        }`}
                      >
                        {compResult.message}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB: MATH */}
            {activeTab === 'math' && (
              <div className="space-y-6 text-center py-6">
                <div className="font-display text-4xl font-extrabold text-[#2A46E6]">
                  {mathProblem.a} {mathProblem.op} {mathProblem.b} = ?
                </div>
                <div className="flex justify-center gap-4">
                  {mathProblem.choices.map((c, idx) => (
                    <Button
                      key={idx}
                      size="lg"
                      variant="secondary"
                      onClick={() => {
                        if (c === mathProblem.ans) {
                          addCoins(3);
                          confetti({ particleCount: 50, spread: 50 });
                          setMathMsg(t('reader.mathCorrect'));
                          setTimeout(nextMath, 1000);
                        } else {
                          setMathMsg(t('reader.mathRetry'));
                        }
                      }}
                    >
                      {c}
                    </Button>
                  ))}
                </div>
                {mathMsg && <p className="font-bold text-lg">{mathMsg}</p>}
              </div>
            )}

            {/* Hint for read mode */}
            {activeTab === 'read' && (
              <div className="mt-6 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EEF2FF] text-xs text-[#5D6485]">
                <Volume2 className="w-4 h-4 text-[#2A46E6] shrink-0" />
                {t('reader.hintClickWord')}
              </div>
            )}
          </Card>

          {/* ── Bottom Audio Controls ── */}
          <div className="flex items-center justify-center gap-3 py-4">
            <button
              type="button"
              onClick={() => { stopAllAudio(); if (sentences.length > 0) handlePlayAll(); }}
              className="h-10 w-10 flex items-center justify-center rounded-full bg-white border border-[#E6E1D6] hover:bg-[#EEF2FF] transition cursor-pointer"
              title="Restart"
            >
              <RotateCcw className="w-4 h-4 text-[#5D6485]" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeSentenceIdx !== null && activeSentenceIdx > 0) {
                  stopAllAudio();
                  playSentence(activeSentenceIdx - 1);
                }
              }}
              className="h-10 w-10 flex items-center justify-center rounded-full bg-white border border-[#E6E1D6] hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              <SkipBack className="w-4 h-4 text-[#5D6485]" />
            </button>

            {!isPlayingAll ? (
              <button
                type="button"
                onClick={handlePlayAll}
                className="h-12 w-12 flex items-center justify-center rounded-full bg-[#2A46E6] hover:bg-[#1D3AD4] transition cursor-pointer shadow-lg"
              >
                <Play className="w-5 h-5 text-white ml-0.5" />
              </button>
            ) : isPaused ? (
              <button
                type="button"
                onClick={resumeAudio}
                className="h-12 w-12 flex items-center justify-center rounded-full bg-[#2A46E6] hover:bg-[#1D3AD4] transition cursor-pointer shadow-lg"
              >
                <Play className="w-5 h-5 text-white ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseAudio}
                className="h-12 w-12 flex items-center justify-center rounded-full bg-[#FFC629] hover:bg-[#f0b800] transition cursor-pointer shadow-lg"
              >
                <Pause className="w-5 h-5 text-[#1D2445]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeSentenceIdx !== null && activeSentenceIdx < sentences.length - 1) {
                  stopAllAudio();
                  playSentence(activeSentenceIdx + 1);
                }
              }}
              className="h-10 w-10 flex items-center justify-center rounded-full bg-white border border-[#E6E1D6] hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              <SkipForward className="w-4 h-4 text-[#5D6485]" />
            </button>

            <button
              type="button"
              onClick={() => toggle('voiceControl')}
              className={`h-10 w-10 flex items-center justify-center rounded-full border transition cursor-pointer ${
                voiceControl
                  ? 'bg-[#2A46E6] border-[#2A46E6] text-white'
                  : 'bg-white border-[#E6E1D6] text-[#5D6485] hover:bg-[#EEF2FF]'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const steps = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
                const idx = steps.findIndex((s) => Math.abs(s - speed) < 0.01);
                setSpeed(steps[(idx + 1) % steps.length]);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E6E1D6] text-xs font-bold text-[#5D6485] hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t('reader.speed')} {speed % 0.5 === 0 ? speed.toFixed(1) : speed.toFixed(2)}x
            </button>
          </div>
        </section>

        {/* ── EXIT FOCUS MODE BUTTON ── */}
        {focusMode && (
          <button
            onClick={() => toggle('focusMode')}
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#2A46E6] text-white shadow-lg hover:bg-[#1D35C4] transition-all cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            <span className="text-sm font-bold">{t('reader.tools.exitFocus')}</span>
          </button>
        )}

        {/* ── RIGHT SIDEBAR ── */}
        {!focusMode && (
          <aside className="lg:col-span-4 space-y-4">
            {/* Dyslexia Tools — Toggle Switches */}
            <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-1">
              <h3 className="font-display font-bold text-sm text-[#1D2445] mb-3">
                {t('reader.toolsTitle')}
              </h3>
              {dyslexiaTools.map(({ key, label, Icon }) => {
                const active = useReaderStore.getState()[key as keyof ReturnType<typeof useReaderStore.getState>];
                return (
                  <div key={key} className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-[#5D6485]" />
                      <span className="text-sm font-medium text-[#1D2445]">{label}</span>
                    </div>
                    <ToggleSwitch checked={!!active} onChange={() => toggle(key as any)} />
                  </div>
                );
              })}
            </div>

            {/* Display Settings */}
            <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-4">
              <h3 className="font-display font-bold text-sm text-[#1D2445]">
                {t('reader.displayTitle')}
              </h3>

              <div className="grid grid-cols-4 gap-1.5">
                {(['light', 'sepia', 'dark', 'custom'] as const).map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => setTheme(th)}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                      theme === th
                        ? 'border-[#2A46E6] bg-[#1D2445] text-white'
                        : 'border-[#E6E1D6] bg-white text-[#1D2445] hover:bg-[#EEF2FF]'
                    }`}
                  >
                    {t(`reader.themes.${th}`)}
                  </button>
                ))}
              </div>

              <div className="space-y-3 text-xs font-semibold text-[#5D6485]">
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>{t('reader.fontSize')}</span>
                    <span className="text-[#2A46E6]">{fontSize} px</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={64}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-[#2A46E6]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>{t('reader.letterSpacing')}</span>
                    <span className="text-[#2A46E6]">+{letterSpacing}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    value={letterSpacing}
                    onChange={(e) => setLetterSpacing(Number(e.target.value))}
                    className="w-full accent-[#2A46E6]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>{t('reader.lineHeight')}</span>
                    <span className="text-[#2A46E6]">{lineHeight.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.4}
                    max={3.0}
                    step={0.1}
                    value={lineHeight}
                    onChange={(e) => setLineHeight(Number(e.target.value))}
                    className="w-full accent-[#2A46E6]"
                  />
                </label>
              </div>
            </div>

            {/* Paint & Voice & Focus buttons */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  toggle('paintMode');
                  if (paintMode) setPaintedWords({});
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl border transition cursor-pointer ${
                  paintMode
                    ? 'bg-[#FFF5D6] border-[#FFC629] text-[#7a5811]'
                    : 'bg-white border-[#E6E1D6] text-[#1D2445] hover:bg-[#EEF2FF]'
                }`}
              >
                <Paintbrush className="w-4 h-4" />
                <span className="text-sm font-semibold">{t('reader.paintLabel')}</span>
              </button>

              <button
                type="button"
                onClick={() => toggle('voiceControl')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl border transition cursor-pointer ${
                  voiceControl
                    ? 'bg-[#E9F9ED] border-[#BDEAC7] text-[#1f6b56]'
                    : 'bg-white border-[#E6E1D6] text-[#1D2445] hover:bg-[#EEF2FF]'
                }`}
              >
                {voiceControl ? <Mic className="w-4 h-4 voice-pulse" /> : <MicOff className="w-4 h-4" />}
                <span className="text-sm font-semibold">{t('reader.voiceLabel')}</span>
              </button>
            </div>

            {/* AI Guardian Card */}
            <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-[#2A46E6] to-[#6B5BFF] p-4 text-white space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#FFC629]" />
                  <span className="font-bold text-sm">AI Guardian</span>
                </div>
                {metrics.cameraActive && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#BDEAC7]" />
                    {t('reader.camera.enable')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/15 rounded-xl py-2 px-1">
                  <div className="font-bold text-lg">{metrics.blinks}</div>
                  <div className="text-[10px] opacity-80">{t('reader.bilan.blinks')}</div>
                </div>
                <div className="bg-white/15 rounded-xl py-2 px-1">
                  <div className="font-bold text-lg">{metrics.isTooClose ? '!' : '✓'}</div>
                  <div className="text-[10px] opacity-80">{t('reader.goodPosture')}</div>
                </div>
                <div className="bg-white/15 rounded-xl py-2 px-1">
                  <div className="font-bold text-lg">{metrics.distractions}</div>
                  <div className="text-[10px] opacity-80">{t('reader.bilan.distractions')}</div>
                </div>
              </div>

              <p className="text-[10px] opacity-60">{t('reader.disclaimer')}</p>

              <button
                type="button"
                onClick={() => (metrics.cameraActive ? stopCamera() : startCamera())}
                className="w-full py-2 rounded-xl bg-white/20 hover:bg-white/30 transition text-sm font-bold cursor-pointer"
              >
                {metrics.cameraActive ? t('reader.camera.disable') : t('reader.camera.enable')}
              </button>

              <button
                type="button"
                onClick={() => setCalibOpen(true)}
                className="w-full py-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {t('reader.camera.calibrate')}
              </button>
              <div className={`rounded-xl overflow-hidden ${metrics.cameraActive ? '' : 'hidden'}`}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full rounded-xl scale-x-[-1]"
                />
              </div>
              {!metrics.isLoaded && !metrics.cameraActive && (
                <p className="text-[10px] opacity-60 text-center">{t('reader.camera.loading')}</p>
              )}
              {metrics.cameraError && (
                <p className="text-[10px] text-red-200 mt-1">{t('reader.camera.unavailable')}</p>
              )}
            </div>

            {/* Focus Mode toggle */}
            <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white border border-[#E6E1D6]">
              <div className="flex items-center gap-2.5">
                {focusMode ? <Minimize2 className="w-4 h-4 text-[#2A46E6]" /> : <Maximize2 className="w-4 h-4 text-[#5D6485]" />}
                <span className="text-sm font-semibold text-[#1D2445]">{t('reader.tools.focusMode')}</span>
              </div>
              <ToggleSwitch checked={focusMode} onChange={() => toggle('focusMode')} />
            </div>
          </aside>
        )}
      </div>

      {/* Calibration Modal */}
      <CameraCalibrationModal
        open={calibOpen}
        onClose={() => setCalibOpen(false)}
        blinkThresholdPct={blinkPct}
        distTolerance={distTol}
        liveBlinkScore={metrics.liveBlinkScore}
        liveDistScore={metrics.liveDistScore}
        onChangeBlink={setBlinkPct}
        onChangeDist={setDistTol}
        onSave={() => {
          settingsService.saveSettings(studentName, blinkPct, distTol).catch(() => {});
        }}
        streamRef={streamRef}
        cameraActive={metrics.cameraActive}
      />

      {/* Session Bilan Modal */}
      <Modal open={bilanOpen} onClose={() => setBilanOpen(false)} title={t('reader.bilan.title')}>
        {bilanData && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-[#EEF2FF]">
                <div className="text-xs text-[#5D6485]">{t('reader.bilan.duration')}</div>
                <div className="font-bold text-lg">{bilanData.time}s</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#E9F9ED]">
                <div className="text-xs text-[#5D6485]">{t('reader.bilan.blinks')}</div>
                <div className="font-bold text-lg">{bilanData.blinks}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#FFF5D6]">
                <div className="text-xs text-[#5D6485]">{t('reader.bilan.distractions')}</div>
                <div className="font-bold text-lg">{bilanData.distractions}</div>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-[#EEF2FF] text-[#1D2445] text-sm font-semibold">
              🤖 {t('reader.bilan.aiFeedback')}: {bilanData.aiMessage}
            </div>
            <Button className="w-full" onClick={() => setBilanOpen(false)}>
              {t('app.close')}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};

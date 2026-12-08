import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const PRESETS = [5, 10, 15, 20, 30];

interface ReadingTimerProps {
  onComplete?: (elapsedSeconds: number) => void;
  resetKey?: number;
}

export const ReadingTimer: React.FC<ReadingTimerProps> = ({ onComplete, resetKey }) => {
  const { t } = useTranslation();
  const [selectedMinutes, setSelectedMinutes] = useState(10);
  const [customMinutes, setCustomMinutes] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(10 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [finishedBanner, setFinishedBanner] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (resetKey !== undefined && resetKey > 0) {
      setIsRunning(false);
      setFinishedBanner(false);
      setSecondsLeft(selectedMinutes * 60);
    }
  }, [resetKey, selectedMinutes]);

  const totalSeconds = selectedMinutes * 60;
  const progress = totalSeconds > 0 ? Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100) : 0;

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setFinishedBanner(true);
          if (soundEnabled) {
            try {
              const ctx = new AudioContext();
              const osc = ctx.createOscillator();
              osc.frequency.value = 523.25;
              osc.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.35);
            } catch {
              // Ignore audio context block
            }
          }
          onComplete?.(totalSeconds);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, soundEnabled, totalSeconds, onComplete]);

  const selectPreset = (mins: number) => {
    setIsRunning(false);
    setFinishedBanner(false);
    setSelectedMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const applyCustom = () => {
    const val = parseInt(customMinutes, 10);
    if (!isNaN(val) && val > 0 && val <= 120) {
      selectPreset(val);
      setCustomMinutes('');
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-display font-bold text-sm text-[#1D2445]">
          <TimerIcon className="w-4 h-4 text-[#2A46E6]" />
          <span>{t('reader.timer.title')}</span>
        </div>
        <span className="font-mono text-lg font-extrabold text-[#2A46E6]">
          {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
        </span>
      </div>

      <div className="h-2 rounded-full bg-[#EEF2FF] overflow-hidden">
        <div
          className="h-full bg-[#BDEAC7] transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => selectPreset(p)}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedMinutes === p
                ? 'bg-[#2A46E6] text-white'
                : 'bg-[#FFF8E9] text-[#5D6485] hover:bg-[#EEF2FF]'
            }`}
          >
            {p}m
          </button>
        ))}
      </div>

      <div className="flex gap-1.5">
        <input
          type="number"
          min={1}
          max={120}
          value={customMinutes}
          onChange={(e) => setCustomMinutes(e.target.value)}
          placeholder={t('reader.timer.custom')}
          className="flex-1 h-8 px-2.5 text-xs rounded-xl border border-[#E6E1D6] bg-white"
        />
        <Button type="button" size="sm" variant="outline" onClick={applyCustom} className="h-8 text-xs px-2.5">
          OK
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={isRunning ? 'warning' : 'primary'}
          onClick={() => {
            setFinishedBanner(false);
            setIsRunning((r) => !r);
          }}
          className="flex-1 h-9"
        >
          {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isRunning ? t('reader.pause') : t('reader.resume')}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => selectPreset(selectedMinutes)}
          className="h-9 px-3"
          aria-label="Reset timer"
        >
          <RotateCcw className="w-4 h-4" />
        </Button>
        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          className="h-9 px-2.5 rounded-xl border border-[#E6E1D6] text-xs cursor-pointer"
          title="Sound"
        >
          {soundEnabled ? '🔔' : '🔕'}
        </button>
      </div>

      {finishedBanner && (
        <div className="p-2.5 rounded-xl bg-[#E9F9ED] text-[#1f6b56] text-xs font-bold text-center">
          {t('reader.timer.finished')}
        </div>
      )}
    </div>
  );
};

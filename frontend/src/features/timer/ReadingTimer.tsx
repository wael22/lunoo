import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react';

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
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resetKey !== undefined && resetKey > 0) {
      setIsRunning(false);
      setFinishedBanner(false);
      setSecondsLeft(selectedMinutes * 60);
    }
  }, [resetKey, selectedMinutes]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [dropdownOpen]);

  const totalSeconds = selectedMinutes * 60;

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
    <div ref={wrapperRef} className="relative">
      {/* Compact top-bar display */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDropdownOpen((o) => !o)}
          className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E6E1D6] bg-white hover:bg-[#EEF2FF] transition cursor-pointer"
        >
          <TimerIcon className="w-3.5 h-3.5 text-[#2A46E6]" />
          <span className="font-mono text-sm font-extrabold text-[#2A46E6]">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
          <span className="text-[11px] text-[#5D6485] font-semibold">/ {selectedMinutes} min</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFinishedBanner(false);
            setIsRunning((r) => !r);
          }}
          className={`h-9 w-9 flex items-center justify-center rounded-xl border transition cursor-pointer ${
            isRunning
              ? 'border-[#FFC629] bg-[#FFF8E9] hover:bg-[#FFE9A0]'
              : 'border-[#E6E1D6] bg-white hover:bg-[#EEF2FF]'
          }`}
        >
          {isRunning ? (
            <Pause className="w-4 h-4 text-[#E6960A]" />
          ) : (
            <Play className="w-4 h-4 text-[#2A46E6]" />
          )}
        </button>
      </div>

      {/* Dropdown settings panel */}
      {dropdownOpen && (
        <div className="absolute top-full left-0 mt-2 w-64 bg-white border border-[#E6E1D6] rounded-2xl p-3.5 shadow-lg z-50 space-y-3">
          {finishedBanner && (
            <div className="p-2 rounded-xl bg-[#E9F9ED] text-[#1f6b56] text-xs font-bold text-center">
              {t('reader.timer.finished')}
            </div>
          )}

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
            <button
              type="button"
              onClick={applyCustom}
              className="h-8 px-2.5 rounded-xl border border-[#E6E1D6] text-xs font-bold hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              OK
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => selectPreset(selectedMinutes)}
              className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E6E1D6] text-xs font-bold hover:bg-[#EEF2FF] transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="h-8 px-2.5 rounded-xl border border-[#E6E1D6] text-xs cursor-pointer hover:bg-[#EEF2FF] transition"
              title="Sound"
            >
              {soundEnabled ? '🔔' : '🔕'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

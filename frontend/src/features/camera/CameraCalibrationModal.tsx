import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface CalibrationModalProps {
  open: boolean;
  onClose: () => void;
  blinkThresholdPct: number;
  distTolerance: number;
  liveBlinkScore: number;
  liveDistScore: number;
  onChangeBlink: (v: number) => void;
  onChangeDist: (v: number) => void;
  onSave: () => void;
  streamRef?: React.RefObject<MediaStream | null>;
  cameraActive?: boolean;
}

export const CameraCalibrationModal: React.FC<CalibrationModalProps> = ({
  open,
  onClose,
  blinkThresholdPct,
  distTolerance,
  liveBlinkScore,
  liveDistScore,
  onChangeBlink,
  onChangeDist,
  onSave,
  streamRef,
  cameraActive,
}) => {
  const { t } = useTranslation();
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [autoCalibRunning, setAutoCalibRunning] = useState(false);
  const [autoCalibCountdown, setAutoCalibCountdown] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const blinkSamplesRef = useRef<number[]>([]);
  const distSamplesRef = useRef<number[]>([]);
  const liveBlinkRef = useRef(liveBlinkScore);
  const liveDistRef = useRef(liveDistScore);

  liveBlinkRef.current = liveBlinkScore;
  liveDistRef.current = liveDistScore;

  useEffect(() => {
    if (open && previewVideoRef.current && streamRef?.current) {
      previewVideoRef.current.srcObject = streamRef.current;
    }
  }, [open, cameraActive, streamRef]);

  const startAutoCalib = useCallback(() => {
    blinkSamplesRef.current = [];
    distSamplesRef.current = [];
    setSampleCount(0);
    setAutoCalibRunning(true);
    const duration = 5;
    setAutoCalibCountdown(duration);

    const sampleInterval = setInterval(() => {
      blinkSamplesRef.current.push(liveBlinkRef.current);
      distSamplesRef.current.push(liveDistRef.current);
      setSampleCount(blinkSamplesRef.current.length);
    }, 100);

    let count = duration;
    const countdownTimer = setInterval(() => {
      count--;
      setAutoCalibCountdown(count);
      if (count <= 0) {
        clearInterval(countdownTimer);
        clearInterval(sampleInterval);
        setAutoCalibRunning(false);
        const blinks = blinkSamplesRef.current;
        const dists = distSamplesRef.current;

        if (blinks.length >= 5) {
          const sorted = [...blinks].sort((a, b) => a - b);
          const p95idx = Math.floor(sorted.length * 0.95);
          const p95 = sorted[Math.min(p95idx, sorted.length - 1)];
          const idealBlink = Math.max(20, Math.min(80, Math.round(p95 + (100 - p95) * 0.3)));
          console.log('[Calibration] Blink:', { samples: blinks.length, p95, idealBlink });
          onChangeBlink(idealBlink);
        }
        if (dists.length >= 5) {
          const sorted = [...dists].sort((a, b) => a - b);
          const p95idx = Math.floor(sorted.length * 0.95);
          const p95 = sorted[Math.min(p95idx, sorted.length - 1)];
          const idealDist = Math.max(10, Math.min(50, Math.round(Math.max(p95 * 3, p95 + 12))));
          console.log('[Calibration] Dist:', { samples: dists.length, p95, idealDist });
          onChangeDist(idealDist);
        }

        if (blinks.length < 5 || dists.length < 5) {
          console.warn('[Calibration] Not enough samples:', {
            blinkCount: blinks.length,
            distCount: dists.length,
          });
        }
      }
    }, 1000);

    return () => {
      clearInterval(countdownTimer);
      clearInterval(sampleInterval);
    };
  }, [onChangeBlink, onChangeDist]);

  return (
    <Modal open={open} onClose={onClose} title={t('reader.camera.calibrate')}>
      <div className="space-y-5">
        {/* Camera preview */}
        {cameraActive && streamRef?.current ? (
          <div className="rounded-2xl overflow-hidden bg-black">
            <video
              ref={previewVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full rounded-2xl scale-x-[-1]"
            />
          </div>
        ) : (
          <div className="rounded-2xl bg-[#1D2445] flex items-center justify-center py-10">
            <p className="text-sm text-white/60">{t('reader.camera.enable', 'Caméra non active')}</p>
          </div>
        )}

        {autoCalibRunning && (
          <div className="p-4 rounded-2xl bg-[#EEF2FF] text-center">
            <div className="text-3xl font-extrabold text-[#2A46E6] mb-1">{autoCalibCountdown}</div>
            <p className="text-xs font-semibold text-[#5D6485]">
              {t('reader.camera.calibrateHint', 'Reste immobile, regarde l\'écran...')}
            </p>
            <p className="text-[10px] text-[#5D6485] mt-1">
              {sampleCount} échantillons · Blink: {liveBlinkScore}% · Dist: {liveDistScore}
            </p>
          </div>
        )}

        <Button
          className="w-full"
          variant="secondary"
          onClick={startAutoCalib}
          disabled={autoCalibRunning}
        >
          {autoCalibRunning ? `Analyse... ${autoCalibCountdown}s` : `Calibration automatique (5s)`}
        </Button>

        <div className="space-y-2">
          <div className="flex justify-between text-xs font-bold">
            <span>Clignement / Blink</span>
            <span>{blinkThresholdPct}%</span>
          </div>
          <div className="h-3 rounded-full bg-[#EEF2FF] relative overflow-hidden">
            <div
              className="h-full bg-[#2A46E6] transition-all"
              style={{ width: `${liveBlinkScore}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#d63033]"
              style={{ left: `${blinkThresholdPct}%` }}
            />
          </div>
          <input
            type="range"
            min={10}
            max={90}
            value={blinkThresholdPct}
            onChange={(e) => onChangeBlink(Number(e.target.value))}
            className="w-full accent-[#2A46E6]"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs font-bold">
            <span>Distraction</span>
            <span>{distTolerance}</span>
          </div>
          <div className="h-3 rounded-full bg-[#FFF5D6] relative overflow-hidden">
            <div
              className="h-full bg-[#FFC629] transition-all"
              style={{ width: `${Math.min(100, liveDistScore)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#d63033]"
              style={{ left: `${Math.min(100, distTolerance)}%` }}
            />
          </div>
          <input
            type="range"
            min={5}
            max={60}
            value={distTolerance}
            onChange={(e) => onChangeDist(Number(e.target.value))}
            className="w-full accent-[#2A46E6]"
          />
        </div>

        <Button
          className="w-full"
          onClick={() => {
            onSave();
            onClose();
          }}
        >
          {t('app.save')}
        </Button>
      </div>
    </Modal>
  );
};

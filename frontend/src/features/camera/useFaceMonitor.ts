import { useCallback, useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export interface FaceMonitorMetrics {
  isLoaded: boolean;
  cameraActive: boolean;
  cameraError: string | null;
  blinks: number;
  distractions: number;
  isDistracted: boolean;
  isTooClose: boolean;
  isFatigued: boolean;
  isBlinkSpike: boolean;
  isFrowning: boolean;
  isSmiling: boolean;
  liveBlinkScore: number;
  liveDistScore: number;
}

export function useFaceMonitor(options: {
  blinkThreshold: number; // 0.1 - 0.9
  distTolerance: number; // 5 - 60
  isReadingActive: boolean;
  onDistractionPause?: () => void;
  onDistractionResume?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const wasBlinkingRef = useRef(false);
  const distractionBufferRef = useRef(0);
  const fatigueFramesRef = useRef(0);
  const isPausedByDistRef = useRef(false);
  const blinkBufRef = useRef<number[]>([]);
  const distBufRef = useRef<number[]>([]);
  const blinkTimestampsRef = useRef<number[]>([]);

  const [metrics, setMetrics] = useState<FaceMonitorMetrics>({
    isLoaded: false,
    cameraActive: false,
    cameraError: null,
    blinks: 0,
    distractions: 0,
    isDistracted: false,
    isTooClose: false,
    isFatigued: false,
    isBlinkSpike: false,
    isFrowning: false,
    isSmiling: false,
    liveBlinkScore: 0,
    liveDistScore: 0,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm'
        );
        const modelUrl =
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
        const opts = {
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO' as const,
          numFaces: 1,
        };
        let fl: FaceLandmarker;
        try {
          fl = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
            ...opts,
          });
        } catch {
          fl = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
            ...opts,
          });
        }
        if (!cancelled) {
          landmarkerRef.current = fl;
          setMetrics((m) => ({ ...m, isLoaded: true, cameraError: null }));
        }
      } catch (err) {
        console.error('[FaceMonitor] Model load failed:', err);
        if (!cancelled) {
          setMetrics((m) => ({ ...m, isLoaded: false, cameraError: 'AI model failed to load' }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMetrics((m) => ({ ...m, cameraActive: false }));
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMetrics((m) => ({ ...m, cameraError: 'Camera API unavailable' }));
      return;
    }
    if (!landmarkerRef.current) {
      setMetrics((m) => ({ ...m, cameraError: 'AI model not loaded yet' }));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setMetrics((m) => ({ ...m, cameraActive: true, cameraError: null }));

      const waitForVideo = () => new Promise<void>((resolve) => {
        const check = () => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().then(resolve).catch(resolve);
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      });
      await waitForVideo();

      const loop = () => {
        const video = videoRef.current;
        const fl = landmarkerRef.current;
        if (!streamRef.current) return;

        if (video && fl && video.readyState >= 2) {
          try {
            const res = fl.detectForVideo(video, performance.now());
            if (res.faceBlendshapes.length > 0 && res.faceLandmarks.length > 0) {
              const lm = res.faceLandmarks[0];
              const cats = res.faceBlendshapes[0].categories;
              const leftBlink = cats.find((c) => c.categoryName === 'eyeBlinkLeft')?.score || 0;
              const rightBlink = cats.find((c) => c.categoryName === 'eyeBlinkRight')?.score || 0;
              const rawBlink = (leftBlink + rightBlink) / 2;

              blinkBufRef.current.push(rawBlink);
              if (blinkBufRef.current.length > 5) blinkBufRef.current.shift();
              const smoothBlink =
                blinkBufRef.current.reduce((a, b) => a + b, 0) / blinkBufRef.current.length;

              const nose = lm[1];
              const leftCheek = lm[234];
              const rightCheek = lm[454];
              const mid = (leftCheek.x + rightCheek.x) / 2;
              const faceWidth = Math.max(0.01, Math.abs(rightCheek.x - leftCheek.x));
              const rawDist = Math.min(100, (Math.abs(nose.x - mid) / faceWidth) * 300);

              distBufRef.current.push(rawDist);
              if (distBufRef.current.length > 5) distBufRef.current.shift();
              const smoothDist =
                distBufRef.current.reduce((a, b) => a + b, 0) / distBufRef.current.length;

              const eyeSpan = Math.hypot(lm[263].x - lm[33].x, lm[263].y - lm[33].y);
              const tooClose = eyeSpan > 0.22;

              const mouthOpen = Math.abs(lm[14].y - lm[13].y);
              if (mouthOpen > 0.05) fatigueFramesRef.current++;
              else fatigueFramesRef.current = Math.max(0, fatigueFramesRef.current - 1);
              const fatigued = fatigueFramesRef.current > 40;

              const isSmiling = (lm[0].y + lm[17].y) / 2 - (lm[61].y + lm[291].y) / 2 > 0.02;
              const isFrowning =
                (Math.abs(lm[66].y - lm[159].y) + Math.abs(lm[296].y - lm[386].y)) / 2 < 0.025;

              const distracted = smoothDist > options.distTolerance;

              let blinkIncrement = 0;
              if (smoothBlink > options.blinkThreshold && !wasBlinkingRef.current) {
                wasBlinkingRef.current = true;
                if (options.isReadingActive) {
                  blinkIncrement = 1;
                  const now = Date.now();
                  blinkTimestampsRef.current.push(now);
                  blinkTimestampsRef.current = blinkTimestampsRef.current.filter((t) => now - t < 60_000);
                }
              } else if (smoothBlink <= options.blinkThreshold) {
                wasBlinkingRef.current = false;
              }
              const blinkSpike = blinkTimestampsRef.current.length > 25;

              let distIncrement = 0;
              if (options.isReadingActive && !tooClose) {
                if (distracted) {
                  distractionBufferRef.current++;
                  if (distractionBufferRef.current > 20 && !isPausedByDistRef.current) {
                    isPausedByDistRef.current = true;
                    distIncrement = 1;
                    options.onDistractionPause?.();
                  }
                } else {
                  if (distractionBufferRef.current > 0) distractionBufferRef.current -= 2;
                  if (isPausedByDistRef.current && distractionBufferRef.current <= 0) {
                    distractionBufferRef.current = 0;
                    isPausedByDistRef.current = false;
                    options.onDistractionResume?.();
                  }
                }
              }

              setMetrics((m) => ({
                ...m,
                blinks: m.blinks + blinkIncrement,
                distractions: m.distractions + distIncrement,
                isDistracted: distracted,
                isTooClose: tooClose,
                isFatigued: fatigued,
                isBlinkSpike: blinkSpike,
                isFrowning,
                isSmiling,
                liveBlinkScore: Math.round(smoothBlink * 100),
                liveDistScore: Math.round(smoothDist),
              }));
            }
          } catch (err) {
            console.warn('[FaceMonitor] Detection frame error:', err);
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMetrics((m) => ({ ...m, cameraActive: false, cameraError: 'Permission denied' }));
    }
  }, [options]);

  const resetCounters = useCallback(() => {
    setMetrics((m) => ({ ...m, blinks: 0, distractions: 0 }));
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  return { videoRef, streamRef, metrics, startCamera, stopCamera, resetCounters };
}

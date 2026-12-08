import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Contrast, RotateCw, ScanText, Upload, Volume2 } from 'lucide-react';
import { handwritingService } from '@/services/handwriting.service';
import { lessonsService } from '@/services/lessons.service';
import { useReaderStore } from '@/store/useReaderStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Input';

export const HandwritingScanPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setCustomLesson = useReaderStore((s) => s.setCustomLesson);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [highContrast, setHighContrast] = useState(false);
  const [lang, setLang] = useState<'ar' | 'fr'>('ar');
  const [recognizedText, setRecognizedText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!imageSrc || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const swap = rotation % 180 !== 0;
      const w = swap ? img.height : img.width;
      const h = swap ? img.width : img.height;
      const scale = Math.min(1, 900 / Math.max(w, h));
      canvas.width = w * scale;
      canvas.height = h * scale;

      ctx.save();
      ctx.filter = highContrast ? 'contrast(160%) grayscale(100%)' : 'none';
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(
        img,
        (-img.width * scale) / 2,
        (-img.height * scale) / 2,
        img.width * scale,
        img.height * scale
      );
      ctx.restore();
    };
    img.src = imageSrc;
  }, [imageSrc, rotation, highContrast]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result as string);
      setRotation(0);
    };
    reader.readAsDataURL(file);
  };

  const handleExtract = async () => {
    if (!canvasRef.current) return;
    setErrorMsg('');
    setIsProcessing(true);
    try {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.9);
      const res = await handwritingService.recognizeHandwriting(dataUrl, lang);
      setRecognizedText(res.text || '');
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        t('app.error');
      setErrorMsg(detail);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSendToReader = () => {
    if (!recognizedText.trim()) return;
    setCustomLesson({
      id: Date.now(),
      niveau: '1',
      titre: lang === 'ar' ? 'نص ممسوح ضوئياً' : 'Texte scanné',
      texte: recognizedText.trim(),
      image_url: '',
      q_question: '',
      q_choix1: '',
      q_choix2: '',
      q_reponse: '',
    });
    navigate('/reader');
  };

  const handlePlayAudio = async () => {
    if (!recognizedText.trim()) return;
    try {
      const b64 = await lessonsService.getTtsAudio(recognizedText.trim(), lang);
      if (b64 && b64 !== 'ERREUR') {
        new Audio(`data:audio/mp3;base64,${b64}`).play().catch(() => {});
        return;
      }
    } catch {
      // Fallback
    }
    const utt = new SpeechSynthesisUtterance(recognizedText.trim());
    utt.lang = lang === 'ar' ? 'ar-SA' : 'fr-FR';
    window.speechSynthesis.speak(utt);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1D2445]">
          {t('ocr.title')}
        </h1>
        <p className="text-sm text-[#5D6485]">{t('ocr.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#2A46E6] text-white font-semibold text-sm cursor-pointer hover:bg-[#6462b8]">
              <Upload className="w-4 h-4" />
              <span>{t('ocr.upload')}</span>
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
            </label>

            <Button size="sm" variant="outline" onClick={() => setRotation((r) => (r + 90) % 360)} disabled={!imageSrc}>
              <RotateCw className="w-4 h-4" />
              {t('ocr.rotate')}
            </Button>

            <Button
              size="sm"
              variant={highContrast ? 'primary' : 'outline'}
              onClick={() => setHighContrast((c) => !c)}
              disabled={!imageSrc}
            >
              <Contrast className="w-4 h-4" />
              {t('ocr.contrast')}
            </Button>
          </div>

          <div className="flex gap-2">
            <Button size="sm" variant={lang === 'ar' ? 'primary' : 'outline'} onClick={() => setLang('ar')}>
              العربية
            </Button>
            <Button size="sm" variant={lang === 'fr' ? 'primary' : 'outline'} onClick={() => setLang('fr')}>
              Français
            </Button>
          </div>

          <div className="min-h-56 rounded-2xl border-2 border-dashed border-[#E6E1D6] bg-[#FFF8E9] flex items-center justify-center overflow-hidden p-2">
            {imageSrc ? (
              <canvas ref={canvasRef} className="max-w-full max-h-80 rounded-xl" />
            ) : (
              <p className="text-sm text-[#5D6485]">{t('ocr.upload')}</p>
            )}
          </div>

          <Button className="w-full" onClick={handleExtract} disabled={!imageSrc || isProcessing}>
            <ScanText className="w-4 h-4" />
            {isProcessing ? t('app.loading') : t('ocr.extract')}
          </Button>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FFEDE9] border border-[#FF8E7A] text-xs text-[#8f2e2e] font-medium">
              {errorMsg}
            </div>
          )}
        </Card>

        <Card className="space-y-4 flex flex-col">
          <h3 className="font-display font-bold text-lg">{t('ocr.recognizedText')}</h3>
          <Textarea
            rows={10}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            value={recognizedText}
            onChange={(e) => setRecognizedText(e.target.value)}
            className="flex-1 text-lg"
            placeholder="..."
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={handlePlayAudio} disabled={!recognizedText.trim()}>
              <Volume2 className="w-4 h-4" />
            </Button>
            <Button className="flex-1" onClick={handleSendToReader} disabled={!recognizedText.trim()}>
              <BookOpen className="w-4 h-4" />
              {t('ocr.sendToReader')}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

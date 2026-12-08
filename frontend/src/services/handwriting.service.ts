import { api } from './api';
import type { OcrResponse } from '@/types';

export const handwritingService = {
  async recognizeHandwriting(imageBase64: string, lang: 'ar' | 'fr'): Promise<OcrResponse> {
    const { data } = await api.post('/api/ocr/handwriting', {
      image_base64: imageBase64,
      lang,
    });
    return data;
  },
};

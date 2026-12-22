import { useCallback, useState } from 'react';
import { api } from '../lib/api';
import { validateImageFile } from '../lib/validation';
import { useLanguage } from '../contexts/LanguageContext';

export function useImageUpload(purpose: 'listing' | 'avatar') {
  const { t } = useLanguage();
  const [uploading, setUploading] = useState(false);

  const uploadFiles = useCallback(
    async (files: File[]): Promise<{ urls: string[]; error: string | null }> => {
      if (files.length === 0) return { urls: [], error: null };

      for (const file of files) {
        const err = validateImageFile(file);
        if (err === 'type') return { urls: [], error: t.sell.invalidFileType };
        if (err === 'size') return { urls: [], error: t.sell.fileTooLarge };
      }

      setUploading(true);
      try {
        const urls: string[] = [];
        for (const file of files) {
          const url = await api.uploadImage(file, purpose);
          urls.push(url);
        }
        return { urls, error: null };
      } catch (err) {
        return { urls: [], error: err instanceof Error ? err.message : t.common.errorDesc };
      } finally {
        setUploading(false);
      }
    },
    [purpose, t.common.errorDesc, t.sell.fileTooLarge, t.sell.invalidFileType]
  );

  return { uploading, uploadFiles };
}

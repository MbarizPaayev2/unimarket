import { useEffect } from 'react';

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} — UniMarket` : 'UniMarket — Tələbələr üçün kampus bazarı';
  }, [title]);
}

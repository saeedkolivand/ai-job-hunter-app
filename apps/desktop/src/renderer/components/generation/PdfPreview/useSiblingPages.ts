import { useEffect, useState } from 'react';

import { type DocumentPreviewParams, useDocumentPreviewSvgs } from '@/services';

/**
 * Pages of the OTHER document (résumé ↔ cover letter) as blob URLs for the
 * full-size viewer. The render itself is a React Query service hook (a superseded
 * or failed request yields no data, so no URLs are ever allocated for it); this
 * hook only owns the URL lifetime — created when SVGs arrive, revoked when they
 * are replaced, the viewer closes (`params` → null) or the component unmounts.
 */
export function useSiblingPages(params: DocumentPreviewParams | null): string[] {
  const { data } = useDocumentPreviewSvgs(params);
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    if (!data) {
      setUrls([]);
      return;
    }
    const made = data.map((svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [data]);
  return urls;
}

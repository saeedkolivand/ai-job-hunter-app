import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import type * as Generate from '@/lib/generate';
import { createMockClient, withProviders } from '@/test-support';

import { PdfPreview } from './index';

// Control the real-SVG render (the only side-effect) and keep the rest of the
// generate barrel intact (types, etc.).
const mockRender = vi.fn();
vi.mock('@/lib/generate', async (importOriginal) => {
  const actual = await importOriginal<typeof Generate>();
  return { ...actual, renderDocumentPreview: (...args: unknown[]) => mockRender(...args) };
});

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

// jsdom doesn't implement URL.createObjectURL / revokeObjectURL.
// Mock them: createObjectURL returns a predictable blob: URL; revokeObjectURL is a spy.
let blobCounter = 0;
const revokeObjectURL = vi.fn();
beforeEach(() => {
  blobCounter = 0;
  revokeObjectURL.mockReset();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: (_blob: Blob) => `blob:mock/${++blobCounter}`,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeObjectURL,
  });
});

// PdfPreview reads the sibling render through React Query service hooks.
const renderPdf = (ui: React.ReactElement) =>
  render(ui, { wrapper: withProviders(createMockClient()) });

const PROPS = { docType: 'resume' as const, templateId: 'classic' as const };

beforeEach(() => {
  vi.useFakeTimers();
  mockRender.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('PdfPreview (#24)', () => {
  it('renders SVG pages as <img> elements with blob URLs after the debounce settles', async () => {
    mockRender.mockResolvedValue(['<svg>page1</svg>', '<svg>page2</svg>']);
    renderPdf(<PdfPreview text="A real resume body" {...PROPS} />);

    // Before the debounce elapses nothing is rendered yet.
    expect(mockRender).not.toHaveBeenCalled();
    expect(screen.queryByRole('img')).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });

    expect(mockRender).toHaveBeenCalledTimes(1);
    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(2);
    // Blob URLs from the mock: first two createObjectURL calls in this test.
    expect(imgs[0]).toHaveAttribute('src', 'blob:mock/1');
    expect(imgs[1]).toHaveAttribute('src', 'blob:mock/2');
    // Descriptive alt text
    expect(imgs[0]).toHaveAttribute('alt', 'documentViewer.pageAlt');
    expect(imgs[1]).toHaveAttribute('alt', 'documentViewer.pageAlt');
    // No iframe
    expect(screen.queryByRole('iframe')).toBeNull();
  });

  it('does not render while paused (still generating)', async () => {
    renderPdf(<PdfPreview text="A real resume body" paused {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(mockRender).not.toHaveBeenCalled();
    expect(screen.getByText('aiGenerate.pdfPreview.empty')).toBeInTheDocument();
  });

  it('does not render for empty/whitespace text', async () => {
    renderPdf(<PdfPreview text="   " {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(mockRender).not.toHaveBeenCalled();
  });

  it('shows an error state when the render fails', async () => {
    mockRender.mockRejectedValue(new Error('render boom'));
    renderPdf(<PdfPreview text="A real resume body" {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByText('aiGenerate.pdfPreview.failed')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('debounces rapid edits into a single render of the latest text', async () => {
    mockRender.mockResolvedValue(['<svg>page</svg>']);
    const { rerender } = renderPdf(<PdfPreview text="v1" {...PROPS} />);
    rerender(<PdfPreview text="v2" {...PROPS} />);
    rerender(<PdfPreview text="v3" {...PROPS} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledWith(
      'v3',
      'resume',
      undefined,
      'classic',
      false,
      undefined,
      undefined,
      undefined
    );
  });

  it('revokes old blob URLs when a new render batch resolves', async () => {
    mockRender.mockResolvedValue(['<svg>page</svg>']);
    const { rerender } = renderPdf(<PdfPreview text="v1" {...PROPS} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    // First batch: blob:mock/1 created, nothing revoked yet.
    expect(revokeObjectURL).not.toHaveBeenCalled();

    // Trigger a second render.
    rerender(<PdfPreview text="v2" {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });

    // Old URL revoked before new batch set.
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock/1');
    // New img uses the next blob URL.
    const imgs = screen.getAllByRole('img');
    expect(imgs[0]).toHaveAttribute('src', 'blob:mock/2');
  });

  it('revokes all blob URLs on unmount', async () => {
    mockRender.mockResolvedValue(['<svg>p1</svg>', '<svg>p2</svg>']);
    const { unmount } = renderPdf(<PdfPreview text="A resume" {...PROPS} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock/1');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock/2');
  });

  it('clears stale pages immediately on doc-switch and renders without the 500ms debounce', async () => {
    // First render: résumé settles after the debounce.
    mockRender.mockResolvedValue(['<svg>resume-page</svg>']);
    const { rerender } = renderPdf(<PdfPreview text="resume body" {...PROPS} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });

    // Résumé pages are visible.
    expect(screen.getAllByRole('img')).toHaveLength(1);

    // Switch doc type: cover-letter replaces résumé.
    mockRender.mockResolvedValue(['<svg>letter-page</svg>']);
    rerender(<PdfPreview text="cover letter body" docType="cover-letter" templateId="classic" />);

    // Pages must be cleared synchronously — before any timer advances.
    // No <img> elements should be present; the loader is shown instead.
    expect(screen.queryByRole('img')).toBeNull();

    // The old blob URL was revoked immediately on the switch.
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock/1');

    // Doc-switch uses delay=0, so advancing by 0ms (flushing microtasks) is
    // enough — the full 500ms debounce must NOT be required.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // New cover-letter page renders without waiting the full debounce period.
    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveAttribute('alt', 'documentViewer.pageAlt');
    // mockRender was called twice total: once for résumé, once for cover-letter.
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith(
      'cover letter body',
      'cover-letter',
      undefined,
      'classic',
      false,
      undefined,
      undefined,
      undefined
    );
  });
});

// ── Stale-render invalidation (CodeRabbit #955, outside-diff finding) ────────
describe('PdfPreview — an in-flight render is invalidated when the doc goes away', () => {
  it('does not publish pages or a page count for text that was cleared mid-render', async () => {
    let resolveRender: ((pages: string[]) => void) | undefined;
    mockRender.mockImplementation(
      () =>
        new Promise<string[]>((resolve) => {
          resolveRender = resolve;
        })
    );
    const onPageCount = vi.fn();

    const { rerender } = renderPdf(
      <PdfPreview text="A real resume body" {...PROPS} onPageCount={onPageCount} />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(mockRender).toHaveBeenCalledTimes(1);

    // The document is cleared while the render is still in flight.
    rerender(<PdfPreview text="" {...PROPS} onPageCount={onPageCount} />);
    // …and only now does the stale render resolve.
    await act(async () => {
      resolveRender?.(['<svg>stale</svg>', '<svg>stale2</svg>']);
      await Promise.resolve();
    });

    // Neither the pages nor the count may reach the UI: publishing 2 pages here
    // would show a document that is no longer on screen, and would drive the
    // trim panel off a stale length.
    expect(screen.queryByRole('img')).toBeNull();
    expect(onPageCount).not.toHaveBeenCalledWith(2);
  });

  it('does the same when the preview is paused mid-render', async () => {
    let resolveRender: ((pages: string[]) => void) | undefined;
    mockRender.mockImplementation(
      () =>
        new Promise<string[]>((resolve) => {
          resolveRender = resolve;
        })
    );
    const onPageCount = vi.fn();

    const { rerender } = renderPdf(
      <PdfPreview text="A real resume body" {...PROPS} onPageCount={onPageCount} />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });

    rerender(<PdfPreview text="A real resume body" {...PROPS} paused onPageCount={onPageCount} />);
    await act(async () => {
      resolveRender?.(['<svg>stale</svg>']);
      await Promise.resolve();
    });

    expect(screen.queryByRole('img')).toBeNull();
    expect(onPageCount).not.toHaveBeenCalledWith(1);
  });
});

describe('PdfPreview full-size viewer (#1684)', () => {
  it('opens every page in the shared viewer from the enlarge button', async () => {
    mockRender.mockResolvedValue(['<svg>page1</svg>', '<svg>page2</svg>']);
    renderPdf(<PdfPreview text="A real resume body" {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    const [enlarge] = screen.getAllByRole('button', { name: 'documentViewer.open' });
    await act(async () => {
      enlarge?.click();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // 2 inline pages + 2 pages in the viewer.
    expect(screen.getAllByRole('img')).toHaveLength(4);
  });

  it('pages between the document and its sibling inside the viewer', async () => {
    mockRender.mockResolvedValue(['<svg>page1</svg>']);
    renderPdf(<PdfPreview text="Resume body" siblingText="Cover body" {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    const [enlarge] = screen.getAllByRole('button', { name: 'documentViewer.open' });
    await act(async () => {
      enlarge?.click();
      await vi.advanceTimersByTimeAsync(10);
    });
    // The sibling was rendered as a cover letter.
    expect(
      mockRender.mock.calls.some((c) => c[0] === 'Cover body' && c[1] === 'cover-letter')
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'documentViewer.next' })).toBeEnabled();
  });

  it('exposes ONE keyboard-reachable open control for a multi-page document', async () => {
    mockRender.mockResolvedValue(['<svg>page1</svg>', '<svg>page2</svg>']);
    renderPdf(<PdfPreview text="Resume body" {...PROPS} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    const open = screen.getAllByRole('button', { name: 'documentViewer.open' });
    expect(open).toHaveLength(1);
    expect(open[0]).not.toHaveAttribute('tabindex', '-1');
  });

  it('renders the sibling with its own locale, not the document locale', async () => {
    mockRender.mockResolvedValue(['<svg>page1</svg>']);
    renderPdf(
      <PdfPreview text="Resume body" siblingText="Cover body" siblingLocale="de" {...PROPS} />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    await act(async () => {
      screen.getByRole('button', { name: 'documentViewer.open' }).click();
      await vi.advanceTimersByTimeAsync(10);
    });
    const cover = mockRender.mock.calls.find((c) => c[0] === 'Cover body');
    expect(cover?.[5]).toBe('de');
  });
});

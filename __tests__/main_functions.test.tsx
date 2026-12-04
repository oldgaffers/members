// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from 'vitest';

const mounts = vi.hoisted(() => ({
  createRoot: vi.fn(),
  render: vi.fn(),
}));

vi.mock('react-dom/client', () => ({
  default: {
    createRoot: (...args: any[]) => {
      mounts.createRoot(...args);
      return { render: mounts.render };
    },
  },
}));

vi.mock('../src/App.tsx', () => ({ default: () => null }));
vi.mock('../src/UpdateMyDetails.tsx', () => ({ default: () => null }));
vi.mock('../src/Members.tsx', () => ({ default: () => null }));
vi.mock('../src/Boats.tsx', () => ({ default: () => null }));
vi.mock('../src/FindCrew.tsx', () => ({ default: () => null }));
vi.mock('../src/FindACruise.tsx', () => ({ default: () => null }));
vi.mock('../src/CustomMap.tsx', () => ({ default: () => null }));
vi.mock('../src/PrivateDocument.tsx', () => ({ default: () => null }));
vi.mock('../src/PrivateFolder.tsx', () => ({ default: () => null }));
vi.mock('../src/LoginButton.tsx', () => ({ default: () => null }));

afterEach(() => {
  document.body.innerHTML = '';
  delete (window as any).markers;
  vi.restoreAllMocks();
  mounts.createRoot.mockClear();
  mounts.render.mockClear();
});

describe('main DOM adapters', () => {
  test('converts tagged paragraphs and mounts every configured component div', async () => {
    document.body.innerHTML = [
      '<p>&lt;&lt;login: arg one : arg two &gt;&gt;</p>',
      '<p>ordinary text</p>',
      '<div id="update_my_details"></div>',
      '<div data-oga-component="members"></div>',
      '<div data-oga-component="members_boats"></div>',
      '<div data-oga-component="crewfinder"></div>',
      '<div data-oga-component="cruisefinder"></div>',
      '<div data-oga-component="map" data-scope="private"></div>',
      '<div data-oga-component="doc" data-oga-arg0="guide.pdf"></div>',
      '<div data-oga-component="folder" data-oga-arg0="archive"></div>',
    ].join('');
    window.markers = [{ latitude: 1, longitude: 2, icon: 'boat', name: 'Test' }];
    document.querySelectorAll('p').forEach((paragraph) => {
      Object.defineProperty(paragraph, 'innerText', {
        configurable: true,
        value: paragraph.textContent,
      });
    });

    const { handleDivs, handleParagraphs } = await import('../src/main.tsx');
    expect(document.querySelector('[data-oga-component="login"]')?.getAttribute('data-oga-arg0'))
      .toBe('arg one');

    const ordinaryParagraph = document.querySelector('p')!;
    expect(ordinaryParagraph.textContent).toBe('ordinary text');
    Object.defineProperty(ordinaryParagraph, 'innerText', { configurable: true, value: 'plain text' });
    handleParagraphs();
    handleDivs();

    expect(mounts.createRoot).toHaveBeenCalledTimes(18);
    expect(mounts.render).toHaveBeenCalledTimes(18);
    expect(document.querySelector('[data-oga-component="login"]')?.getAttribute('data-oga-arg1')).toBe('arg two');
  });

  test('throws when no body exists and skips a div missing from the collection', async () => {
    const { handleDivs } = await import('../src/main.tsx');
    const original = document.getElementsByTagName.bind(document);
    vi.spyOn(document, 'getElementsByTagName').mockImplementation(((tag: string) => {
      if (tag === 'body') return { item: () => null } as any;
      return original(tag);
    }) as typeof document.getElementsByTagName);
    expect(() => handleDivs()).toThrow('No body element found');
    vi.restoreAllMocks();

    const body = document.body;
    vi.spyOn(body, 'getElementsByTagName').mockReturnValue({
      length: 1,
      item: () => null,
    } as any);
    expect(() => handleDivs()).not.toThrow();
  });
});

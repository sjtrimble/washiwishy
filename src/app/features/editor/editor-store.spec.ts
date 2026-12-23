import { TestBed } from '@angular/core/testing';

import { EditorStore } from './editor-store';
import { fitView } from './viewport';

describe('EditorStore', () => {
  let store: EditorStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [EditorStore] });
    store = TestBed.inject(EditorStore);
    store.setViewport({ width: 1000, height: 864 });
  });

  it('changes the background without touching the previous board', () => {
    const before = store.board();
    store.setBackground({ kind: 'color', value: '#ffffff' });
    expect(store.board()).toEqual({ ...before, background: { kind: 'color', value: '#ffffff' } });
    expect(before.background.kind).toBe('pattern');
  });

  it('never changes the board when zooming, panning or resizing', () => {
    const before = store.board();
    store.zoomIn();
    store.panBy(40, 40);
    store.setViewport({ width: 400, height: 300 });
    store.zoomOut();
    store.fit();
    expect(store.board()).toBe(before);
  });

  it('stays fitted as the window resizes until the person zooms', () => {
    const smaller = { width: 500, height: 500 };
    store.setViewport(smaller);
    expect(store.view()).toEqual(fitView(store.board(), smaller));

    store.zoomIn();
    const { scale } = store.view();
    store.setViewport({ width: 900, height: 700 });
    expect(store.view().scale).toBe(scale);

    store.fit();
    expect(store.view()).toEqual(fitView(store.board(), store.viewport()));
  });
});

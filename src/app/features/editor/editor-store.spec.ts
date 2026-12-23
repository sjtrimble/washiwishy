import { TestBed } from '@angular/core/testing';

import { BoardItem } from '../../core/models/board';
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

  describe('undo and redo', () => {
    const picture = (id: string): BoardItem => ({
      id,
      kind: 'image',
      assetId: `asset-${id}`,
      x: 100,
      y: 100,
      width: 200,
      height: 100,
      rotation: 0,
      region: null,
      isScrap: false,
    });

    it('goes back and forth through every kind of change', () => {
      const boards = [store.board()];
      const actions = [
        () => store.setBackground({ kind: 'color', value: '#ffffff' }),
        () => store.replacePlaceholders([], [picture('a'), picture('b')]),
        () => store.moveSelected(10, 0),
        () => store.placeItems([{ id: 'a', x: 50, y: 60, width: 400, height: 200, rotation: 30 }]),
        () => store.duplicateSelected(),
        () => store.removeSelected(),
      ];
      for (const act of actions) {
        act();
        boards.push(store.board());
      }
      expect(new Set(boards).size).toBe(actions.length + 1);

      for (const board of boards.slice(0, -1).reverse()) {
        store.undo();
        expect(store.board()).toBe(board);
      }
      expect(store.canUndo()).toBe(false);
      for (const board of boards.slice(1)) {
        store.redo();
        expect(store.board()).toBe(board);
      }
      expect(store.canRedo()).toBe(false);
    });

    it('leaves selection and zoom out of it', () => {
      store.replacePlaceholders([], [picture('a'), picture('b')]);
      store.moveSelected(10, 0);
      store.select(['b']);
      store.zoomIn();
      const view = store.view();
      store.undo();
      expect(store.selection()).toEqual(['b']);
      expect(store.view()).toEqual(view);
      store.undo();
      expect(store.board().items).toEqual([]);
      expect(store.selection()).toEqual([]);
    });

    it('does not count actions that change nothing', () => {
      store.setBackground(store.board().background);
      store.removeSelected();
      store.duplicateSelected();
      expect(store.canUndo()).toBe(false);

      store.replacePlaceholders([], [picture('a')]);
      store.moveSelected(-9999, 0);
      store.undo();
      store.redo();
      store.undo();
      store.moveSelected(0, 0);
      expect(store.canRedo()).toBe(true);
    });

    it('joins the moves of one held key', () => {
      store.replacePlaceholders([], [picture('a')]);
      const held = Symbol();
      store.moveSelected(1, 0, held);
      store.moveSelected(1, 0, held);
      expect(store.board().items[0].x).toBe(102);
      store.undo();
      expect(store.board().items[0].x).toBe(100);
    });
  });

  describe('lasso', () => {
    const picture: BoardItem = {
      id: 'a',
      kind: 'image',
      assetId: 'asset',
      x: 100,
      y: 100,
      width: 400,
      height: 200,
      rotation: 0,
      region: null,
      isScrap: false,
    };
    const square = (x: number, y: number, side: number) => [
      { x, y },
      { x: x + side, y },
      { x: x + side, y: y + side },
      { x, y: y + side },
    ];

    beforeEach(() => store.replacePlaceholders([], [{ ...picture, id: 'below' }, picture]));

    it('needs exactly one picture', () => {
      store.startLasso();
      expect(store.lassoTarget()).toBeNull();
      store.select(['a']);
      store.startLasso();
      expect(store.lassoTarget()?.id).toBe('a');
      store.select(['below']);
      expect(store.lassoTarget()).toBeNull();
      expect(store.cutAlong(square(120, 120, 80))).toBeNull();
      expect(store.board().items).toHaveLength(2);
    });

    it('cuts, moves, cuts the scrap, deletes the leftovers and undoes it all', () => {
      const start = store.board();
      store.select(['a']);
      store.startLasso();
      expect(store.cutAlong(square(120, 120, 80))).toBeNull();
      const cut = store.board();
      const scrapId = store.freshScrapId()!;
      expect(cut.items.map(({ id }) => id)).toEqual(['below', scrapId, 'a']);
      expect(cut.items.slice(1)).toMatchObject([{ isScrap: true }, { isScrap: false }]);
      expect(store.selection()).toEqual(['a']);
      expect(store.lassoTarget()).toBeNull();

      store.moveSelected(300, 0);
      expect(store.freshScrapId()).toBe(scrapId);
      store.cutFreshScrap();
      expect(store.lassoTarget()?.id).toBe(scrapId);
      expect(store.freshScrapId()).toBeNull();
      expect(store.cutAlong(square(300, 120, 80))).toBeNull();
      expect(store.board().items).toHaveLength(4);
      expect(store.board().items.find(({ id }) => id === scrapId)).toMatchObject({
        isScrap: false,
      });
      store.deleteFreshScrap();
      expect(store.board().items.map(({ id }) => id)).toEqual(['below', scrapId, 'a']);
      expect(store.freshScrapId()).toBeNull();

      store.undo();
      store.undo();
      store.undo();
      expect(store.board()).toBe(cut);
      store.undo();
      expect(store.board()).toBe(start);
    });

    it('changes nothing and keeps the lasso when a cut fails', () => {
      const before = store.board();
      store.select(['a']);
      store.startLasso();
      expect(store.cutAlong(square(900, 900, 80))).toBe('missed');
      expect(store.board()).toBe(before);
      expect(store.lassoTarget()?.id).toBe('a');
    });

    it('stops offering the scrap once something else is selected', () => {
      store.select(['a']);
      store.startLasso();
      store.cutAlong(square(120, 120, 80));
      store.select([]);
      expect(store.freshScrapId()).toBeNull();
    });
  });
});

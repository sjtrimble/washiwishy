import { TestBed } from '@angular/core/testing';

import { BoardItem, TextItem } from '../../core/models/board';
import { EditorStore } from './editor-store';
import { centerOf } from './items';
import { NOTE_PAPERS } from './text-styles';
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

  describe('words', () => {
    const write = (text: string) => {
      store.addText('plain');
      store.typeText(text);
      store.finishText();
      return store.board().items.at(-1) as TextItem;
    };

    it('adds words in the middle as one step, however much is typed', () => {
      const empty = store.board();
      store.addText('plain');
      store.typeText('H');
      store.typeText('Hi');
      expect(store.board()).toBe(empty);
      store.styleText({ color: '#ffffff' });
      store.finishText();
      const [item] = store.board().items;
      expect(item).toMatchObject({ kind: 'text', text: 'Hi', color: '#ffffff', style: 'plain' });
      expect(centerOf(item).x).toBeCloseTo(800);
      expect(centerOf(item).y).toBeCloseTo(600);
      expect(store.selection()).toEqual([item.id]);
      store.undo();
      expect(store.board()).toBe(empty);
    });

    it('leaves nothing behind when new words stay empty', () => {
      store.addText('plain');
      store.typeText(' \n ');
      store.finishText();
      expect(store.board().items).toEqual([]);
      expect(store.canUndo()).toBe(false);
    });

    it('edits in one step, removes emptied words, and ignores edits without a change', () => {
      const item = write('Dream');
      const written = store.board();
      store.editText(item.id);
      store.finishText();
      expect(store.board()).toBe(written);

      store.editText(item.id);
      store.typeText('Dream big');
      store.finishText();
      expect(store.board().items[0]).toMatchObject({ id: item.id, text: 'Dream big' });
      store.editText(item.id);
      store.typeText('');
      store.finishText();
      expect(store.board().items).toEqual([]);
      store.undo();
      store.undo();
      expect(store.board()).toBe(written);
    });

    it('grows downward as lines are added', () => {
      const one = write('Hi');
      store.editText(one.id);
      store.typeText('Hi\nthere');
      store.finishText();
      const [two] = store.board().items;
      expect(two.height).toBeCloseTo(one.height * 2);
      expect(two.y).toBe(one.y);
    });

    it('changes the font or color of all selected words in one step', () => {
      write('a');
      write('b');
      store.selectAll();
      const before = store.board();
      store.styleText({ font: 'abril-fatface' });
      expect(store.activeTexts().map(({ font }) => font)).toEqual([
        'abril-fatface',
        'abril-fatface',
      ]);
      const styled = store.board();
      store.styleText({ font: 'abril-fatface' });
      expect(store.board()).toBe(styled);
      store.undo();
      expect(store.board()).toBe(before);
    });

    it('adds and removes a background as one step each, also while editing', () => {
      const plain = write('Hi');
      const before = store.board();
      store.setTextBackground('#ffffff');
      expect(store.board().items[0]).toMatchObject({ backgroundColor: '#ffffff' });
      store.setTextBackground(undefined);
      expect((store.board().items[0] as TextItem).backgroundColor).toBeUndefined();
      store.undo();
      store.undo();
      expect(store.board()).toBe(before);

      store.editText(plain.id);
      store.setTextBackground('#fbe9a9');
      store.finishText();
      expect(store.board().items[0]).toMatchObject({ text: 'Hi', backgroundColor: '#fbe9a9' });
    });

    it('starts a note slightly tilted, in the middle, on colored paper', () => {
      store.addText('note');
      store.typeText('Hi');
      store.finishText();
      const [note] = store.board().items as TextItem[];
      expect(Math.abs(note.rotation)).toBe(2);
      expect(centerOf(note).x).toBeCloseTo(800);
      expect(centerOf(note).y).toBeCloseTo(600);
      expect(NOTE_PAPERS.map(({ value }) => value)).toContain(note.color);
    });

    it('keeps the words, middle, font and size when the style changes, as one step each', () => {
      const plain = write('Dream big');
      const before = store.board();
      for (const style of ['note', 'magazine', 'plain'] as const) {
        expect(store.setTextStyle(style)).toBe(true);
        const [item] = store.board().items as TextItem[];
        expect(item).toMatchObject({
          style,
          text: 'Dream big',
          font: plain.font,
          seed: plain.seed,
        });
        expect(item.fontSize).toBe(plain.fontSize);
        expect(centerOf(item).x).toBeCloseTo(centerOf(plain).x);
        expect(centerOf(item).y).toBeCloseTo(centerOf(plain).y);
      }
      const [back] = store.board().items as TextItem[];
      expect(back.width).toBeCloseTo(plain.width);
      store.undo();
      store.undo();
      store.undo();
      expect(store.board()).toBe(before);
    });

    it('refuses the magazine style for long text, without losing any', () => {
      write('x'.repeat(41));
      const before = store.board();
      expect(store.setTextStyle('magazine')).toBe(false);
      expect(store.board()).toBe(before);
      store.editText(before.items[0].id);
      store.typeText('x'.repeat(40));
      expect(store.setTextStyle('magazine')).toBe(true);
    });

    it('changes the seed only with a shuffle, one step each', () => {
      const { seed, id } = write('Hi');
      store.setTextStyle('magazine');
      store.editText(id);
      store.typeText('Hide');
      store.finishText();
      store.duplicateSelected();
      expect(store.board().items).toMatchObject([{ seed }, { seed }]);
      const before = store.board();
      store.shuffleText();
      store.shuffleText();
      const [original, copy] = store.board().items as TextItem[];
      expect(original.seed).toBe(seed);
      expect(copy.seed).not.toBe(seed);
      store.undo();
      store.undo();
      expect(store.board()).toBe(before);
    });

    it('keeps words and their seed in a duplicate, and never cuts them', () => {
      const { text, seed } = write('Hi');
      store.duplicateSelected();
      expect(store.board().items[1]).toMatchObject({ text, seed });
      store.pickCutter('lasso');
      expect(store.cutter()).toBeNull();
      expect(store.hasWordsSelected()).toBe(true);
    });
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
      paperBorder: false,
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
      paperBorder: false,
    };
    const square = (x: number, y: number, side: number) => [
      { x, y },
      { x: x + side, y },
      { x: x + side, y: y + side },
      { x, y: y + side },
    ];

    beforeEach(() => store.replacePlaceholders([], [{ ...picture, id: 'below' }, picture]));

    it('needs exactly one picture', () => {
      store.pickCutter('lasso');
      expect(store.cutTarget()).toBeNull();
      store.select(['a']);
      store.pickCutter('lasso');
      expect(store.cutTarget()?.id).toBe('a');
      store.select(['below']);
      expect(store.cutTarget()).toBeNull();
      expect(store.cutAlong(square(120, 120, 80))).toBeNull();
      expect(store.board().items).toHaveLength(2);
    });

    it('cuts, moves, cuts the scrap, deletes the leftovers and undoes it all', () => {
      const start = store.board();
      store.select(['a']);
      store.pickCutter('lasso');
      expect(store.cutAlong(square(120, 120, 80))).toBeNull();
      const cut = store.board();
      const scrapId = store.freshScrapId()!;
      expect(cut.items.map(({ id }) => id)).toEqual(['below', scrapId, 'a']);
      expect(cut.items.slice(1)).toMatchObject([{ isScrap: true }, { isScrap: false }]);
      expect(store.selection()).toEqual(['a']);
      expect(store.cutTarget()).toBeNull();

      store.moveSelected(300, 0);
      expect(store.freshScrapId()).toBe(scrapId);
      store.cutFreshScrap();
      expect(store.cutTarget()?.id).toBe(scrapId);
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
      store.pickCutter('lasso');
      expect(store.cutAlong(square(900, 900, 80))).toBe('missed');
      expect(store.board()).toBe(before);
      expect(store.cutTarget()?.id).toBe('a');
    });

    it('stops offering the scrap once something else is selected', () => {
      store.select(['a']);
      store.pickCutter('lasso');
      store.cutAlong(square(120, 120, 80));
      store.select([]);
      expect(store.freshScrapId()).toBeNull();
    });

    it('crops, adds a border and restores, each as one step', () => {
      store.select(['a']);
      const steps = [store.board()];
      expect([store.canRestore(), store.paperBorder()]).toEqual([false, null]);

      store.pickCutter('crop');
      expect(store.cropBetween({ x: 900, y: 900 }, { x: 999, y: 999 })).toBe('missed');
      expect(store.board()).toBe(steps[0]);
      expect(store.cropBetween({ x: 200, y: 0 }, { x: 300, y: 900 })).toBeNull();
      steps.push(store.board());
      expect(store.board().items).toHaveLength(2);
      expect(store.scrapCount()).toBe(0);
      expect(store.cutter()).toBeNull();
      expect(store.selection()).toEqual(['a']);
      expect([store.canRestore(), store.paperBorder()]).toEqual([true, false]);

      store.togglePaperBorder();
      steps.push(store.board());
      expect(store.paperBorder()).toBe(true);

      store.restoreSelected();
      expect(store.board().items[1]).toEqual(picture);
      expect(store.canRestore()).toBe(false);

      for (const board of steps.reverse()) {
        store.undo();
        expect(store.board()).toBe(board);
      }
    });

    it('clears all scraps in one step, wherever they came from', () => {
      for (const id of ['a', 'below']) {
        store.select([id]);
        store.pickCutter('lasso');
        store.cutAlong(square(120, 120, 80));
      }
      expect(store.scrapCount()).toBe(2);
      const before = store.board();
      store.select(before.items.map(({ id }) => id));
      store.clearScraps();
      expect(store.board().items.map(({ id }) => id)).toEqual(['below', 'a']);
      expect(store.selection()).toEqual(['below', 'a']);
      expect(store.scrapCount()).toBe(0);
      store.undo();
      expect(store.board()).toBe(before);
    });

    it('gives a border to the cutout but not to the scrap of a later cut', () => {
      store.select(['a']);
      store.pickCutter('crop');
      store.cropBetween({ x: 100, y: 100 }, { x: 300, y: 300 });
      store.togglePaperBorder();
      store.pickCutter('lasso');
      store.cutAlong(square(120, 120, 80));
      expect(store.board().items.slice(1)).toMatchObject([
        { isScrap: true, paperBorder: false },
        { isScrap: false, paperBorder: true },
      ]);
    });
  });
});

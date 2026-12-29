import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import Konva from 'konva';

import { ImageItem, TextItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { BoardRepository } from '../../core/services/board-repository';
import { MemoryBoardRepository } from '../../core/services/memory-board-repository';
import { newBoard } from '../../core/services/new-board';
import { Toaster } from '../../core/services/toaster';
import { BoardExporter } from './board-exporter';
import { WORDS_MESSAGE } from './cut-pictures';
import { EditorPage } from './editor-page';
import { centerOf } from './items';
import { CUT_MESSAGES } from './lasso';
import { pictureMessages } from './picture-files';
import { PictureReader } from './picture-reader';
import { TOO_LONG } from './text-bar';

describe('EditorPage', () => {
  const save = vi.fn();

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close: vi.fn() }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: BoardRepository, useValue: new MemoryBoardRepository() },
        { provide: AssetLibrary, useValue: { save, screenCopy: async () => new Blob() } },
        {
          provide: PictureReader,
          useValue: {
            read: async () => ({ pixelWidth: 400, pixelHeight: 200, screen: new Blob() }),
          },
        },
      ],
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function setup() {
    const fixture = TestBed.createComponent(EditorPage);
    fixture.componentRef.setInput('board', newBoard('Trip', 'landscape'));
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const button = (label: string) =>
      element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const view = element.querySelector<HTMLElement>('app-board-view')!;
    const [stage] = Konva.stages;
    const store = fixture.componentInstance['store'];
    /** Waits for added pictures to be saved, placed and loaded. */
    const settle = async (count: number) => {
      await vi.waitFor(() => {
        expect(store.placeholders()).toHaveLength(0);
        expect(store.board().items).toHaveLength(count);
      });
      await fixture.whenStable();
    };
    return { fixture, element, button, view, stage, store, settle };
  }

  const picture = (name = 'a.png') => new File(['x'], name, { type: 'image/png' });

  /** jsdom has no DragEvent or ClipboardEvent. */
  function transferEvent(
    type: string,
    { files = [] as File[], uri = '', x = 0, y = 0, key = 'dataTransfer' } = {},
  ) {
    const types = [...(files.length ? ['Files'] : []), ...(uri ? ['text/uri-list'] : [])];
    const getData = (format: string) => (format === 'text/uri-list' ? uri : '');
    return Object.assign(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }),
      {
        [key]: { files, types, getData, dropEffect: 'none' },
      },
    );
  }

  const space = (type: string) =>
    new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true });

  it('draws the background the person picks', async () => {
    const { fixture, element, button, stage } = await setup();
    const rect = stage.findOne<Konva.Rect>('Rect')!;
    expect(rect.size()).toEqual({ width: 1600, height: 1200 });

    button('Sky').click();
    await fixture.whenStable();
    expect(rect.fill()).toBe('#cbe2f3');
    expect(button('Sky').getAttribute('aria-pressed')).toBe('true');

    const custom = element.querySelector<HTMLInputElement>('input[type=color]')!;
    custom.value = '#123456';
    custom.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(rect.fill()).toBe('#123456');
    expect(rect.size()).toEqual({ width: 1600, height: 1200 });
  });

  it('pans only while space is held', async () => {
    const { fixture, view, stage } = await setup();
    const drag = async () => {
      const pointer = { pointerId: 1, button: 0, bubbles: true };
      view.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, clientX: 10, clientY: 10 }));
      view.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: 40, clientY: 25 }));
      view.dispatchEvent(new PointerEvent('pointerup', pointer));
      await fixture.whenStable();
    };
    const start = stage.position();
    await drag();
    expect(stage.position()).toEqual(start);

    document.body.dispatchEvent(space('keydown'));
    await drag();
    expect(stage.position()).toEqual({ x: start.x + 30, y: start.y + 15 });

    const panned = stage.position();
    document.body.dispatchEvent(space('keyup'));
    await drag();
    expect(stage.position()).toEqual(panned);
  });

  it('leaves space alone on a focused button unless the pointer is over the board', async () => {
    const { button, view } = await setup();
    const onButton = space('keydown');
    button('Zoom in').dispatchEvent(onButton);
    expect(onButton.defaultPrevented).toBe(false);

    view.dispatchEvent(new PointerEvent('pointerenter'));
    const overBoard = space('keydown');
    button('Zoom in').dispatchEvent(overBoard);
    expect(overBoard.defaultPrevented).toBe(true);
  });

  it('removes the Konva stage and size observer when the page is left', async () => {
    const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
    const { fixture, view } = await setup();
    expect(Konva.stages).toHaveLength(1);
    fixture.destroy();
    expect(Konva.stages).toHaveLength(0);
    expect(view.querySelector('canvas')).toBeNull();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  describe('words', () => {
    async function setupWords() {
      const page = await setup();
      const { fixture, element, store } = page;
      const press = async (key: string, target: Element = document.body, init = {}) => {
        const event = new KeyboardEvent('keydown', {
          key,
          bubbles: true,
          cancelable: true,
          ...init,
        });
        target.dispatchEvent(event);
        await fixture.whenStable();
        return event;
      };
      const field = () => element.querySelector<HTMLTextAreaElement>('app-text-editor textarea');
      const type = async (text: string) => {
        field()!.value = text;
        field()!.dispatchEvent(new Event('input'));
        await fixture.whenStable();
      };
      const start = async (style = 'Plain text') => {
        await press('t');
        [...element.querySelectorAll<HTMLElement>('app-add-words [role=menuitem]')]
          .find((choice) => choice.textContent?.trim() === style)!
          .click();
        await vi.waitFor(() => expect(store.editedText()).not.toBeNull());
        await fixture.whenStable();
      };
      return { ...page, press, field, type, start };
    }

    it('starts with T, ready to type, and finishes with Escape', async () => {
      const { press, field, type, start, store, stage } = await setupWords();
      await start();
      expect(document.activeElement).toBe(field());
      await type('Hello');
      expect((await press('Escape', field()!)).defaultPrevented).toBe(true);
      expect(field()).toBeNull();
      expect(store.board().items).toMatchObject([{ kind: 'text', text: 'Hello' }]);
      expect(stage.findOne('.text')!.visible()).toBe(true);
    });

    it('keeps shortcuts away from the board while a style is picked', async () => {
      const { element, press, store } = await setupWords();
      store.setBackground({ kind: 'color', value: '#ffffff' });
      await press('t');
      const board = store.board();
      await press('z', document.body, { metaKey: true });
      expect(store.board()).toBe(board);
      await press('Escape', element.querySelector('app-add-words app-menu')!);
      expect(element.querySelector('app-add-words app-menu')).toBeNull();
      expect(store.editedText()).toBeNull();
    });

    it('draws magazine letters while they are typed, up to the limit', async () => {
      const { press, field, type, start, store, stage } = await setupWords();
      await start('Magazine cutout');
      expect(document.activeElement).toBe(field());
      expect(field()!.maxLength).toBe(40);
      await type('Hello');
      const node = stage.findOne<Konva.Shape>('.text')!;
      expect(node.visible()).toBe(true);
      expect(node.getAttr('item').text).toBe('Hello');
      expect(store.board().items).toEqual([]);
      await press('Escape', field()!);
      expect(store.board().items).toMatchObject([{ style: 'magazine', text: 'Hello' }]);
    });

    it('switches styles while typing, and says when the text is too long', async () => {
      const { fixture, element, field, type, start, store } = await setupWords();
      const show = vi.spyOn(TestBed.inject(Toaster), 'show');
      const pick = async (style: string) => {
        [...element.querySelectorAll<HTMLElement>('app-text-bar button')]
          .find((choice) => choice.textContent?.trim() === style)!
          .click();
        await fixture.whenStable();
      };
      await start('Note');
      await type('x'.repeat(41));
      await pick('Magazine cutout');
      expect(show).toHaveBeenCalledWith(TOO_LONG);
      expect(store.editedText()?.style).toBe('note');
      await type('Hello');
      await pick('Magazine cutout');
      expect(field()!.value).toBe('Hello');
      expect(document.activeElement).toBe(field());
      const { seed } = store.editedText()!;
      await pick('Shuffle');
      expect(store.editedText()!.seed).not.toBe(seed);
    });

    it('keeps shortcuts away from the board while someone types', async () => {
      const { press, field, type, start, store } = await setupWords();
      store.setBackground({ kind: 'color', value: '#ffffff' });
      await start();
      await type('Hello');
      const board = store.board();
      for (const key of ['t', 'v', 'l', 'c', '?', ']', 'Delete', 'ArrowLeft', 'Enter']) {
        expect((await press(key, field()!)).defaultPrevented).toBe(false);
      }
      await press('z', field()!, { metaKey: true });
      // Also with the focus on a font or color.
      await press('z', document.body, { metaKey: true });
      expect(store.board()).toBe(board);
      expect(store.editedText()?.text).toBe('Hello');
    });

    it('keeps editing while a color is picked, and finishes on a press elsewhere', async () => {
      const { fixture, button, field, type, start, store } = await setupWords();
      await start();
      await type('Hello');
      button('Violet text').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      button('Violet text').click();
      await fixture.whenStable();
      expect(field()).not.toBeNull();
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await fixture.whenStable();
      expect(field()).toBeNull();
      expect(store.board().items).toMatchObject([{ text: 'Hello', color: '#6a4dbd' }]);
    });

    it('opens words again with a double click, and hides the drawn ones meanwhile', async () => {
      const { fixture, press, field, type, start, stage } = await setupWords();
      await start();
      await type('Hello');
      await press('Escape', field()!);
      const node = stage.findOne<Konva.Shape>('.text')!;
      node.fire('pointerdblclick', { evt: new MouseEvent('pointerup') }, true);
      await fixture.whenStable();
      expect(field()!.value).toBe('Hello');
      expect(node.visible()).toBe(false);
    });

    it('rewraps when a side is dragged, and scales when a corner is', async () => {
      const { fixture, press, field, type, start, store, stage } = await setupWords();
      await start();
      await type('Dream big');
      await press('Escape', field()!);
      const [before] = store.board().items as TextItem[];
      const transformer = stage.findOne<Konva.Transformer>('Transformer')!;
      const node = transformer.nodes()[0];
      const anchor = vi.spyOn(transformer, 'getActiveAnchor');

      anchor.mockReturnValue('middle-right');
      node.scaleX(200 / before.width);
      transformer.fire('transform');
      transformer.fire('transformend');
      await fixture.whenStable();
      const [narrow] = store.board().items as TextItem[];
      expect(narrow.width).toBeCloseTo(200);
      expect(narrow.fontSize).toBeCloseTo(before.fontSize);
      expect(narrow.height).toBeCloseTo(before.height * 2);

      anchor.mockReturnValue('bottom-right');
      node.scale({ x: 1.5, y: 1.5 });
      transformer.fire('transform');
      transformer.fire('transformend');
      const [large] = store.board().items as TextItem[];
      expect(large.width).toBeCloseTo(300);
      expect(large.fontSize).toBeCloseTo(before.fontSize * 1.5);
      expect(large.height).toBeCloseTo(narrow.height * 1.5);
    });

    it('says that words cannot be cut, from the keys and the buttons', async () => {
      const { button, press, field, type, start, store } = await setupWords();
      const show = vi.spyOn(TestBed.inject(Toaster), 'show');
      await start();
      await type('Hello');
      await press('Escape', field()!);
      await press('l');
      await press('c');
      button('Lasso').click();
      expect(show.mock.calls).toEqual([[WORDS_MESSAGE], [WORDS_MESSAGE], [WORDS_MESSAGE]]);
      expect(store.cutter()).toBeNull();
    });
  });

  describe('pictures', () => {
    it('lands a dropped picture under the cursor after zooming', async () => {
      const { button, view, store, settle } = await setup();
      button('Zoom in').click();
      view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 300, y: 250 }));
      await settle(1);
      const { scale, x, y } = store.view();
      const center = centerOf(store.board().items[0]);
      expect(center.x * scale + x).toBeCloseTo(300);
      expect(center.y * scale + y).toBeCloseTo(250);
      expect(save.mock.calls[0][0].source).toBe('upload');
    });

    it('puts a drop beside the board, or a paste, in the middle', async () => {
      const { element, store, settle } = await setup();
      element
        .querySelector('aside')!
        .dispatchEvent(transferEvent('drop', { files: [picture()], x: 5, y: 5 }));
      await settle(1);
      expect(centerOf(store.board().items[0])).toEqual({ x: 800, y: 600 });

      document.body.dispatchEvent(
        transferEvent('paste', { files: [picture()], key: 'clipboardData' }),
      );
      await settle(2);
      expect(centerOf(store.board().items[1])).not.toEqual({ x: 800, y: 600 });
      expect(save.mock.calls[1][0].source).toBe('paste');
    });

    it('pastes at the pointer after zooming, without stacking, and in the middle once it leaves', async () => {
      const { button, view, store, settle } = await setup();
      const paste = () =>
        document.body.dispatchEvent(
          transferEvent('paste', { files: [picture()], key: 'clipboardData' }),
        );
      button('Zoom in').click();
      view.dispatchEvent(new PointerEvent('pointerenter', { clientX: 10, clientY: 10 }));
      view.dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 250 }));
      paste();
      await settle(1);
      const { scale, x, y } = store.view();
      const first = centerOf(store.board().items[0]);
      expect(first.x * scale + x).toBeCloseTo(300);
      expect(first.y * scale + y).toBeCloseTo(250);

      paste();
      await settle(2);
      const second = centerOf(store.board().items[1]);
      expect(second.x).toBeCloseTo(first.x + 40);
      expect(second.y).toBeCloseTo(first.y + 40);

      view.dispatchEvent(new PointerEvent('pointerleave'));
      const middle = store.visibleCenter();
      paste();
      await settle(3);
      const third = centerOf(store.board().items[2]);
      expect(third.x).toBeCloseTo(middle.x);
      expect(third.y).toBeCloseTo(middle.y);
    });

    it('keeps the tape in hand when a picture is pasted', async () => {
      const { store, settle } = await setup();
      store.pickTape('black');
      document.body.dispatchEvent(
        transferEvent('paste', { files: [picture()], key: 'clipboardData' }),
      );
      await settle(1);
      expect(store.tape()).toBe('black');
      // Keys must not change the picture while tape is being laid.
      expect(store.selection()).toEqual([]);
    });

    it('never lets the browser open a dropped file, even outside the editor', async () => {
      const { store } = await setup();
      const over = transferEvent('dragover', { files: [picture()] });
      const drop = transferEvent('drop', { files: [picture()] });
      document.body.dispatchEvent(over);
      document.body.dispatchEvent(drop);
      expect(over.defaultPrevented && drop.defaultPrevented).toBe(true);
      expect(store.placeholders()).toHaveLength(0);
    });

    it('explains what to do with a picture from another website', async () => {
      const { view, store } = await setup();
      const show = vi.spyOn(TestBed.inject(Toaster), 'show');
      view.dispatchEvent(
        transferEvent('drop', { files: [picture()], uri: 'https://example.com/a.png' }),
      );
      expect(show).toHaveBeenCalledWith(pictureMessages.webPicture);
      expect(store.placeholders()).toHaveLength(0);
    });

    it('shows the drop message only while files are over the editor', async () => {
      const { fixture, view } = await setup();
      const files = [picture()];
      expect(view.textContent).toContain('Drop pictures here');
      view.dispatchEvent(transferEvent('dragenter', { files }));
      await fixture.whenStable();
      expect(view.textContent).toContain("Drop it like it's washi");

      const surface = view.querySelector('.surface')!;
      surface.dispatchEvent(transferEvent('dragenter', { files }));
      view.dispatchEvent(transferEvent('dragleave', { files }));
      await fixture.whenStable();
      expect(view.textContent).toContain("Drop it like it's washi");

      surface.dispatchEvent(transferEvent('dragleave', { files }));
      await fixture.whenStable();
      expect(view.textContent).not.toContain("Drop it like it's washi");
    });

    it('keeps a loaded picture reachable by the pointer', async () => {
      const { view, stage, settle } = await setup();
      view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 300, y: 250 }));
      await settle(1);
      const image = stage.findOne<Konva.Image>('Image')!;
      await vi.waitFor(() => expect(image.image()).toBeDefined());
      expect(image.fill()).toBeUndefined();
      expect(image.fillEnabled()).toBe(true);
    });

    it('handles shortcuts, except in a text field', async () => {
      const { element, view, store, settle } = await setup();
      view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 300, y: 250 }));
      await settle(1);
      const press = (
        key: string,
        init: KeyboardEventInit = {},
        target: Element = document.body,
      ) => {
        const event = new KeyboardEvent('keydown', {
          key,
          bubbles: true,
          cancelable: true,
          ...init,
        });
        target.dispatchEvent(event);
        return event;
      };
      const field = document.createElement('input');
      element.append(field);
      press('Backspace', {}, field);
      expect(store.board().items).toHaveLength(1);

      const { x } = store.board().items[0];
      press('ArrowRight', { shiftKey: true });
      expect(store.board().items[0].x).toBeCloseTo(x + 10);
      press('d', { metaKey: true });
      press('d', { metaKey: true, repeat: true });
      expect(store.board().items).toHaveLength(2);
      press('Delete');
      expect(store.board().items).toHaveLength(1);
      // Nothing is selected now, but the browser must still not bookmark the page.
      expect(press('d', { ctrlKey: true }).defaultPrevented).toBe(true);
      expect(press('ArrowDown').defaultPrevented).toBe(false);
    });

    describe('clipboard, view and drag shortcuts', () => {
      async function setupPicture() {
        const page = await setup();
        page.view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 500, y: 400 }));
        await page.settle(1);
        const { fixture, stage } = page;
        const press = (key: string, init: KeyboardEventInit = {}) => {
          const event = new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
            ...init,
          });
          document.body.dispatchEvent(event);
          return event;
        };
        let data = new Map<string, string>();
        const clipboard = (type: string, target: Element = document.body) => {
          const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
            clipboardData: {
              files: [],
              getData: (format: string) => data.get(format) ?? '',
              setData: (format: string, value: string) => (data = new Map([[format, value]])),
            },
          });
          target.dispatchEvent(event);
          return event;
        };
        const mouse = (type: string, x: number, y: number, init: MouseEventInit = {}) =>
          window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, ...init }));
        /** Drags the first picture by (60, 20) screen pixels. Released by the caller. */
        const drag = async (init: MouseEventInit) => {
          const node = stage.findOne<Konva.Image>('Image')!;
          stage.setPointersPositions(new MouseEvent('mousedown', { clientX: 500, clientY: 400 }));
          node.startDrag();
          mouse('mousemove', 560, 420, init);
          await fixture.whenStable();
        };
        const drop = async () => {
          mouse('mouseup', 560, 420);
          await fixture.whenStable();
        };
        return { ...page, press, clipboard, drag, drop, setData: (d: typeof data) => (data = d) };
      }

      it('copies and pastes a step further each time, and undoes each paste', async () => {
        const { store, clipboard } = await setupPicture();
        const [original] = store.board().items;
        expect(clipboard('copy').defaultPrevented).toBe(true);
        clipboard('paste');
        clipboard('paste');
        const xs = store.board().items.map(({ x }) => x - original.x);
        expect(xs[1]).toBeCloseTo(24);
        expect(xs[2]).toBeCloseTo(48);
        expect(store.selection()).toEqual([store.board().items[2].id]);
        store.undo();
        store.undo();
        expect(store.board().items).toEqual([original]);
      });

      it('pastes copied items at the pointer, without stacking, as one undo step each', async () => {
        const { view, store, clipboard } = await setupPicture();
        const [original] = store.board().items;
        clipboard('copy');
        view.dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 250 }));
        clipboard('paste');
        const { scale, x, y } = store.view();
        const first = centerOf(store.board().items[1]);
        expect(first.x * scale + x).toBeCloseTo(300);
        expect(first.y * scale + y).toBeCloseTo(250);
        clipboard('paste');
        const second = centerOf(store.board().items[2]);
        expect(second.x).toBeCloseTo(first.x + 40);
        expect(second.y).toBeCloseTo(first.y + 40);
        store.undo();
        store.undo();
        expect(store.board().items).toEqual([original]);
      });

      it('keeps the arrangement of several items pasted at the pointer', async () => {
        const { view, store, clipboard } = await setupPicture();
        store.copyItemsTo([store.board().items[0].id], 100, 60);
        store.selectAll();
        clipboard('copy');
        view.dispatchEvent(new PointerEvent('pointermove', { clientX: 400, clientY: 350 }));
        clipboard('paste');
        const point = view.getBoundingClientRect();
        const { scale, x, y } = store.view();
        const [a, b] = store.board().items.slice(2).map(centerOf);
        expect(b.x - a.x).toBeCloseTo(100);
        expect(b.y - a.y).toBeCloseTo(60);
        expect(((a.x + b.x) / 2) * scale + x).toBeCloseTo(400 - point.left);
        expect(((a.y + b.y) / 2) * scale + y).toBeCloseTo(350 - point.top);
      });

      it('keeps the tape in hand when copied items are pasted', async () => {
        const { store, clipboard } = await setupPicture();
        clipboard('copy');
        store.pickTape('black');
        clipboard('paste');
        expect(store.board().items).toHaveLength(2);
        expect(store.tape()).toBe('black');
        expect(store.selection()).toEqual([]);
      });

      it('cuts, and pastes back in the same place', async () => {
        const { store, clipboard } = await setupPicture();
        const [original] = store.board().items;
        clipboard('cut');
        expect(store.board().items).toHaveLength(0);
        clipboard('paste');
        expect(store.board().items).toEqual([{ ...original, id: expect.any(String) }]);
      });

      it('leaves the clipboard alone in a field, without a selection, or after another copy', async () => {
        const { element, store, clipboard, setData } = await setupPicture();
        const field = document.createElement('input');
        element.append(field);
        expect(clipboard('cut', field).defaultPrevented).toBe(false);
        clipboard('copy');
        expect(clipboard('paste', field).defaultPrevented).toBe(false);
        setData(new Map([['text/plain', 'copied elsewhere']]));
        expect(clipboard('paste').defaultPrevented).toBe(false);
        store.select([]);
        expect(clipboard('copy').defaultPrevented).toBe(false);
        expect(store.board().items).toHaveLength(1);
      });

      it('zooms, fits, selects all and puts tools away with keys', async () => {
        const { element, store, press } = await setupPicture();
        const fitted = store.zoomPercent();
        expect(press('=', { metaKey: true }).defaultPrevented).toBe(true);
        expect(store.zoomPercent()).toBeGreaterThan(fitted);
        press('0', { metaKey: true });
        expect(store.zoomPercent()).toBe(100);
        press('!', { code: 'Digit1', shiftKey: true });
        expect(store.zoomPercent()).toBe(fitted);
        press('-', { ctrlKey: true });
        expect(store.zoomPercent()).toBeLessThan(fitted);

        store.pickTape('black');
        press('v');
        expect(store.tape()).toBeNull();
        expect(press('a', { metaKey: true }).defaultPrevented).toBe(true);
        expect(store.selection()).toEqual([store.board().items[0].id]);
        press('l');
        press('v');
        expect(store.cutter()).toBeNull();
        expect(store.selection()).toHaveLength(1);

        const field = document.createElement('input');
        element.append(field);
        const typed = new KeyboardEvent('keydown', {
          key: 'a',
          metaKey: true,
          bubbles: true,
          cancelable: true,
        });
        field.dispatchEvent(typed);
        expect(typed.defaultPrevented).toBe(false);
      });

      it('zooms to the pointer with Ctrl+scroll, and leaves plain scrolling alone', async () => {
        const { view, store } = await setupPicture();
        const scroll = (init: WheelEventInit) => {
          const event = new WheelEvent('wheel', {
            deltaY: -10,
            clientX: 300,
            clientY: 250,
            bubbles: true,
            cancelable: true,
            ...init,
          });
          view.dispatchEvent(event);
          return event;
        };
        const before = store.view();
        expect(scroll({}).defaultPrevented).toBe(false);
        expect(store.view()).toEqual(before);
        expect(scroll({ ctrlKey: true }).defaultPrevented).toBe(true);
        const after = store.view();
        expect(after.scale).toBeGreaterThan(before.scale);
        expect((300 - after.x) / after.scale).toBeCloseTo((300 - before.x) / before.scale);
        expect((250 - after.y) / after.scale).toBeCloseTo((250 - before.y) / before.scale);
      });

      it('drags in a straight line with Shift', async () => {
        const { store, drag, drop } = await setupPicture();
        const [before] = store.board().items;
        const { scale } = store.view();
        await drag({ shiftKey: true });
        await drop();
        const [after] = store.board().items;
        expect(after.x - before.x).toBeCloseTo(60 / scale);
        expect(after.y).toBeCloseTo(before.y);
      });

      it('drags out a copy with Alt, leaving the original, as one step', async () => {
        const { stage, store, press, drag, drop } = await setupPicture();
        const before = store.board();
        const [original] = before.items;
        const { scale } = store.view();
        await drag({ altKey: true });
        expect(stage.find('Image')).toHaveLength(2);
        press('Delete');
        expect(store.board()).toBe(before);
        await drop();
        const [first, copy, ...others] = store.board().items;
        expect(others).toEqual([]);
        expect(first).toEqual(original);
        expect(copy.x - original.x).toBeCloseTo(60 / scale);
        expect(copy.y - original.y).toBeCloseTo(20 / scale);
        expect(store.selection()).toEqual([copy.id]);
        expect(stage.findOne(`#${original.id}`)!.x()).toBeCloseTo(original.x);
        expect(stage.find('Image')).toHaveLength(2);
        store.undo();
        expect(store.board()).toBe(before);
      });
    });

    it('undoes and redoes with keys and buttons', async () => {
      const { fixture, element, button, view, stage, store, settle } = await setup();
      const press = (key: string, init: KeyboardEventInit, target: Element = document.body) => {
        const event = new KeyboardEvent('keydown', {
          key,
          bubbles: true,
          cancelable: true,
          ...init,
        });
        target.dispatchEvent(event);
        return event;
      };
      expect(button('Undo').disabled && button('Redo').disabled).toBe(true);
      // Even with nothing to undo, the browser must not act on the keys.
      expect(press('z', { metaKey: true }).defaultPrevented).toBe(true);

      view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 300, y: 250 }));
      await settle(1);
      const { x } = store.board().items[0];
      press('ArrowRight', {});
      press('ArrowRight', { repeat: true });
      press('ArrowRight', { repeat: true });
      expect(store.board().items[0].x).toBeCloseTo(x + 3);

      press('z', { metaKey: true });
      expect(store.board().items[0].x).toBe(x);
      press('Z', { metaKey: true, shiftKey: true });
      expect(store.board().items[0].x).toBeCloseTo(x + 3);
      press('z', { ctrlKey: true });
      press('y', { ctrlKey: true });
      expect(store.board().items[0].x).toBeCloseTo(x + 3);
      expect(press('y', { metaKey: true }).defaultPrevented).toBe(false);

      const field = document.createElement('input');
      element.append(field);
      expect(press('z', { metaKey: true }, field).defaultPrevented).toBe(false);
      expect(store.board().items[0].x).toBeCloseTo(x + 3);

      const node = stage.findOne<Konva.Image>('Image')!;
      const dragging = vi.spyOn(node, 'isDragging').mockReturnValue(true);
      press('z', { metaKey: true });
      expect(store.board().items[0].x).toBeCloseTo(x + 3);
      dragging.mockRestore();

      await fixture.whenStable();
      button('Undo').click();
      button('Undo').click();
      await settle(0);
      expect(stage.findOne('Image')).toBeUndefined();
      expect(button('Undo').disabled).toBe(true);
      button('Redo').click();
      await settle(1);
      await vi.waitFor(() => expect(stage.findOne<Konva.Image>('Image')?.image()).toBeDefined());
    });

    it('counts one visit to the color picker as one step', async () => {
      const { element, store } = await setup();
      const before = store.board();
      const custom = element.querySelector<HTMLInputElement>('input[type=color]')!;
      const pick = (value: string) => {
        custom.value = value;
        custom.dispatchEvent(new Event('input'));
      };
      pick('#111111');
      pick('#222222');
      custom.dispatchEvent(new Event('change'));
      const first = store.board();
      pick('#333333');
      store.undo();
      expect(store.board()).toBe(first);
      store.undo();
      expect(store.board()).toBe(before);
    });

    describe('tape', () => {
      const pointer = (type: string, clientX: number, clientY: number) =>
        new PointerEvent(type, { pointerId: 1, button: 0, bubbles: true, clientX, clientY });

      async function setupTape() {
        const page = await setup();
        const { element, fixture, stage, store } = page;
        const tapeButton = (name: string) =>
          [...element.querySelectorAll<HTMLButtonElement>('app-tape-tray button')].find((button) =>
            button.textContent!.includes(name),
          )!;
        const pick = async (name: string) => {
          tapeButton(name).click();
          await fixture.whenStable();
        };
        const drag = async (
          from: [number, number],
          to: [number, number],
          release = 'pointerup',
        ) => {
          stage.fire('pointerdown', { evt: pointer('pointerdown', ...from) });
          window.dispatchEvent(pointer('pointermove', ...to));
          await fixture.whenStable();
          const preview = stage.find('.tape').length;
          window.dispatchEvent(pointer(release, ...to));
          await fixture.whenStable();
          return preview;
        };
        const { scale, x, y } = store.view();
        const at = (boardX: number, boardY: number): [number, number] => [
          boardX * scale + x,
          boardY * scale + y,
        ];
        return { ...page, tapeButton, pick, drag, at };
      }

      it('lays the picked tape on top, selects it, and can undo it', async () => {
        const { view, stage, store, settle, tapeButton, pick, drag, at } = await setupTape();
        view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 300, y: 250 }));
        await settle(1);
        await pick('Blue clouds');
        expect(tapeButton('Blue clouds').getAttribute('aria-pressed')).toBe('true');
        expect(store.selection()).toEqual([]);

        expect(await drag(at(200, 300), at(600, 300))).toBe(1);
        const [, strip] = store.board().items;
        expect(strip).toMatchObject({ kind: 'tape', tapeId: 'blue-clouds', height: 56 });
        expect(strip.width).toBeCloseTo(400);
        expect(strip.y).toBeCloseTo(272);
        expect(store.selection()).toEqual([strip.id]);
        expect(store.tape()).toBeNull();
        const transformer = stage.findOne<Konva.Transformer>('Transformer')!;
        expect(transformer.enabledAnchors()).toEqual(['middle-left', 'middle-right']);

        store.undo();
        expect(store.board().items).toHaveLength(1);
      });

      it('lays nothing for a click, a cancelled drag or after Escape', async () => {
        const { stage, store, pick, drag, at } = await setupTape();
        await pick('Black');
        await drag(at(200, 300), at(200, 300));
        await drag(at(200, 300), at(600, 300), 'pointercancel');
        expect(store.board().items).toHaveLength(0);
        expect(stage.find('.tape')).toHaveLength(0);
        expect(store.tape()).toBe('black');

        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(store.tape()).toBeNull();
        await drag(at(200, 300), at(600, 300));
        expect(store.board().items).toHaveLength(0);
      });

      it('gets longer instead of stretching', async () => {
        const { stage, store, pick, drag, at } = await setupTape();
        await pick('Gray check');
        await drag(at(200, 300), at(600, 300));
        const node = stage.findOne<Konva.Shape>('.tape')!;
        const transformer = stage.findOne<Konva.Transformer>('Transformer')!;
        node.scaleX(2);
        transformer.fire('transform');
        expect(node.scaleX()).toBe(1);
        expect(node.width()).toBeCloseTo(800);
        transformer.fire('transformend');
        const [strip] = store.board().items;
        expect(strip.width).toBeCloseTo(800);
        expect(strip.height).toBe(56);
      });
    });

    describe('lasso', () => {
      const pointer = (type: string, clientX: number, clientY: number, pointerId = 1) =>
        new PointerEvent(type, { pointerId, button: 0, bubbles: true, clientX, clientY });

      async function setupLasso() {
        const page = await setup();
        const { view, fixture, stage, store, settle } = page;
        view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 500, y: 400 }));
        await settle(1);
        const press = async (key: string) => {
          document.body.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
          );
          await fixture.whenStable();
        };
        const [center] = store.board().items.map(centerOf);
        const { scale, x, y } = store.view();
        /** Draws a square around the middle of the picture, without letting go. */
        const draw = (half: number) => {
          const [cx, cy] = [center.x * scale + x, center.y * scale + y];
          stage.fire('pointerdown', { evt: pointer('pointerdown', cx - half, cy - half) });
          window.dispatchEvent(pointer('pointermove', cx + half, cy - half));
          window.dispatchEvent(pointer('pointermove', cx + half, cy + half));
          window.dispatchEvent(pointer('pointermove', cx - half, cy + half));
        };
        const release = async () => {
          window.dispatchEvent(pointer('pointerup', 0, 0));
          await fixture.whenStable();
        };
        return { ...page, press, draw, release };
      }

      it('cuts a hole in the picture and offers what to do with the scrap', async () => {
        const { element, fixture, stage, store, press, draw, release } = await setupLasso();
        await press('l');
        expect(element.textContent).toContain('Draw around the part');
        expect(stage.findOne<Konva.Transformer>('Transformer')!.visible()).toBe(false);
        expect(stage.findOne<Konva.Rect>('Rect')!.opacity()).toBeLessThan(1);
        draw(30);
        await release();

        const [scrap, cutout] = store.board().items as ImageItem[];
        expect(scrap.region![0]).toHaveLength(2);
        expect(cutout.region![0]).toHaveLength(1);
        const { scale } = store.view();
        const box = stage.findOne(`#${cutout.id}`)!.getClientRect({ skipTransform: true });
        // Tidying the line may move each side by a screen pixel.
        expect(Math.abs(box.width * scale - 60)).toBeLessThanOrEqual(2);
        expect(Math.abs(box.height * scale - 60)).toBeLessThanOrEqual(2);
        expect(stage.findOne<Konva.Rect>('Rect')!.opacity()).toBe(1);

        const button = [...element.querySelectorAll('button')].find((candidate) =>
          candidate.textContent!.includes('Delete scrap'),
        )!;
        button.click();
        await fixture.whenStable();
        expect(store.board().items).toEqual([cutout]);
        expect(element.textContent).not.toContain('Delete scrap');
      });

      it('crops with C, then borders, restores and undoes with buttons', async () => {
        const { element, button, fixture, stage, store, press, draw, release } = await setupLasso();
        const before = store.board();
        const click = async (text: string) => {
          [...element.querySelectorAll('button')]
            .find((candidate) => candidate.textContent!.includes(text))!
            .click();
          await fixture.whenStable();
        };
        await press('l');
        await press('c');
        expect(button('Crop').getAttribute('aria-pressed')).toBe('true');
        expect(button('Lasso').getAttribute('aria-pressed')).toBe('false');
        expect(element.textContent).toContain('part you want to keep');
        // Only where the drag starts and ends counts, not the way in between.
        draw(30);
        window.dispatchEvent(pointer('pointermove', 5000, 5000));
        await release();

        const [cropped, ...others] = store.board().items as ImageItem[];
        expect(others).toEqual([]);
        expect(cropped.region).toHaveLength(1);
        expect(cropped.region![0][0]).toHaveLength(4);
        expect(element.textContent).not.toContain('Clear all scraps');

        const node = stage.findOne<Konva.Image>(`#${cropped.id}`)!;
        expect(node.hasShadow()).toBe(false);
        await click('Add paper border');
        expect(node.hasShadow()).toBe(true);
        await click('Restore original');
        expect(store.board()).toEqual(before);
        expect(node.hasShadow()).toBe(false);
        expect(element.textContent).not.toContain('Restore original');
        for (let i = 0; i < 3; i++) {
          button('Undo').click();
        }
        expect(store.board()).toBe(before);
      });

      it('crops to a circle, and remembers the shape', async () => {
        const { button, fixture, store, press, draw, release } = await setupLasso();
        expect(button('Circle')).toBeNull();
        await press('c');
        expect(button('Rectangle').getAttribute('aria-pressed')).toBe('true');
        button('Circle').click();
        await fixture.whenStable();
        expect(button('Circle').getAttribute('aria-pressed')).toBe('true');
        draw(30);
        window.dispatchEvent(pointer('pointermove', 5000, 5000));
        await press('Escape');
        expect(store.cutter()).toBe('crop');
        draw(30);
        await release();
        // The last point of the drawn square is straight below the first.
        const [cropped] = store.board().items as ImageItem[];
        expect(cropped.region![0][0].length).toBeGreaterThan(50);
        expect(button('Circle')).toBeNull();
        await press('c');
        expect(button('Circle').getAttribute('aria-pressed')).toBe('true');
        store.undo();
        expect((store.board().items[0] as ImageItem).region).toBeNull();
      });

      it('counts the scraps and clears them', async () => {
        const { element, fixture, store, press, draw, release } = await setupLasso();
        await press('l');
        draw(30);
        await release();
        const clear = element.querySelector<HTMLButtonElement>('app-clear-scraps button')!;
        expect(clear.textContent).toContain('Clear all scraps (1)');
        clear.click();
        await fixture.whenStable();
        expect(store.board().items).toHaveLength(1);
        expect(element.querySelector('app-clear-scraps button')).toBeNull();
      });

      it('cancels the line with Escape first, and then the lasso', async () => {
        const { store, press, draw, release } = await setupLasso();
        await press('l');
        draw(30);
        await press('Escape');
        await release();
        expect(store.board().items).toHaveLength(1);
        expect(store.cutTarget()).not.toBeNull();
        await press('Escape');
        expect(store.cutTarget()).toBeNull();
        expect(store.selection()).toHaveLength(1);
      });

      it('explains itself without a picture or after a tiny shape, but not after a click', async () => {
        const { store, press, draw, release } = await setupLasso();
        const show = vi.spyOn(TestBed.inject(Toaster), 'show');
        await press('l');
        draw(0);
        await release();
        expect(show).not.toHaveBeenCalled();
        draw(4);
        await release();
        expect(show).toHaveBeenLastCalledWith(CUT_MESSAGES.tiny);
        store.select([]);
        await press('l');
        expect(show).toHaveBeenLastCalledWith(expect.stringContaining('Select one picture'));
      });
    });

    describe('layers', () => {
      async function setupThree() {
        const page = await setup();
        for (let count = 1; count <= 3; count++) {
          page.view.dispatchEvent(transferEvent('drop', { files: [picture()], x: 300, y: 250 }));
          await page.settle(count);
        }
        const { store, stage, fixture, element } = page;
        const [a, b, c] = store.board().items.map(({ id }) => id);
        const names = new Map([
          [a, 'a'],
          [b, 'b'],
          [c, 'c'],
        ]);
        const order = () =>
          store
            .board()
            .items.map(({ id }) => names.get(id))
            .join('');
        const press = (init: KeyboardEventInit, target: Element = document.body) => {
          const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
          target.dispatchEvent(event);
          return event;
        };
        const rightClick = async (target: Konva.Node) => {
          const evt = new MouseEvent('contextmenu', { cancelable: true, clientX: 40, clientY: 50 });
          target.fire('contextmenu', { evt }, true);
          await fixture.whenStable();
          return evt;
        };
        const node = (id: string) => stage.findOne<Konva.Image>(`#${id}`)!;
        const menu = () => element.querySelector<HTMLElement>('[role=menu]');
        return { ...page, a, b, c, order, press, rightClick, node, menu };
      }

      it('reorders with keys, on the canvas too, as undoable steps', async () => {
        const { fixture, a, store, order, press, node } = await setupThree();
        store.select([a]);
        press({ code: 'BracketRight', metaKey: true });
        expect(order()).toBe('bac');
        await fixture.whenStable();
        expect(node(a).zIndex()).toBe(1);
        press({ code: 'BracketRight' });
        expect(order()).toBe('bca');
        press({ code: 'BracketLeft', metaKey: true });
        press({ code: 'BracketLeft', metaKey: true, repeat: true });
        expect(order()).toBe('abc');
        store.undo();
        expect(order()).toBe('bca');
        store.undo();
        expect(order()).toBe('bac');
      });

      it('never lets Cmd+[ leave the page', async () => {
        const { element, order, press, store, rightClick, node, a } = await setupThree();
        const back = { code: 'BracketLeft', metaKey: true };
        store.select([]);
        expect(press(back).defaultPrevented).toBe(true);

        const field = document.createElement('input');
        element.append(field);
        store.select([a]);
        expect(press({ code: 'BracketRight', metaKey: true }, field).defaultPrevented).toBe(true);
        // Typing a bracket still works.
        expect(press({ code: 'BracketRight' }, field).defaultPrevented).toBe(false);

        await rightClick(node(a));
        expect(press({ code: 'BracketRight', metaKey: true }).defaultPrevented).toBe(true);
        expect(order()).toBe('abc');
      });

      it('opens a menu for the item that was right-clicked', async () => {
        const { fixture, a, store, order, rightClick, node, menu } = await setupThree();
        expect((await rightClick(node(a))).defaultPrevented).toBe(true);
        expect(store.selection()).toEqual([a]);
        const items = [...menu()!.querySelectorAll<HTMLButtonElement>('button')];
        expect(items.map((item) => item.disabled)).toEqual([false, true, false, true]);
        items[2].click();
        await fixture.whenStable();
        expect(order()).toBe('bca');
        expect(menu()).toBeNull();
      });

      it('keeps a multi-selection, and leaves empty space to the browser', async () => {
        const { a, b, store, stage, rightClick, node, menu } = await setupThree();
        store.select([a, b]);
        expect((await rightClick(stage)).defaultPrevented).toBe(false);
        expect(menu()).toBeNull();
        await rightClick(node(b));
        expect(store.selection()).toEqual([a, b]);
        expect(menu()).not.toBeNull();
      });

      it('shows the shortcuts with "?", and keeps other keys off the board meanwhile', async () => {
        // jsdom may not implement modal dialogs.
        const proto = HTMLDialogElement.prototype;
        const original = proto.showModal;
        proto.showModal = function () {
          this.setAttribute('open', '');
        };
        const { fixture, element, a, store, press } = await setupThree();
        store.select([a]);
        press({ key: '?', code: 'Slash', shiftKey: true });
        await fixture.whenStable();
        const dialog = element.querySelector<HTMLDialogElement>('app-shortcuts-dialog dialog')!;
        expect(dialog.open).toBe(true);
        expect(dialog.textContent).toContain('Bring to front');
        press({ key: 'Delete' });
        press({ key: 'Escape' });
        expect(store.board().items).toHaveLength(3);
        expect(store.selection()).toEqual([a]);
        proto.showModal = original;
      });
    });
  });

  describe('downloading', () => {
    const exportBoard = vi.fn();
    const details = vi.fn();
    let saved: string[];

    beforeEach(() => {
      saved = [];
      exportBoard.mockReset().mockResolvedValue(new Blob(['x']));
      details.mockReset().mockResolvedValue({ source: 'upload' });
      TestBed.overrideProvider(BoardExporter, { useValue: { export: exportBoard } });
      TestBed.overrideProvider(AssetLibrary, {
        useValue: { save, details, screenCopy: async () => new Blob() },
      });
      // jsdom has no object URLs or modal dialogs, and cannot download.
      URL.createObjectURL = () => 'blob:x';
      URL.revokeObjectURL = () => undefined;
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        saved.push(this.download);
      });
    });

    afterEach(() => vi.restoreAllMocks());

    async function openDownloads(items: Partial<ImageItem>[] = []) {
      const page = await setup();
      const { fixture, element, store } = page;
      const image: ImageItem = {
        id: 'a',
        kind: 'image',
        assetId: 'a',
        x: 100,
        y: 100,
        width: 100,
        height: 100,
        rotation: 0,
        region: null,
        isScrap: false,
        paperBorder: false,
      };
      store.open({
        ...store.board(),
        name: 'Big plans: 2027!',
        items: items.map((item) => ({ ...image, ...item })),
      });
      await fixture.whenStable();
      const area = element.querySelector<HTMLElement>('app-download-board')!;
      const press = async (label: string) => {
        [...area.querySelectorAll('button')]
          .find(({ textContent }) => textContent?.includes(label))!
          .click();
        await fixture.whenStable();
      };
      await press('Download');
      const dialog = area.querySelector('dialog')!;
      const status = () => area.querySelector('[role=status]')!.textContent!.trim();
      return { ...page, area, dialog, press, status };
    }

    it('saves a file named after the board and changes nothing else', async () => {
      const { dialog, press, store } = await openDownloads([{}]);
      store.select(['a']);
      const [board, view] = [store.board(), store.view()];

      await press('PNG');
      expect(saved).toEqual(['big-plans-2027.png']);
      expect(exportBoard).toHaveBeenCalledWith(
        board,
        'png',
        expect.objectContaining({ longSide: 3000, withScraps: false }),
      );
      expect(dialog.open).toBe(false);
      expect(store.board()).toBe(board);
      expect(store.view()).toEqual(view);
      expect(store.selection()).toEqual(['a']);
      expect(store.canUndo()).toBe(false);
    });

    it('offers scraps only when there are any, and leaves them out at first', async () => {
      const without = await openDownloads([{}]);
      expect(without.area.querySelector('input')).toBeNull();
      without.fixture.destroy();

      const { area, press, fixture } = await openDownloads([{ isScrap: true }]);
      const box = area.querySelector<HTMLInputElement>('input[type=checkbox]')!;
      expect(box.checked).toBe(false);
      box.click();
      await fixture.whenStable();
      await press('PDF');
      expect(exportBoard).toHaveBeenCalledWith(
        expect.anything(),
        'pdf',
        expect.objectContaining({ withScraps: true }),
      );
    });

    it.each([
      ['upload', false],
      ['paste', true],
      ['url', true],
    ])('for a picture from %s, shows the note: %s', async (source, shown) => {
      details.mockResolvedValue({ source });
      const { area } = await openDownloads([{}]);
      expect(area.textContent!.includes('For personal use.')).toBe(shown);
    });

    it('works on one download at a time, and tries again after a failure', async () => {
      let fail!: (reason: Error) => void;
      exportBoard.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
      const { area, press, status, fixture } = await openDownloads();
      const pdf = [...area.querySelectorAll('button')].find((b) => b.textContent?.includes('PDF'))!;
      pdf.click();
      pdf.click();
      await fixture.whenStable();
      expect(exportBoard).toHaveBeenCalledTimes(1);
      expect(status()).toBe('Wrapping up your board...');

      fail(new Error('broken'));
      await vi.waitFor(() => expect(status()).toBe("That didn't work. Try again?"));
      expect(saved).toEqual([]);

      await fixture.whenStable();
      await press('Try again');
      expect(saved).toEqual(['big-plans-2027.pdf']);
    });

    it('saves nothing after the dialog is closed', async () => {
      let finish!: (file: Blob) => void;
      exportBoard.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      const { area, press, fixture } = await openDownloads();
      await press('PNG');
      area.querySelector<HTMLButtonElement>('button[aria-label=Close]')!.click();
      await fixture.whenStable();
      expect(exportBoard.mock.calls[0][2].signal.aborted).toBe(true);
      finish(new Blob(['x']));
      await fixture.whenStable();
      expect(saved).toEqual([]);
    });

    it('waits for pictures that are still being added', async () => {
      const { fixture, element, store } = await setup();
      store.showPlaceholders([{ id: 'p', center: { x: 1, y: 1 } }]);
      await fixture.whenStable();
      const button = element.querySelector<HTMLButtonElement>('app-download-board button')!;
      expect(button.disabled).toBe(true);
    });
  });
});

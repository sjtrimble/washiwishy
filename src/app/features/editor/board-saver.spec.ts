import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Board } from '../../core/models/board';
import { BoardRepository } from '../../core/services/board-repository';
import { MemoryBoardRepository } from '../../core/services/memory-board-repository';
import { newBoard } from '../../core/services/new-board';
import { Toaster } from '../../core/services/toaster';
import { BoardCanvas } from './board-canvas';
import { BoardSaver, SAVE_FAILED } from './board-saver';
import { EditorStore } from './editor-store';

describe('BoardSaver', () => {
  const board: Board = { ...newBoard('Trip', 'square'), updatedAt: '2020-01-01T00:00:00.000Z' };
  let repository: MemoryBoardRepository;
  let ready: ReturnType<typeof signal<boolean>>;
  let store: EditorStore;
  let saver: BoardSaver;

  const paint = (value: string) => store.setBackground({ kind: 'color', value });
  const savedColor = () => {
    const background = repository.boards.get(board.id)?.background;
    return background?.kind === 'color' ? background.value : null;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new MemoryBoardRepository([board]);
    ready = signal(true);
    TestBed.configureTestingModule({
      providers: [
        EditorStore,
        BoardSaver,
        { provide: BoardRepository, useValue: repository },
        { provide: BoardCanvas, useValue: { ready, thumbnail: async () => new Blob(['x']) } },
      ],
    });
    store = TestBed.inject(EditorStore);
    saver = TestBed.inject(BoardSaver);
    store.open(board);
    saver.start();
    TestBed.tick();
  });

  afterEach(() => vi.useRealTimers());

  it('saves nothing until something changes, but makes a thumbnail', async () => {
    await vi.advanceTimersByTimeAsync(1000);
    expect(repository.boards.get(board.id)).toBe(board);
    expect(repository.thumbnails.has(board.id)).toBe(true);
    expect(saver.status()).toBe('saved');
  });

  it('saves at once, and says so after a pause', async () => {
    paint('#111111');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    expect(savedColor()).toBe('#111111');
    expect(repository.boards.get(board.id)!.updatedAt > board.updatedAt).toBe(true);
    expect(saver.status()).toBe('saving');
    expect(saver.hasUnsaved()).toBe(false);

    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.status()).toBe('saved');
  });

  it('saves changes made during a save, skipping those in between', async () => {
    const save = vi.spyOn(repository, 'save');
    let finish = () => undefined as void;
    save.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    for (const color of ['#111111', '#222222', '#333333']) {
      paint(color);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
    }
    expect(save).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(2);
    expect(savedColor()).toBe('#333333');
    expect(saver.status()).toBe('saved');
  });

  it('flushes a change nobody noticed yet', async () => {
    paint('#111111');
    expect(await saver.flush()).toBe(true);
    expect(savedColor()).toBe('#111111');
    expect(saver.status()).toBe('saved');
  });

  it('reports a failure once, and can try again', async () => {
    const show = vi.spyOn(TestBed.inject(Toaster), 'show');
    const save = vi.spyOn(repository, 'save').mockRejectedValue(new Error('full'));
    paint('#111111');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.status()).toBe('failed');
    expect(saver.hasUnsaved()).toBe(true);
    expect(await saver.flush()).toBe(false);
    expect(show.mock.calls).toEqual([[SAVE_FAILED, 'error']]);

    save.mockRestore();
    saver.retry();
    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.status()).toBe('saved');
    expect(savedColor()).toBe('#111111');
  });

  it('waits with the thumbnail until all pictures are there', async () => {
    ready.set(false);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(repository.thumbnails.size).toBe(0);
    ready.set(true);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(repository.thumbnails.size).toBe(1);
  });
});

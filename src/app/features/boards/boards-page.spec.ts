import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ImageItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { BoardRepository } from '../../core/services/board-repository';
import { MemoryBoardRepository } from '../../core/services/memory-board-repository';
import { newBoard } from '../../core/services/new-board';
import { Toaster } from '../../core/services/toaster';
import { DEFAULT_NAMES } from './board-names';
import { BoardsPage } from './boards-page';

describe('BoardsPage', () => {
  const picture: ImageItem = {
    kind: 'image',
    id: 'item',
    assetId: 'photo',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    region: null,
    isScrap: false,
    paperBorder: false,
  };
  const trip = {
    ...newBoard('Trip', 'landscape'),
    items: [picture],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const home = { ...newBoard('Home', 'square'), updatedAt: '2026-02-01T00:00:00.000Z' };

  // jsdom may not implement modal dialogs, so stand in for the two native methods.
  const proto = HTMLDialogElement.prototype;
  const original = { showModal: proto.showModal, close: proto.close };

  beforeEach(() => {
    proto.showModal = function () {
      this.setAttribute('open', '');
    };
    proto.close = function () {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => Object.assign(proto, original));

  async function setup(boards = [trip, home]) {
    const repository = new MemoryBoardRepository(boards);
    /** The assets in use at each cleanup. */
    const cleanups: string[][] = [];
    const deleteUnused = async (findUsed: () => Promise<ReadonlySet<string>>) => {
      cleanups.push([...(await findUsed())]);
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: BoardRepository, useValue: repository },
        { provide: AssetLibrary, useValue: { deleteUnused } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(BoardsPage);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const names = () => [...element.querySelectorAll('.name')].map((name) => name.textContent);
    /** Presses the button with this text, in the open dialog if there is one. */
    const press = async (text: string) => {
      const root = element.querySelector('dialog[open]') ?? element;
      [...root.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === text)!
        .click();
      await fixture.whenStable();
    };
    const choose = async (board: string, action: string) => {
      element.querySelector<HTMLElement>(`[aria-label="Options for ${board}"]`)!.click();
      await fixture.whenStable();
      await press(action);
    };
    const type = (text: string) => {
      const field = element.querySelector<HTMLInputElement>('dialog[open] input[type=text]')!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
    };
    return { element, fixture, repository, cleanups, navigate, names, press, choose, type };
  }

  it('lists boards with the latest change first', async () => {
    const { element, names, cleanups } = await setup();
    expect(names()).toEqual(['Home', 'Trip']);
    expect(element.querySelector('li a')!.getAttribute('href')).toBe(`/boards/${home.id}`);
    expect(cleanups).toEqual([['photo']]);
  });

  it('cheers people on when there are no boards', async () => {
    const { element } = await setup([]);
    const note = element.querySelector('li.note')!;
    expect([...note.children].map(({ tagName }) => tagName)).toEqual(['IMG', 'P', 'BUTTON']);
    expect(note.querySelector('img')!.alt).toBe('');
  });

  it('creates a landscape board with a default name, and opens it', async () => {
    const { repository, navigate, press } = await setup([]);
    await press('Make your first board');
    await press('Create board');
    const [board] = repository.boards.values();
    expect(board).toMatchObject({ name: DEFAULT_NAMES[0], width: 1600, height: 1200 });
    expect(navigate).toHaveBeenCalledWith(['/boards', board.id]);
  });

  it('creates a board with the chosen name and shape', async () => {
    const { element, repository, press, type } = await setup([]);
    await press('Make your first board');
    type(' Garden ');
    element.querySelector<HTMLInputElement>('input[value=portrait]')!.click();
    await press('Create board');
    const [board] = repository.boards.values();
    expect(board).toMatchObject({ name: 'Garden', preset: 'portrait', width: 1200, height: 1600 });
  });

  it('renames a board, and never leaves it without a name', async () => {
    const { element, repository, names, press, choose, type } = await setup();
    await choose('Trip', 'Rename');
    expect(element.querySelector<HTMLInputElement>('dialog[open] input')!.value).toBe('Trip');
    type('Road trip');
    await press('Rename');
    expect(names()).toEqual(['Road trip', 'Home']);
    expect(repository.boards.get(trip.id)).toMatchObject({ name: 'Road trip', items: [picture] });

    await choose('Road trip', 'Rename');
    type(' ');
    await press('Rename');
    expect(names()).toEqual([DEFAULT_NAMES[0], 'Home']);
  });

  it('duplicates a board with everything on it', async () => {
    const { repository, names, choose } = await setup();
    await choose('Trip', 'Duplicate');
    expect(names()).toEqual(['Trip copy', 'Home', 'Trip']);
    const copy = [...repository.boards.values()].find(({ name }) => name === 'Trip copy')!;
    expect(copy.id).not.toBe(trip.id);
    expect(copy.items).toEqual([picture]);
  });

  it('deletes only after asking, and then cleans up pictures', async () => {
    const { repository, names, press, choose, cleanups } = await setup();
    await choose('Trip', 'Delete');
    await press('Keep it');
    expect(names()).toEqual(['Home', 'Trip']);

    await choose('Trip', 'Delete');
    await press('Delete board');
    expect(names()).toEqual(['Home']);
    expect(repository.boards.has(trip.id)).toBe(false);
    expect(cleanups.at(-1)).toEqual([]);
  });

  it('says so when something fails', async () => {
    const { repository, names, choose } = await setup();
    const show = vi.spyOn(TestBed.inject(Toaster), 'show');
    vi.spyOn(repository, 'save').mockRejectedValue(new Error('full'));
    await choose('Trip', 'Duplicate');
    await vi.waitFor(() => expect(show).toHaveBeenCalledOnce());
    expect(names()).toEqual(['Home', 'Trip']);
  });
});

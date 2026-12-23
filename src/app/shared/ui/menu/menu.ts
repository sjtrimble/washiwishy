import {
  Component,
  DOCUMENT,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
} from '@angular/core';

/**
 * Pop-up list of actions at a point in the window. Fill it with appMenuItem buttons, show it with
 * `@if`, and remove it when it reports that it closed.
 */
@Component({
  selector: 'app-menu',
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  host: {
    role: 'menu',
    tabindex: '-1',
    '[attr.aria-label]': 'label()',
    '(keydown)': 'pressKey($event)',
    '(click)': 'choose($event)',
    // Keeps the focus, and so the keyboard, in the menu when a disabled item is pressed.
    '(mousedown)': '$event.preventDefault()',
    '(contextmenu)': '$event.preventDefault()',
    '(window:pointerdown)': 'pressOutside($event)',
    '(window:blur)': 'close()',
    '(window:resize)': 'close()',
  },
})
export class Menu {
  readonly label = input.required<string>();
  /** Position in the window, in pixels. The menu moves over when it would not fit there. */
  readonly at = input.required<{ x: number; y: number }>();
  readonly closed = output();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly focusedBefore = this.document.activeElement;

  constructor() {
    afterRenderEffect(() => {
      const { x, y } = this.at();
      const { offsetWidth, offsetHeight, style } = this.host;
      style.left = `${Math.max(0, Math.min(x, window.innerWidth - offsetWidth))}px`;
      style.top = `${Math.max(0, Math.min(y, window.innerHeight - offsetHeight))}px`;
      this.host.focus({ preventScroll: true });
    });
  }

  protected pressKey(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const items = [...this.host.querySelectorAll<HTMLElement>('[role=menuitem]:enabled')];
    const current = items.findIndex((item) => item === this.document.activeElement);
    switch (event.key) {
      case 'ArrowDown':
        items[(current + 1) % items.length]?.focus();
        break;
      case 'ArrowUp':
        items.at(current < 0 ? -1 : current - 1)?.focus();
        break;
      case 'Home':
        items[0]?.focus();
        break;
      case 'End':
        items.at(-1)?.focus();
        break;
      case 'Escape':
      case 'Tab':
        this.close();
        break;
      case 'Enter':
      case ' ':
        // The browser presses the focused item. The page behind must not react as well.
        event.stopPropagation();
        return;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  protected choose(event: Event): void {
    if (event.target instanceof Element && event.target.closest('[role=menuitem]')) {
      this.close();
    }
  }

  protected pressOutside(event: Event): void {
    if (!(event.target instanceof Node && this.host.contains(event.target))) {
      this.close();
    }
  }

  protected close(): void {
    if (
      this.host.contains(this.document.activeElement) &&
      this.focusedBefore instanceof HTMLElement
    ) {
      this.focusedBefore.focus({ preventScroll: true });
    }
    this.closed.emit();
  }
}

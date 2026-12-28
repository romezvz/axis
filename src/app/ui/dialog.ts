import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

let nextId = 0;

/**
 * Native modal <dialog>: focus trap, Escape and focus return come from the browser.
 * Mobile (< 768 px): a bottom sheet. Tablet and desktop: a centred modal, or, when opened with an
 * anchor, a panel just above that element (the ambient sounds menu).
 * Content is projected; give its heading the `titleId` for the accessible name.
 */
@Component({
  selector: 'app-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // No box of its own: a closed dialog must not take a cell in flex or grid layouts.
  host: { class: 'contents' },
  template: `
    <dialog
      #dialog
      class="app-dialog"
      [class]="anchored() ? 'anchored md:max-w-[16rem]' : sizes[size()]"
      [attr.aria-labelledby]="titleId"
      (close)="onClose()"
      (click)="onClick($event)"
    >
      <div
        [class]="anchored() ? 'p-1' : 'p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-6'"
      >
        <ng-content />
      </div>
    </dialog>
  `,
})
export class Dialog {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly closed = output<void>();

  readonly isOpen = signal(false);
  readonly titleId = `dialog-title-${nextId++}`;
  protected readonly sizes = { sm: 'md:max-w-sm', md: 'md:max-w-md', lg: 'md:max-w-lg' } as const;
  readonly anchored = signal(false);

  open(anchor?: HTMLElement): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) return;
    const desktop = matchMedia('(min-width: 768px)').matches;
    this.anchored.set(!!anchor && desktop);
    dialog.style.removeProperty('top');
    dialog.style.removeProperty('left');
    dialog.showModal();
    this.isOpen.set(true);
    if (anchor && desktop) this.placeAbove(dialog, anchor);
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  protected onClose(): void {
    this.isOpen.set(false);
    this.closed.emit();
  }

  /** A click on the dialog element itself is a click on the backdrop. */
  protected onClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  private placeAbove(dialog: HTMLDialogElement, anchor: HTMLElement): void {
    requestAnimationFrame(() => {
      const target = anchor.getBoundingClientRect();
      const box = dialog.getBoundingClientRect();
      const margin = 8;
      const left = Math.min(
        Math.max(margin, target.left + target.width / 2 - box.width / 2),
        innerWidth - box.width - margin,
      );
      const above = target.top - box.height - margin;
      const top =
        above >= margin
          ? Math.min(above, innerHeight - box.height - margin)
          : Math.min(target.bottom + margin, innerHeight - box.height - margin);
      dialog.style.left = `${left}px`;
      dialog.style.top = `${top}px`;
    });
  }
}

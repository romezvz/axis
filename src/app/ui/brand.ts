import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Symbol and wordmark for the current theme. Decorative: the parent gives the accessible name. */
@Component({
  selector: 'app-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex shrink-0 items-center gap-2 md:gap-3' },
  template: `
    <img
      src="/assets/axis-symbol-light.svg"
      alt=""
      width="24"
      height="24"
      class="size-6 rounded-sm dark:hidden"
    />
    <img
      src="/assets/axis-symbol-dark.svg"
      alt=""
      width="24"
      height="24"
      class="hidden size-6 rounded-sm dark:block"
    />
    <img
      src="/assets/axis-wordmark.svg"
      alt=""
      width="44"
      height="16"
      class="h-4 w-auto dark:hidden"
    />
    <img
      src="/assets/axis-wordmark-inverted.svg"
      alt=""
      width="44"
      height="16"
      class="hidden h-4 w-auto dark:block"
    />
  `,
})
export class Brand {}

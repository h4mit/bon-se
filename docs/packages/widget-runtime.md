# @metabase-workspace/meta/widget-runtime

Angular library that executes widgets inside a portal shell. It resolves installed and remote widgets, loads their scripts on demand, mounts their custom elements, injects context and configuration, and bridges DOM events back to Angular outputs.

The shared browser runtime owns the Angular, RxJS, and Teyf dependencies used
by remote widgets so feature bundles can externalize those packages.

## Overview

```
Consumer App (Angular)
  └── WidgetHostComponent          ← put this in your template
        ├── WidgetRegistryService  ← looks up the registration by widgetId
        ├── ScriptLoaderService    ← fetches the remote script (if needed)
        └── custom element         ← your widget renders here
```

## Installation

```sh
pnpm add @metabase-workspace/meta/widget-runtime @metabase-workspace/meta/widget-contracts
```

Within the monorepo both packages are resolved via TypeScript path aliases.

## Quick Start

### 1. Register widgets at bootstrap

Open your `app.config.ts` and register every widget the app needs before the first render:

```ts
// app.config.ts
import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { WidgetRegistryService } from '@metabase-workspace/meta/widget-runtime';

// Importing the widget file is a side-effect that defines the custom element
import './widgets/account-summary/account-summary.widget';

function registerWidgets(): void {
   const registry = inject(WidgetRegistryService);

   // Installed widget — already in the bundle
   registry.registerInstalled({
      widgetId: 'widget.account-summary',
      elementTag: 'mbw-account-summary'
   });

   // Remote widget — script is fetched at runtime
   registry.registerRemote({
      widgetId: 'widget.loan-overview',
      elementTag: 'mbw-loan-overview',
      scriptUrl: 'https://cdn.example.com/widgets/loan-overview/1.2.0/index.js',
      integrity: 'sha256-abc123==' // optional SRI
   });
}

export const appConfig: ApplicationConfig = {
   providers: [
      provideAppInitializer(registerWidgets)
      // ... other providers
   ]
};
```

### 2. Use `<lib-widget-host>` in a template

```ts
// page.component.ts
import { WidgetHostComponent } from '@metabase-workspace/meta/widget-runtime';
import { WidgetContext, WidgetHostEvent } from '@metabase-workspace/meta/widget-contracts';

@Component({
   imports: [WidgetHostComponent],
   template: ` <lib-widget-host widgetId="widget.account-summary" [context]="ctx" [config]="cfg" (widgetEvent)="onEvent($event)" /> `
})
export class PageComponent {
   ctx: WidgetContext = { locale: 'fa', dir: 'rtl', portalName: 'metabank', channel: 'web' };
   cfg = { showBalance: true };

   onEvent(event: WidgetHostEvent): void {
      if (event.type === 'navigate') {
         // handle portal navigation
      }
   }
}
```

That is all the consumer code needed. The host component handles the rest.

---

## API Reference

### `WidgetHostComponent`

Selector: `lib-widget-host`

| Input      | Type                    | Required | Description                                       |
| ---------- | ----------------------- | -------- | ------------------------------------------------- |
| `widgetId` | `string`                | ✅       | Widget to render. Must be registered before use.  |
| `context`  | `WidgetContext \| null` | —        | Shared runtime context forwarded to the widget.   |
| `config`   | `WidgetConfig \| null`  | —        | Per-widget configuration forwarded to the widget. |

| Output        | Type                            | Description                                                    |
| ------------- | ------------------------------- | -------------------------------------------------------------- |
| `widgetEvent` | `EventEmitter<WidgetHostEvent>` | Emits `ready`, `error`, and `navigate` events from the widget. |

**Template states** — the component renders one of three states:

- **Loading** — spinner shown while resolving and fetching the script.
- **Error** — error message shown when the widget is not registered or the script fails.
- **Loaded** — the custom element is mounted and visible.

---

### `WidgetRegistryService`

Provided at root. Manages the registry of all available widgets.

```ts
import { WidgetRegistryService } from '@metabase-workspace/meta/widget-runtime';

@Injectable()
class MyService {
   private registry = inject(WidgetRegistryService);

   setup(): void {
      this.registry.registerInstalled({ widgetId: '...', elementTag: '...' });
      this.registry.registerRemote({ widgetId: '...', elementTag: '...', scriptUrl: '...' });
   }

   check(): void {
      this.registry.has('widget.loan-overview'); // boolean
      this.registry.isRemote('widget.loan-overview'); // boolean
      this.registry.resolve('widget.loan-overview'); // WidgetRegistration | undefined
      this.registry.all(); // WidgetRegistration[]
   }
}
```

---

### `ScriptLoaderService`

Provided at root. Handles dynamic `<script>` injection for remote widgets.
The host component calls this automatically — you only need it directly for pre-loading.

```ts
import { ScriptLoaderService } from '@metabase-workspace/meta/widget-runtime';

@Injectable()
class PreloaderService {
   private loader = inject(ScriptLoaderService);

   preload(url: string): void {
      // Fire-and-forget — subsequent host component calls hit the cache
      void this.loader.load(url);
   }
}
```

| Method                              | Returns                     | Description                                                         |
| ----------------------------------- | --------------------------- | ------------------------------------------------------------------- |
| `load(url, integrity?, timeoutMs?)` | `Promise<ScriptLoadResult>` | Injects the script. Deduplicates concurrent calls for the same URL. |
| `isLoaded(url)`                     | `boolean`                   | Returns true if the URL is cached (loading or done).                |
| `forget(url)`                       | `void`                      | Removes the cached entry so the script can be retried.              |

---

### `WidgetStyleScopeService` and `WidgetLoaderService.acquireStyles`

Widget bundles inject one global `<style id="metabase-widget-style-*">` into
`<head>` when their script runs. The host isolates it so a widget's global CSS
cannot leak into the shell, sibling widgets, or pages visited later:

- `ScriptLoaderService.load()` snapshots the widget styles before injecting the
  script and claims the new ones on `onload` (keyed by script URL).
- Claimed styles stay `disabled` unless an instance is mounted. Hosts call
  `WidgetLoaderService.acquireStyles(registration)` after `resolve()` and run the
  returned release function on unmount; it is reference-counted per script.
- On the first acquire, page-global selectors (`*`, `html`, `body`, `:root`) are
  rewritten to target the widget element only (`* { box-sizing }` becomes
  `w-x, w-x * { box-sizing }`). Compound selectors such as `body.dark` are left
  unchanged. Widgets need no changes.

Both `WidgetHostComponent` and portal-runtime's `LayoutSlot` use this.

---

### Layout contract for widgets

Portal Shell inherits two CSS custom properties into every widget (widgets render
in the light DOM of the shell):

- `--shell-bottom-clearance`: height reserved at the bottom for the fixed mobile
  navigation (about 86px, plus the device safe area; `0px` on desktop and on
  standalone pages).
- `--shell-bottom-nav-height` / `--shell-bottom-nav-inset`: the parts it is made of.

A widget that wants to fill the screen must size itself to the area the shell
leaves for it, not to the raw viewport:

```css
.page {
   min-height: calc(100dvh - var(--shell-bottom-clearance, 0px));
}
```

Sizing to `100dvh` (or a fraction such as `95dvh - 6rem`) makes the shell scroll by
the difference on phones. Do not add your own bottom padding for the navigation.

---

## Writing a Widget

A widget is a standard [Custom Element](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements). It does not need to import any runtime package.

```ts
// my-widget.ts
class MyWidget extends HTMLElement {
   // The host injects context and config as DOM properties
   widgetContext?: import('@metabase-workspace/meta/widget-contracts').WidgetContext;
   widgetConfig?: import('@metabase-workspace/meta/widget-contracts').WidgetConfig;

   connectedCallback(): void {
      const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
      root.innerHTML = `<p>Hello from MyWidget (locale: ${this.widgetContext?.locale})</p>`;
   }
}

if (!customElements.get('mbw-my-widget')) {
   customElements.define('mbw-my-widget', MyWidget);
}
```

### Sending events to the host

Dispatch a `CustomEvent("widget-event")` with `bubbles: true` and `composed: true` so it crosses the Shadow DOM boundary:

```ts
this.dispatchEvent(
   new CustomEvent('widget-event', {
      bubbles: true,
      composed: true,
      detail: {
         type: 'navigate',
         widgetId: 'widget.my-widget',
         route: 'services/transfer'
      }
   })
);
```

Supported event types: `ready` | `error` | `navigate` (see `@metabase-workspace/meta/widget-contracts`).

---

## Remote Widget Script Contract

A remote widget script must:

1. Define its custom element via `customElements.define(tag, Class)`.
2. Announce itself on `window.MetaBankWidgets`:

```ts
window.MetaBaseWidgets ??= { widgets: {} };
window.MetaBaseWidgets.widgets['widget.my-widget'] = 'mbw-my-widget';
```

The runtime uses this to verify the element is registered after the script loads.

---

## Dependency Rules

`widget-runtime` may depend on:

```
@metabase-workspace/meta/core
@metabase-workspace/meta/widget-contracts
```

It **must not** depend on `@metabase-workspace/meta/portal-runtime` (no upward dependency).

---

## Building

```sh
pnpm exec nx build widget-runtime
```

## Running Tests

```sh
pnpm exec nx test widget-runtime
```

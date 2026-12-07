# Bon3 Design System

Bon3 supplies Lit web components to its portal shell, Control Portal and version 3 widget runtime. The shared CSS uses the portal palette and font. The same components work with Persian RTL and English LTR layouts.

## Run the catalog

```sh
pnpm install --frozen-lockfile
pnpm run design-system
```

Open `http://127.0.0.1:4310`. Build static documentation with `pnpm exec nx run design-system:catalog`. Output is in `dist/design-system-catalog`.

## Use in a browser

Build with `pnpm exec nx build design-system`. Serve `dist/design-system/theme.css` and `bon3-design-system.js` from the same trusted origin as the application. Set the document's language, direction and `data-theme` to match the viewer.

```html
<link rel="stylesheet" href="/design-system/theme.css" />
<script type="module" src="/design-system/bon3-design-system.js"></script>
<bon3-card heading="اطلاعات پرداخت">
   <bon3-field>
      <label for="reference" slot="label">شمارهٔ پیگیری</label>
      <input id="reference" name="reference" aria-describedby="reference-hint" />
      <span id="reference-hint" slot="hint">شمارهٔ روی رسید را وارد کنید.</span>
   </bon3-field>
</bon3-card>
```

Host Angular components use a standalone directive for each element they render, with a per-element import such as `@bon3/design-system/angular/menu-item`. Widgets built for `bon3-angular@3.0.0` declare the tags they consume when registering. Rebuild and activate a compatible release before changing a deployed portal to the new runtime. [Widget runtime](widget-runtime.md)

## Components

| Element                                                    | Interaction                                                                                                                                              |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bon3-button`                                              | Native button with primary, secondary, ghost and danger variants. An enabled activation emits `bon3-press`. Use a native submit button to submit a form. |
| `bon3-field`                                               | Layout for a labelled native input, select or textarea with hint and error slots. The form handles validity, autofill and submission.                    |
| `bon3-card`                                                | Groups related information with an optional heading and actions.                                                                                         |
| `bon3-alert`                                               | Localized status message with info, success, warning and error variants. A closable alert emits `bon3-close`. The owner dismisses it.                    |
| `bon3-icon`                                                | Decorative icons for home, card, transfer, user and grid. Actions need a text label.                                                                     |
| `bon3-menu-item`                                           | Presents a service label and projected icon inside a native route link.                                                                                  |
| `bon3-app-header`                                          | Page heading with logical start and end slots for the brand and actions.                                                                                 |
| `bon3-bottom-navigation` and `bon3-bottom-navigation-item` | Place inside a labelled navigation landmark. The active item exposes `aria-current="page"` and activation emits `bon3-select`.                           |

The host changes semantic tokens such as `--b3-primary`, `--b3-surface`, `--b3-text`, `--b3-muted` and `--b3-focus` through its palette. The components inherit these values across shadow roots. `data-theme="dark"` selects the dark palette. `dir="rtl"` and logical CSS properties align content without reversing the source or tab order. [Lit styling](https://lit.dev/docs/components/styles/)

The Backbase Design System is the reference for banking interface patterns in Bon3, including form structure, action hierarchy and validation feedback. Bon3 implements those patterns with its own components, visual identity and Persian and English layouts. [Backbase Design System](https://designsystem.backbase.com/)

## Authentication forms

Bon3 keeps the label, input and feedback in the form's light DOM. Use a visible label linked with `for` and `id`, a native telephone or password input, and the appropriate `autocomplete` value. Native submit buttons preserve keyboard submission. [Backbase Input Text](https://designsystem.backbase.com/latest/components/web/input-text-lxXHM1co) · [Input Password](https://designsystem.backbase.com/latest/components/web/input-password-pLjx6moJ) · [Button](https://designsystem.backbase.com/latest/components/web/button-rc5AvJme)

Use `slot="hint"` for guidance. When the form reports a validation error, set `aria-invalid="true"` on the control, render a specific message in `slot="error"`, and link its ID with `aria-describedby`. The catalog's Field example demonstrates validation when leaving the amount empty and clears the error when a valid amount is entered. [Backbase Input Validation Message](https://designsystem.backbase.com/latest/components/web/input-validation-message-OVZ0TPvO)

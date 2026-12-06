# Package catalog

این سند جایگزین READMEهای generated و پراکنده libraryها و tooling است. شرح boundary معماری در [`../architecture/README.md`](../architecture/README.md) و وضعیت کلی پروژه در [`README.md`](../../README.md) قرار دارد.

## Control packages

| Nx project   | Path                      | Targetهای اصلی          |
| ------------ | ------------------------- | ----------------------- |
| `client`     | `libs/control/client`     | `lint`, `test`, `build` |
| `contracts`  | `libs/control/contracts`  | `lint`, `build`         |
| `validators` | `libs/control/validators` | `lint`, `test`, `build` |

## Meta packages

| Nx project         | Path                           | Targetهای اصلی          |
| ------------------ | ------------------------------ | ----------------------- |
| `core`             | `libs/meta/core`               | `lint`, `test`, `build` |
| `ui`               | `libs/meta/ui`                 | `lint`, `test`, `build` |
| `shell`            | `libs/meta/shell`              | `lint`, `test`          |
| `portal-runtime`   | `libs/meta/portal-runtime`     | `lint`, `test`, `build` |
| `widget-contracts` | `libs/meta/widget-contracts`   | `build`                 |
| `widget-runtime`   | `libs/meta/widget-runtime`     | `lint`, `test`, `build` |
| `dashboard`        | `libs/meta/features/dashboard` | `lint`, `test`, `build` |
| `transfers`        | `libs/meta/features/transfers` | `lint`, `test`, `build` |

مستندات عمومی widget packages:

- [`widget-contracts.md`](widget-contracts.md)
- [`widget-runtime.md`](widget-runtime.md)

## Tooling package

| Nx project        | Path                    | Targetهای اصلی          |
| ----------------- | ----------------------- | ----------------------- |
| `workspace-tools` | `tools/workspace-tools` | `lint`, `test`, `build` |

## اجرای target

Target واقعی را پیش از اجرا از Nx بخوانید:

```bash
pnpm exec nx show project <project> --json
pnpm exec nx lint <project>
pnpm exec nx test <project>
pnpm exec nx build <project> --configuration=production --skip-nx-cache
```

همه projectها الزاماً هر سه target را ندارند؛ خروجی `nx show project` منبع حقیقت است.

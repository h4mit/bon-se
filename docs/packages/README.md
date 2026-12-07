# Package catalog

این سند جایگزین READMEهای generated و پراکنده libraryها و tooling است. شرح boundary معماری در [`../architecture/README.md`](../architecture/README.md) و وضعیت کلی پروژه در [`README.md`](../../README.md) قرار دارد.

## Control packages

| Nx project   | Path                      | Targetهای اصلی          |
| ------------ | ------------------------- | ----------------------- |
| `client`     | `libs/control/client`     | `lint`, `test`, `build` |
| `contracts`  | `libs/control/contracts`  | `lint`, `build`         |
| `validators` | `libs/control/validators` | `lint`, `test`, `build` |

## Platform packages

| Nx project         | Path                               | Targetهای اصلی          |
| ------------------ | ---------------------------------- | ----------------------- |
| `core`             | `libs/platform/core`               | `lint`, `test`, `build` |
| `ui`               | `libs/platform/ui`                 | `lint`, `test`, `build` |
| `shell`            | `libs/platform/shell`              | `lint`, `test`          |
| `portal-runtime`   | `libs/platform/portal-runtime`     | `lint`, `test`, `build` |
| `widget-contracts` | `libs/platform/widget-contracts`   | `build`                 |
| `widget-runtime`   | `libs/platform/widget-runtime`     | `lint`, `test`, `build` |
| `dashboard`        | `libs/platform/features/dashboard` | `lint`, `test`, `build` |
| `transfers`        | `libs/platform/features/transfers` | `lint`, `test`, `build` |

مستندات عمومی widget packages:

- [`widget-contracts.md`](widget-contracts.md)
- [`widget-runtime.md`](widget-runtime.md)
- [اجرای پورتال نمونهٔ بن سه بانک و ویجت‌های Angular، React و Vue](../widget/bon3-bank-demo.md)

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

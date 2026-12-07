# Concurrent page editing

Control returns an opaque `draftRevision` from the draft layout and page catalog reads. Each successful draft write returns the revision to use for the next operation. The revision is scoped to the portal and page addressed by the request. Existing pages receive a revision when read without a data migration.

| Operation under `/api/admin/page-layout`                   | Precondition                                                                              |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `PUT /:portal/:page` to create                             | Include `"draftRevision": null` in the layout body.                                       |
| `PUT /:portal/:page` to edit                               | Include the revision returned when the editor opened the draft or last saved it.          |
| `POST /:portal/:page/publish` or `assign-widget`           | Include the current draft revision in the body.                                           |
| `PATCH /portal/:portal/pages/:page/visibility` or `active` | Include the revision from the catalog row in the body. Refresh the catalog after success. |
| `DELETE /portal/:portal/pages/:page`                       | Send the revision from the catalog row as the `draftRevision` query parameter.            |

A stale write returns HTTP 409 with code `page_changed`. The editor keeps the unsaved form visible. The operator can copy their changes before explicitly reloading the latest draft. Publish uses the revision returned by the immediately preceding save. The page strip marks published layouts with a saved draft that differs from their published schema. Reloading is also required if a different operator deletes and recreates the page under the same name.

Deploy the Control Portal and BFF together. Older authoring clients must adopt the revision precondition before switching traffic. A rollback of both applications can read existing page documents, but an older writer can overwrite concurrent edits.

To exercise the repository against an isolated MongoDB replica set, set `MONGODB_TEST_URI` to a test database whose name begins with `bon3_pub03_test_` and run the following command at the workspace root.

```sh
TS_NODE_BASEURL="$PWD" TS_NODE_PROJECT=apps/bon3-control/tsconfig.integration.json node -r ts-node/register -r tsconfig-paths/register apps/bon3-control/integration/page-draft-revision.integration.ts
```

## Administrative history

Page mutations and their audit records commit together on the MongoDB replica set. Search administrative history by portal, page name, control-user ID and action. The editor records `page.create`, `page.update`, `page.publish`, `page.delete`, `page.assign-widget`, `page.set-active`, `page.set-visibility` and `page.update-route`. Records include the request ID when available and the numeric revision before and after the operation when applicable. Rejected edits and repeated deletion of an absent page produce no entry.

Run the transaction and rollback checks with an isolated replica-set database whose name begins with `bon3_history_test_`. Set `MONGODB_TEST_URI` to that database, then run the following command at the workspace root.

```sh
TS_NODE_BASEURL="$PWD" TS_NODE_PROJECT=apps/bon3-control/tsconfig.integration.json node -r ts-node/register -r tsconfig-paths/register apps/bon3-control/integration/page-history.integration.ts
```

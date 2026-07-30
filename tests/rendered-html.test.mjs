import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

test("build emits the FlowDesk worker bundle", async () => {
  await access(new URL("../dist/server/index.js", import.meta.url));
  await access(new URL("../dist/.openai/hosting.json", import.meta.url));
});

test("keeps product capabilities wired in source", async () => {
  const [page, types, layout, packageJson, hosting, schema, apiRoute, sessionRoute, filesRoute, collaborationRoute, authHelper, migration, presenceMigration] =
    await Promise.all([
      readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/types.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
      readFile(new URL("../package.json", import.meta.url), "utf8"),
      readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
      readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/workspace/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/session/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/files/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/collaboration/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/_auth.ts", import.meta.url), "utf8"),
      readFile(new URL("../drizzle/0000_striped_red_hulk.sql", import.meta.url), "utf8"),
      readFile(new URL("../drizzle/0001_chilly_captain_stacy.sql", import.meta.url), "utf8"),
    ]);

  assert.match(page, /FlowDesk/);
  assert.match(page, /\/api\/workspace/);
  assert.match(page, /syncStatus/);
  assert.match(page, /localStorage/);
  assert.match(page, /exportJson/);
  assert.match(page, /importJson/);
  assert.match(page, /updateItemTitle/);
  assert.match(page, /onDragStart/);
  assert.match(page, /onDrop/);
  assert.match(page, /text\/flowdesk-column/);
  assert.match(page, /reorderColumn/);
  assert.match(page, /blank-column-head/);
  assert.match(page, /column-menu/);
  assert.match(page, /column-options-list/);
  assert.match(page, /updateColumnOptionsAcrossBoards/);
  assert.match(page, /Salvar opções/);
  assert.match(page, /finishEditing/);
  assert.match(page, /compareTableSortValues/);
  assert.match(page, /sort-button/);
  assert.match(page, /row-drag-grip/);
  assert.match(page, /board-view-tabs/);
  assert.match(page, /boardTemplates/);
  assert.match(page, /saveCurrentFilter/);
  assert.match(page, /SortMode/);
  assert.match(page, /savedFilters/);
  assert.match(page, /dashboardWidgets/);
  assert.match(page, /memberRoles/);
  assert.match(page, /BroadcastChannel/);
  assert.match(page, /\/api\/collaboration/);
  assert.match(page, /serverUpdatedAtRef/);
  assert.match(page, /presence-list/);
  assert.match(page, /permission-banner/);
  assert.match(page, /currency/);
  assert.match(page, /duration/);
  assert.match(page, /Tempo dedicado/);
  assert.match(page, /activityTypeOptions/);
  assert.match(page, /Tipo de atividade/);
  assert.match(page, /defaultBoardColumns/);
  assert.match(page, /withDefaultBoardColumns/);
  assert.match(page, /Excluir colunas/);
  assert.match(page, /relation/);
  assert.match(page, /mirror/);
  assert.match(page, /FileCell/);
  assert.match(page, /\/api\/files/);
  assert.match(page, /evaluateFormula/);
  assert.match(page, /parseFunction/);
  assert.match(page, /round/);
  assert.match(page, /selectedRowIds/);
  assert.match(page, /bulkCellTargetIds/);
  assert.match(page, /bulkMoveRows/);
  assert.match(page, /bulk-row-bar/);
  assert.match(page, /row-selected/);
  assert.match(page, /historyPanel/);
  assert.match(page, /drawer-detail/);
  assert.match(page, /setSelectedItemId\(null\)/);
  assert.match(page, /filtersOpen/);
  assert.match(page, /sidebarCollapsed/);
  assert.match(page, /blank-item-row/);
  assert.match(page, /commitDraftItem/);
  assert.match(types, /width\?: number/);
  assert.match(page, /DEFAULT_FORMULA/);
  assert.match(page, /formula-config/);
  assert.match(page, /automationCondition/);
  assert.match(page, /automationMatches/);
  assert.match(page, /Criar tarefa recorrente/);
  assert.match(page, /calendar-month/);
  assert.match(page, /widget-picker/);
  assert.match(page, /resize-handle/);
  assert.match(page, /ColumnOptionsEditor/);
  assert.match(page, /parseColumnOptions/);
  assert.match(types, /"kanban" \| "calendar" \| "timeline" \| "cards" \| "analytics" \| "followup" \| "canvas"/);
  assert.match(hosting, /"d1": "DB"/);
  assert.match(hosting, /"r2": "FILES"/);
  assert.match(schema, /workspaceStates/);
  assert.match(schema, /presenceStates/);
  assert.match(apiRoute, /workspace_states/);
  assert.match(apiRoute, /canWrite/);
  assert.match(sessionRoute, /getServerUser/);
  assert.match(filesRoute, /env\.FILES/);
  assert.match(filesRoute, /FILES\.put/);
  assert.match(collaborationRoute, /presence_states/);
  assert.match(authHelper, /getServerUser/);
  assert.match(authHelper, /oai-authenticated-user-email/);
  assert.match(authHelper, /canWrite/);
  assert.match(migration, /CREATE TABLE `workspace_states`/);
  assert.match(presenceMigration, /CREATE TABLE `presence_states`/);
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /Final dark navy enforcement/);
  assert.match(css, /overflow-x: auto/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /drawer-section/);
  assert.match(css, /sidebar-collapsed/);
  assert.match(css, /filter-popover/);
  assert.match(css, /blank-item-row/);
  assert.match(css, /Premium CRM polish pass/);
  assert.match(css, /--premium-bg/);
  assert.match(css, /--premium-text/);
  assert.match(css, /focus-visible/);
  assert.match(css, /button\.danger/);
  assert.match(css, /pill\.travado/);
  assert.match(css, /::-webkit-scrollbar-thumb/);
  assert.match(css, /Dense board usability refinements/);
  assert.match(css, /duration-cell/);
  assert.match(css, /options-config/);
  assert.match(css, /blank-column-head/);
  assert.match(css, /column-options-list/);
  assert.match(css, /sort-button/);
  assert.match(css, /group-actions/);
  assert.match(css, /row-drag-grip/);
  assert.match(css, /board-view-tabs/);
  assert.match(css, /select option/);
  assert.doesNotMatch(page, /title="Duplicar quadro">Duplicar/);
  assert.doesNotMatch(page, /title="Restaurar dados iniciais">Resetar/);
  assert.doesNotMatch(page, /title="Excluir quadro">Excluir/);
  assert.doesNotMatch(page, /title="Abrir central de campos">Campos/);
  assert.doesNotMatch(page, /title="Mover coluna à esquerda"/);
  assert.doesNotMatch(page, /title="Duplicar coluna"/);
  assert.doesNotMatch(page, /className="row-actions"/);
  assert.doesNotMatch(page, /210px/);
  assert.match(layout, /lang="pt-BR"/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.doesNotMatch(page, /_sites-preview|SkeletonPreview/);
});

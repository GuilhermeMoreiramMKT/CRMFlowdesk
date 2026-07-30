"use client";

import { ChangeEvent, DragEvent as ReactDragEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  Automation,
  Board,
  CanvasNote,
  CanvasPosition,
  Column,
  ColumnType,
  Connection,
  Group,
  IconName,
  Item,
  PresenceUser,
  Role,
  SavedFilter,
  Script,
  SessionUser,
  SortMode,
  SubItem,
  TableSort,
  UploadedFile,
  ViewMode,
  Workspace,
} from "./types";
import dynamic from "next/dynamic";
import Panel from "./components/Panel";

const CanvasView = dynamic(() => import("./components/canvas/CanvasView"), { ssr: false });

const STORAGE_KEY = "flowdesk-workspace-v1";
const DEFAULT_FORMULA = "ROUND({progress} * {budget} / 100, 2)";

const statusOptions = ["Backlog", "Em andamento", "Em revisão", "Concluído", "Travado"];
const people = ["Ana Lima", "Bruno Reis", "Clara Nunes", "Diego Paiva", "Eva Torres"];
const priorities = ["Baixa", "Média", "Alta", "Crítica"];
const activityTypeOptions = ["Planejamento", "Execucao", "Reuniao", "Revisao", "Operacional"];

const defaultBoardColumns: Column[] = [
  { id: "duration", name: "Tempo dedicado", type: "duration", category: "Planejamento", width: 136 },
  { id: "activityType", name: "Tipo de atividade", type: "dropdown", category: "Planejamento", options: activityTypeOptions, width: 168 },
];

const columnCatalog: Column[] = [
  { id: "cat-status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
  { id: "cat-person", name: "Pessoa", type: "person", category: "Colaboração", options: people },
  { id: "cat-number", name: "Número", type: "number", category: "Dados" },
  { id: "cat-date", name: "Data", type: "date", category: "Planejamento" },
  { id: "cat-text", name: "Texto", type: "text", category: "Essenciais" },
  { id: "cat-timeline", name: "Timeline", type: "timeline", category: "Planejamento" },
  { id: "cat-checkbox", name: "Checkbox", type: "checkbox", category: "Essenciais" },
  { id: "cat-dropdown", name: "Dropdown", type: "dropdown", category: "Essenciais", options: ["Opção A", "Opção B"] },
  { id: "cat-link", name: "Link", type: "link", category: "Dados" },
  { id: "cat-email", name: "Email", type: "email", category: "Colaboração" },
  { id: "cat-phone", name: "Telefone", type: "phone", category: "Colaboração" },
  { id: "cat-tags", name: "Tags", type: "tags", category: "Essenciais" },
  { id: "cat-rating", name: "Rating", type: "rating", category: "Dados" },
  { id: "cat-priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
  { id: "cat-progress", name: "Progresso", type: "progress", category: "Dados" },
  { id: "cat-duration", name: "Tempo dedicado", type: "duration", category: "Planejamento" },
  { id: "cat-activity-type", name: "Tipo de atividade", type: "dropdown", category: "Planejamento", options: activityTypeOptions },
  { id: "cat-formula", name: "Fórmula simples", type: "formula", category: "Avançado" },
  { id: "cat-dependency", name: "Dependência", type: "dependency", category: "Avançado" },
  { id: "cat-currency", name: "Moeda", type: "currency", category: "Dados" },
  { id: "cat-file", name: "Arquivo", type: "file", category: "Colaboração" },
  { id: "cat-relation", name: "Relação", type: "relation", category: "Avançado" },
  { id: "cat-mirror", name: "Espelho", type: "mirror", category: "Avançado" },
];

const automationTriggers = [
  "Quando status mudar para Concluído",
  "Quando data chegar",
  "Quando item for criado",
  "Quando prioridade for Crítica",
  "Quando status estiver Travado",
  "Quando progresso chegar a 100%",
];

const automationConditions = [
  "Sempre",
  "Status não for Concluído",
  "Prioridade for Alta ou Crítica",
  "Prazo estiver vencido",
  "Responsável estiver vazio",
];

const automationActions = [
  "Registrar conclusão na atividade",
  "Registrar alerta interno",
  "Atribuir Ana Lima",
  "Alterar status para Em andamento",
  "Alterar status para Travado",
  "Mover para grupo Execução",
  "Criar tarefa recorrente",
];

const initialWorkspace: Workspace = {
  name: "FlowDesk",
  members: people,
  memberRoles: {
    "Ana Lima": "owner",
    "Bruno Reis": "editor",
    "Clara Nunes": "editor",
    "Diego Paiva": "editor",
    "Eva Torres": "viewer",
  },
  dashboardWidgets: ["totals", "status", "owners", "priorities", "automations"],
  savedFilters: [
    { id: "filter-urgent", name: "Urgentes", query: "", status: "Todos", owner: "Todos", priority: "Crítica", sort: "due" },
    { id: "filter-mine", name: "Ana Lima", query: "", status: "Todos", owner: "Ana Lima", priority: "Todas", sort: "updated" },
  ],
  boards: [
    {
      id: "board-growth",
      name: "Operações de crescimento",
      description: "Planejamento semanal para campanhas, lançamentos e rotinas de operação.",
      type: "Equipes gerais",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Prazo", type: "date", category: "Planejamento" },
        { id: "priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
        { id: "progress", name: "Progresso", type: "progress", category: "Dados" },
        { id: "budget", name: "Orçamento", type: "number", category: "Dados" },
        { id: "tags", name: "Tags", type: "tags", category: "Essenciais" },
      ],
      groups: [
        {
          id: "grp-planning",
          name: "Planejamento",
          color: "#2f6fed",
          items: [
            makeItem("Auditoria de canais pagos", "Backlog", "Ana Lima", "2026-07-18", "Alta", 28, 12000, "marketing, análise"),
            makeItem("Mapear rotina de onboarding", "Em andamento", "Bruno Reis", "2026-07-21", "Média", 52, 3500, "operações"),
          ],
        },
        {
          id: "grp-execution",
          name: "Execução",
          color: "#00a36c",
          items: [
            makeItem("Publicar campanha de retenção", "Em revisão", "Clara Nunes", "2026-07-16", "Crítica", 84, 8200, "crm, conteúdo"),
            makeItem("Atualizar materiais comerciais", "Concluído", "Diego Paiva", "2026-07-12", "Média", 100, 2100, "vendas"),
          ],
        },
        {
          id: "grp-risk",
          name: "Riscos e bloqueios",
          color: "#cc4d29",
          items: [
            makeItem("Validar integração de relatórios", "Travado", "Eva Torres", "2026-07-15", "Alta", 36, 6000, "dados, risco"),
          ],
        },
      ],
      automations: [
        {
          id: "auto-1",
          name: "Status concluído move para execução",
          trigger: "Quando status mudar para Concluído",
          action: "Registrar conclusão na atividade",
          active: true,
          history: ["Atualizou materiais comerciais registrado como concluído"],
        },
        {
          id: "auto-2",
          name: "Novo item ganha responsável padrão",
          trigger: "Quando item for criado",
          action: "Atribuir Ana Lima",
          active: true,
          history: [],
        },
      ],
      activity: [
        "Clara enviou Publicar campanha de retenção para revisão",
        "Diego concluiu Atualizar materiais comerciais",
        "Eva marcou Validar integração de relatórios como travado",
      ],
    },
    {
      id: "board-projects",
      name: "Projetos internos",
      description: "Entrega de iniciativas internas, rituais, documentação e melhoria contínua.",
      type: "Projetos",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Prazo", type: "date", category: "Planejamento" },
        { id: "priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
        { id: "progress", name: "Progresso", type: "progress", category: "Dados" },
      ],
      groups: [
        {
          id: "grp-active",
          name: "Ativos",
          color: "#6b55d9",
          items: [
            makeItem("Criar playbook de suporte", "Em andamento", "Eva Torres", "2026-07-22", "Alta", 61, 0, "suporte"),
            makeItem("Revisar OKRs trimestrais", "Backlog", "Ana Lima", "2026-07-29", "Média", 12, 0, "gestão"),
          ],
        },
      ],
      automations: [],
      activity: ["Ana criou o quadro Projetos internos"],
    },
  ],
};

const boardTemplates: { id: string; name: string; description: string; create: (index: number) => Board }[] = [
  {
    id: "crm",
    name: "CRM comercial",
    description: "Pipeline leve com leads, follow-ups, prioridade e previsão.",
    create: (index) => ({
      id: cryptoId(),
      name: `CRM comercial ${index}`,
      description: "Acompanhe leads, oportunidades, follow-ups e prioridades comerciais.",
      type: "CRM",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Próximo contato", type: "date", category: "Planejamento" },
        { id: "priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
        { id: "budget", name: "Valor previsto", type: "number", category: "Dados" },
        { id: "email", name: "Email", type: "email", category: "Colaboração" },
      ],
      groups: [
        { id: cryptoId(), name: "Novos leads", color: "#2f6fed", items: [makeItem("Empresa Horizonte", "Backlog", "Ana Lima", "2026-07-20", "Alta", 10, 18000, "lead")] },
        { id: cryptoId(), name: "Negociação", color: "#00a36c", items: [makeItem("Renovação Canal Sul", "Em andamento", "Diego Paiva", "2026-07-18", "Crítica", 55, 32000, "renovação")] },
      ],
      automations: [],
      activity: ["Modelo CRM criado"],
    }),
  },
  {
    id: "marketing",
    name: "Calendário de marketing",
    description: "Campanhas, peças, responsáveis, canais e datas.",
    create: (index) => ({
      id: cryptoId(),
      name: `Marketing ${index}`,
      description: "Organize campanhas, conteúdos, canais e aprovações.",
      type: "Marketing",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Publicação", type: "date", category: "Planejamento" },
        { id: "priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
        { id: "tags", name: "Canal", type: "tags", category: "Essenciais" },
        { id: "progress", name: "Produção", type: "progress", category: "Dados" },
      ],
      groups: [
        { id: cryptoId(), name: "Briefing", color: "#6b55d9", items: [makeItem("Série de posts produto", "Backlog", "Clara Nunes", "2026-07-23", "Média", 20, 0, "social")] },
        { id: cryptoId(), name: "Produção", color: "#d88a00", items: [makeItem("Newsletter clientes ativos", "Em revisão", "Ana Lima", "2026-07-17", "Alta", 80, 0, "email")] },
      ],
      automations: [],
      activity: ["Modelo marketing criado"],
    }),
  },
  {
    id: "ops",
    name: "Operações internas",
    description: "Rotinas, riscos, documentação e responsáveis.",
    create: (index) => ({
      id: cryptoId(),
      name: `Operações internas ${index}`,
      description: "Controle rotinas, riscos e melhorias contínuas da operação.",
      type: "Operações",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Prazo", type: "date", category: "Planejamento" },
        { id: "priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
        { id: "progress", name: "Progresso", type: "progress", category: "Dados" },
        { id: "dependency", name: "Dependência", type: "dependency", category: "Avançado" },
      ],
      groups: [
        { id: cryptoId(), name: "Rotina", color: "#2f6fed", items: [makeItem("Revisar checklist semanal", "Em andamento", "Bruno Reis", "2026-07-19", "Média", 45, 0, "processo")] },
        { id: cryptoId(), name: "Melhoria", color: "#00a36c", items: [makeItem("Reduzir tempo de handoff", "Backlog", "Eva Torres", "2026-07-25", "Alta", 15, 0, "operação")] },
      ],
      automations: [],
      activity: ["Modelo operações criado"],
    }),
  },
  {
    id: "support",
    name: "Suporte ao cliente",
    description: "Tickets, SLA, responsáveis e prioridade de atendimento.",
    create: (index) => ({
      id: cryptoId(),
      name: `Suporte ${index}`,
      description: "Gerencie tickets, SLAs, donos e severidade.",
      type: "Suporte",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "SLA", type: "date", category: "Planejamento" },
        { id: "priority", name: "Severidade", type: "priority", category: "Planejamento", options: priorities },
        { id: "email", name: "Cliente", type: "email", category: "Colaboração" },
      ],
      groups: [
        { id: cryptoId(), name: "Novos", color: "#2f6fed", items: [makeItem("Erro no acesso ao painel", "Backlog", "Bruno Reis", "2026-07-17", "Alta", 5, 0, "bug")] },
        { id: cryptoId(), name: "Em atendimento", color: "#d88a00", items: [makeItem("Dúvida sobre faturamento", "Em andamento", "Eva Torres", "2026-07-18", "Média", 40, 0, "financeiro")] },
      ],
      automations: [],
      activity: ["Modelo suporte criado"],
    }),
  },
  {
    id: "product",
    name: "Produto e roadmap",
    description: "Features, bugs, discovery, esforço e entrega.",
    create: (index) => ({
      id: cryptoId(),
      name: `Produto ${index}`,
      description: "Priorize discovery, desenvolvimento, bugs e lançamentos.",
      type: "Produto",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "PM/DRI", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Entrega", type: "date", category: "Planejamento" },
        { id: "priority", name: "Impacto", type: "priority", category: "Planejamento", options: priorities },
        { id: "progress", name: "Avanão", type: "progress", category: "Dados" },
        { id: "relation", name: "Tópico", type: "relation", category: "Avançado" },
      ],
      groups: [
        { id: cryptoId(), name: "Discovery", color: "#6b55d9", items: [makeItem("Pesquisa de dashboards", "Backlog", "Ana Lima", "2026-07-26", "Alta", 20, 0, "discovery")] },
        { id: cryptoId(), name: "Entrega", color: "#00a36c", items: [makeItem("Melhorar automações", "Em andamento", "Clara Nunes", "2026-07-30", "Crítica", 50, 0, "feature")] },
      ],
      automations: [],
      activity: ["Modelo produto criado"],
    }),
  },
  {
    id: "finance",
    name: "Financeiro",
    description: "Contas, valores, responsáveis e vencimentos.",
    create: (index) => ({
      id: cryptoId(),
      name: `Financeiro ${index}`,
      description: "Acompanhe contas, contratos, vencimentos e responsáveis.",
      type: "Financeiro",
      columns: [
        { id: "status", name: "Status", type: "status", category: "Essenciais", options: statusOptions },
        { id: "owner", name: "Responsável", type: "person", category: "Colaboração", options: people },
        { id: "due", name: "Vencimento", type: "date", category: "Planejamento" },
        { id: "priority", name: "Prioridade", type: "priority", category: "Planejamento", options: priorities },
        { id: "currency", name: "Valor", type: "currency", category: "Dados" },
      ],
      groups: [
        { id: cryptoId(), name: "A pagar", color: "#cc4d29", items: [makeItem("Assinatura ferramenta BI", "Backlog", "Diego Paiva", "2026-07-19", "Alta", 0, 2400, "recorrente")] },
        { id: cryptoId(), name: "A receber", color: "#00a36c", items: [makeItem("Contrato Canal Sul", "Em andamento", "Ana Lima", "2026-07-22", "Média", 30, 18000, "receita")] },
      ],
      automations: [],
      activity: ["Modelo financeiro criado"],
    }),
  },
];

function makeItem(
  title: string,
  status: string,
  owner: string,
  due: string,
  priority: string,
  progress: number,
  budget: number,
  tags: string,
): Item {
  const id = `item-${seedId(title)}`;
  return {
    id,
    title,
    values: { status, owner, due, priority, progress, budget, tags },
    subitems: [
      { id: `${id}-sub-next`, title: "Definir próximos passos", done: progress > 35 },
      { id: `${id}-sub-update`, title: "Compartilhar atualização", done: progress > 80 },
    ],
    comments: ["Atualização inicial criada para demonstração."],
    updatedAt: "2026-07-15T12:00:00.000Z",
  };
}

function seedId(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}


function cryptoId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function textOr(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? repairText(value) : fallback;
}

function repairText(value: string) {
  let text = value
    .replaceAll("Concluído", "Concluído")
    .replaceAll("Concluídos", "Concluídos")
    .replaceAll("Média", "Média")
    .replaceAll("Crítica", "Crítica")
    .replaceAll("Números", "Números")
    .replaceAll("Responsáveis", "Responsáveis")
    .replaceAll("Automações", "Automações")
    .replaceAll("médio", "médio")
    .replaceAll("Sáb", "Sáb");

  if (!/[\u00c3\u00c2]/.test(text)) return text;

  try {
    const bytes = Uint8Array.from(Array.from(text, (char) => char.charCodeAt(0) & 255));
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return text;
  }
}

function normalizeColumn(column: unknown, fallback: Column): Column {
  const source = isRecord(column) ? column : {};
  const type = typeof source.type === "string" ? source.type as ColumnType : fallback.type;
  return {
    id: textOr(source.id, fallback.id),
    name: textOr(source.name, fallback.name),
    type,
    category: textOr(source.category, fallback.category),
    options: Array.isArray(source.options) ? source.options.map((option) => repairText(String(option))) : fallback.options,
    required: typeof source.required === "boolean" ? source.required : fallback.required,
    formula: typeof source.formula === "string" ? repairText(source.formula) : fallback.formula,
    mirrorSource: typeof source.mirrorSource === "string" ? source.mirrorSource : fallback.mirrorSource,
    width: typeof source.width === "number" && Number.isFinite(source.width) ? source.width : fallback.width,
  };
}

function normalizeSubitem(subitem: unknown, index: number): SubItem {
  const source = isRecord(subitem) ? subitem : {};
  return {
    id: textOr(source.id, `subitem-${index}`),
    title: textOr(source.title, "Subitem"),
    done: Boolean(source.done),
  };
}

function normalizeItem(item: unknown, columns: Column[], index: number): Item {
  const source = isRecord(item) ? item : {};
  const rawValues = isRecord(source.values) ? source.values : {};
  const values: Record<string, string | number | boolean> = {};
  columns.forEach((column) => {
    const value = rawValues[column.id];
    values[column.id] = typeof value === "string" ? repairText(value) : typeof value === "number" || typeof value === "boolean" ? value : defaultValue(column);
  });
  return {
    id: textOr(source.id, `item-${index}`),
    title: textOr(source.title, "Item sem nome"),
    values,
    subitems: Array.isArray(source.subitems) ? source.subitems.map(normalizeSubitem) : [],
    comments: Array.isArray(source.comments) ? source.comments.map((comment) => repairText(String(comment))) : [],
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : new Date().toISOString(),
  };
}

function normalizeGroup(group: unknown, fallback: Group, columns: Column[], index: number): Group {
  const source = isRecord(group) ? group : {};
  const items = Array.isArray(source.items) ? source.items : fallback.items;
  const position = isRecord(source.position) && typeof source.position.x === "number" && typeof source.position.y === "number"
    ? { x: source.position.x, y: source.position.y }
    : fallback.position;
  const scripts = Array.isArray(source.scripts) ? source.scripts.map(normalizeScript) : fallback.scripts ?? [];
  return {
    id: textOr(source.id, fallback.id || `group-${index}`),
    name: textOr(source.name, fallback.name || "Grupo"),
    color: textOr(source.color, fallback.color || "#4f8cff"),
    items: items.map((item, itemIndex) => normalizeItem(item, columns, itemIndex)),
    position,
    scripts,
  };
}

function normalizeScript(script: unknown): Script {
  const source = isRecord(script) ? script : {};
  return {
    id: textOr(source.id, `script-${Math.random().toString(36).slice(2, 9)}`),
    title: textOr(source.title, "Script"),
    body: typeof source.body === "string" ? repairText(source.body) : "",
  };
}

function normalizeNote(note: unknown, index: number): CanvasNote | null {
  const source = isRecord(note) ? note : {};
  if (!isRecord(source.position) || typeof source.position.x !== "number" || typeof source.position.y !== "number") return null;
  return {
    id: textOr(source.id, `note-${index}`),
    text: typeof source.text === "string" ? repairText(source.text) : "",
    position: { x: source.position.x, y: source.position.y },
  };
}

function normalizeConnection(connection: unknown, index: number): Connection | null {
  const source = isRecord(connection) ? connection : {};
  if (typeof source.sourceGroupId !== "string" || typeof source.targetGroupId !== "string") return null;
  return {
    id: textOr(source.id, `connection-${index}`),
    sourceGroupId: source.sourceGroupId,
    targetGroupId: source.targetGroupId,
    label: typeof source.label === "string" ? repairText(source.label) : undefined,
    sourceHandle: typeof source.sourceHandle === "string" ? source.sourceHandle : undefined,
  };
}

function normalizeAutomation(automation: unknown, index: number): Automation {
  const source = isRecord(automation) ? automation : {};
  return {
    id: textOr(source.id, `automation-${index}`),
    name: textOr(source.name, "Automacao"),
    trigger: textOr(source.trigger, automationTriggers[0]),
    condition: typeof source.condition === "string" ? repairText(source.condition) : undefined,
    action: textOr(source.action, automationActions[0]),
    active: typeof source.active === "boolean" ? source.active : true,
    history: Array.isArray(source.history) ? source.history.map((historyItem) => repairText(String(historyItem))) : [],
  };
}

function withDefaultBoardColumns(columns: Column[]) {
  const existingIds = new Set(columns.map((column) => column.id));
  const missing = defaultBoardColumns.filter((column) => !existingIds.has(column.id));
  return missing.length ? [...columns, ...missing] : columns;
}

function normalizeBoard(board: unknown, fallback: Board, index: number): Board {
  const source = isRecord(board) ? board : {};
  const columnSource = Array.isArray(source.columns) && source.columns.length ? source.columns : fallback.columns;
  const imported = Boolean(source.imported ?? fallback.imported);
  const normalizedColumns = columnSource.map((column, columnIndex) => normalizeColumn(column, fallback.columns[columnIndex] ?? fallback.columns[0]));
  const columns = imported ? normalizedColumns : withDefaultBoardColumns(normalizedColumns);
  const groupFallback = fallback.groups[0] ?? { id: "group-default", name: "Principal", color: "#4f8cff", items: [] };
  const groupSource = Array.isArray(source.groups) && source.groups.length ? source.groups : fallback.groups;
  const connections = Array.isArray(source.connections)
    ? source.connections.map(normalizeConnection).filter((connection): connection is Connection => connection !== null)
    : fallback.connections ?? [];
  const notes = Array.isArray(source.notes)
    ? source.notes.map(normalizeNote).filter((note): note is CanvasNote => note !== null)
    : fallback.notes ?? [];
  const canvasViewport = isRecord(source.canvasViewport)
    && typeof source.canvasViewport.x === "number"
    && typeof source.canvasViewport.y === "number"
    && typeof source.canvasViewport.zoom === "number"
    ? { x: source.canvasViewport.x, y: source.canvasViewport.y, zoom: source.canvasViewport.zoom }
    : fallback.canvasViewport ?? { x: 0, y: 0, zoom: 1 };
  return {
    id: textOr(source.id, fallback.id || `board-${index}`),
    name: textOr(source.name, fallback.name || "Quadro"),
    description: typeof source.description === "string" ? repairText(source.description) : fallback.description,
    type: textOr(source.type, fallback.type || "Operacional"),
    columns,
    groups: groupSource.map((group, groupIndex) => normalizeGroup(group, fallback.groups[groupIndex] ?? groupFallback, columns, groupIndex)),
    automations: Array.isArray(source.automations) ? source.automations.map(normalizeAutomation) : fallback.automations,
    activity: Array.isArray(source.activity) ? source.activity.map((activity) => repairText(String(activity))) : fallback.activity,
    imported,
    connections,
    canvasViewport,
    notes,
  };
}

function normalizeSavedFilter(filter: unknown, index: number): SavedFilter {
  const source = isRecord(filter) ? filter : {};
  return {
    id: textOr(source.id, `filter-${index}`),
    name: textOr(source.name, "Filtro"),
    query: typeof source.query === "string" ? repairText(source.query) : "",
    status: typeof source.status === "string" ? repairText(source.status) : "Todos",
    owner: typeof source.owner === "string" ? repairText(source.owner) : "Todos",
    priority: typeof source.priority === "string" ? repairText(source.priority) : "Todas",
    sort: ["updated", "due", "priority", "progress"].includes(String(source.sort)) ? source.sort as SortMode : "updated",
  };
}

function normalizeWorkspace(workspace: unknown): Workspace {
  const source = isRecord(workspace) ? workspace : {};
  const boardSource = Array.isArray(source.boards) && source.boards.length ? source.boards : initialWorkspace.boards;
  const boards = boardSource.map((candidate, index) => normalizeBoard(candidate, initialWorkspace.boards[index] ?? initialWorkspace.boards[0], index));
  return {
    name: textOr(source.name, initialWorkspace.name),
    memberRoles: isRecord(source.memberRoles) ? source.memberRoles as Record<string, Role> : initialWorkspace.memberRoles,
    dashboardWidgets: Array.isArray(source.dashboardWidgets) ? source.dashboardWidgets.map(String) : initialWorkspace.dashboardWidgets,
    savedFilters: Array.isArray(source.savedFilters) ? source.savedFilters.map(normalizeSavedFilter) : initialWorkspace.savedFilters,
    boards: boards.length ? boards : initialWorkspace.boards,
    members: Array.isArray(source.members) && source.members.length ? source.members.map((member) => repairText(String(member))) : initialWorkspace.members,
  };
}

function loadWorkspace(): Workspace {
  if (typeof window === "undefined") return normalizeWorkspace(initialWorkspace);
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) return normalizeWorkspace(initialWorkspace);
  try {
    const parsed = JSON.parse(stored) as Workspace;
    return normalizeWorkspace(parsed);
  } catch {
    return normalizeWorkspace(initialWorkspace);
  }
}

function isNewerServerUpdate(incoming: string | null | undefined, current: string | null) {
  if (!incoming) return false;
  if (!current) return true;
  const incomingTime = Date.parse(incoming);
  const currentTime = Date.parse(current);
  if (Number.isFinite(incomingTime) && Number.isFinite(currentTime)) return incomingTime > currentTime;
  return incoming > current;
}

async function importSpreadsheetAsBoard(file: File): Promise<Board> {
  const rows = file.name.toLowerCase().endsWith(".xlsx")
    ? await readXlsxRows(file)
    : parseDelimitedRows(await file.text());
  return spreadsheetRowsToBoard(rows, file.name);
}

function spreadsheetRowsToBoard(rows: string[][], fileName: string): Board {
  const cleanedRows = rows
    .map((row) => row.map((cell) => repairText(String(cell ?? "")).trim()))
    .filter((row) => row.some(Boolean));
  if (cleanedRows.length < 1) throw new Error("A planilha não possui dados para importar.");

  const headers = cleanedRows[0].map((header, index) => header || `Coluna ${index + 1}`);
  const dataRows = cleanedRows.slice(1);
  const titleIndex = findTitleColumnIndex(headers);
  const ids = new Set<string>();
  const columns: Column[] = headers.map((header, index) => {
    const values = dataRows.map((row) => row[index] ?? "");
    const id = uniqueColumnId(header, ids, index);
    const type = inferSpreadsheetColumnType(header, values);
    const options = optionsForImportedColumn(type, values);
    return {
      id,
      name: header,
      type,
      category: categoryForColumnType(type),
      options,
      width: widthForImportedColumn(type, header),
    };
  });

  const items: Item[] = dataRows.map((row, index) => {
    const values: Record<string, string | number | boolean> = {};
    columns.forEach((column, columnIndex) => {
      values[column.id] = normalizeImportedValue(row[columnIndex] ?? "", column);
    });
    const title = row[titleIndex]?.trim() || firstFilledCell(row) || `Item ${index + 1}`;
    return {
      id: `import-${cryptoId()}`,
      title,
      values,
      subitems: [],
      comments: [`Importado da planilha ${fileName}`],
      updatedAt: new Date().toISOString(),
    };
  });

  return {
    id: `board-import-${cryptoId()}`,
    name: boardNameFromFile(fileName),
    description: "Quadro criado a partir de planilha importada.",
    type: "Planilha",
    imported: true,
    columns,
    groups: [{ id: `group-import-${cryptoId()}`, name: "Importado", color: "#2f6fed", items }],
    automations: [],
    activity: [`Planilha importada com ${items.length} linha(s)`],
  };
}

function parseDelimitedRows(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, "");
  const firstLine = cleanText.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const delimiter = detectDelimiter(firstLine);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < cleanText.length; index += 1) {
    const char = cleanText[index];
    const next = cleanText[index + 1];
    if (char === "\"") {
      if (quoted && next === "\"") {
        cell += "\"";
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  rows.push(row);
  return rows.filter((candidate) => candidate.some((value) => value.trim()));
}

function detectDelimiter(line: string) {
  const candidates = [";", "\t", ","];
  return candidates
    .map((delimiter) => ({ delimiter, count: line.split(delimiter).length }))
    .sort((a, b) => b.count - a.count)[0]?.delimiter ?? ",";
}

async function readXlsxRows(file: File): Promise<string[][]> {
  const entries = await unzipXlsxEntries(await file.arrayBuffer());
  const sharedStrings = parseSharedStrings(entries.get("xl/sharedStrings.xml") ?? "");
  const sheetName = [...entries.keys()].filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name)).sort()[0];
  if (!sheetName) throw new Error("Não encontrei uma aba válida no XLSX.");

  const xml = entries.get(sheetName) ?? "";
  const documentXml = new DOMParser().parseFromString(xml, "application/xml");
  const rows: string[][] = [];
  documentXml.querySelectorAll("sheetData row").forEach((rowNode) => {
    const row: string[] = [];
    rowNode.querySelectorAll("c").forEach((cellNode) => {
      const ref = cellNode.getAttribute("r") ?? "";
      const columnIndex = xlsxColumnIndex(ref.replace(/\d+/g, ""));
      row[columnIndex] = readXlsxCell(cellNode, sharedStrings);
    });
    rows.push(row.map((cell) => cell ?? ""));
  });
  return rows;
}

async function unzipXlsxEntries(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocdOffset = -1;
  for (let index = bytes.length - 22; index >= 0; index -= 1) {
    if (view.getUint32(index, true) === 0x06054b50) {
      eocdOffset = index;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Arquivo XLSX inválido.");

  const entries = new Map<string, string>();
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let offset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8");

  for (let entry = 0; entry < totalEntries; entry += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.slice(offset + 46, offset + 46 + nameLength));

    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    const data = await inflateZipData(compressed, method);
    if (name.endsWith(".xml")) entries.set(name, decoder.decode(data));

    offset += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

async function inflateZipData(data: Uint8Array, method: number): Promise<Uint8Array> {
  if (method === 0) return data;
  if (method !== 8) throw new Error("Compactação do XLSX não suportada.");
  const Decompression = (globalThis as unknown as { DecompressionStream?: new (format: string) => TransformStream<Uint8Array, Uint8Array> }).DecompressionStream;
  if (!Decompression) throw new Error("Seu navegador não consegue ler XLSX direto. Exporte a planilha como CSV e importe novamente.");
  const stream = new Blob([data]).stream().pipeThrough(new Decompression("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function parseSharedStrings(xml: string) {
  if (!xml) return [];
  const documentXml = new DOMParser().parseFromString(xml, "application/xml");
  return [...documentXml.querySelectorAll("si")].map((item) => item.textContent ?? "");
}

function readXlsxCell(cellNode: Element, sharedStrings: string[]) {
  const type = cellNode.getAttribute("t");
  if (type === "inlineStr") return cellNode.querySelector("is")?.textContent ?? "";
  const value = cellNode.querySelector("v")?.textContent ?? "";
  if (type === "s") return sharedStrings[Number(value)] ?? "";
  if (type === "b") return value === "1" ? "Sim" : "Não";
  return value;
}

function xlsxColumnIndex(column: string) {
  return column.toUpperCase().split("").reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1;
}

function findTitleColumnIndex(headers: string[]) {
  const candidates = ["item", "titulo", "título", "nome", "contato", "cliente", "empresa", "lead", "tarefa", "atividade"];
  const found = headers.findIndex((header) => candidates.some((candidate) => normalizedText(header).includes(candidate)));
  return found >= 0 ? found : 0;
}

function uniqueColumnId(header: string, existing: Set<string>, index: number) {
  const base = seedId(header) || `coluna-${index + 1}`;
  let id = base;
  let suffix = 2;
  while (existing.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  existing.add(id);
  return id;
}

function normalizedText(value: string) {
  return repairText(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function inferSpreadsheetColumnType(header: string, values: string[]): ColumnType {
  const normalized = normalizedText(header);
  const filledValues = values.map((value) => value.trim()).filter(Boolean);
  if (normalized.includes("status")) return "status";
  if (normalized.includes("prioridade")) return "priority";
  if (["responsavel", "dono", "owner", "vendedor", "consultor", "pessoa"].some((term) => normalized.includes(term))) return "person";
  if (normalized.includes("email") || filledValues.some((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) return "email";
  if (["telefone", "celular", "whatsapp", "phone"].some((term) => normalized.includes(term))) return "phone";
  if (["data", "prazo", "contato", "follow"].some((term) => normalized.includes(term))) return "date";
  if (["progresso", "percentual", "%"].some((term) => normalized.includes(term))) return "progress";
  if (["valor", "preco", "preço", "orçamento", "orçamento", "receita", "budget"].some((term) => normalized.includes(term))) return "number";
  if (normalized.includes("tag")) return "tags";
  const uniqueValues = uniqueFilledValues(filledValues);
  if (uniqueValues.length > 1 && uniqueValues.length <= 12 && uniqueValues.every((value) => value.length <= 36)) return "dropdown";
  if (filledValues.length && filledValues.every((value) => parseLooseNumber(value) !== null)) return "number";
  return "text";
}

function optionsForImportedColumn(type: ColumnType, values: string[]) {
  if (!["status", "priority", "person", "dropdown"].includes(type)) return undefined;
  const options = uniqueFilledValues(values);
  if (type === "status") return options.length ? options : statusOptions;
  if (type === "priority") return options.length ? options : priorities;
  if (type === "person") return options.length ? options : people;
  return options;
}

function categoryForColumnType(type: ColumnType) {
  if (["person", "email", "phone", "file"].includes(type)) return "Colaboração";
  if (["date", "timeline", "duration", "priority"].includes(type)) return "Planejamento";
  if (["number", "currency", "progress", "rating", "formula"].includes(type)) return "Dados";
  if (["dependency", "relation", "mirror"].includes(type)) return "Avançado";
  return "Essenciais";
}

function widthForImportedColumn(type: ColumnType, header: string) {
  if (type === "date") return 142;
  if (type === "email" || type === "link") return 210;
  if (type === "phone") return 160;
  return Math.max(132, Math.min(260, header.length * 10 + 72));
}

function normalizeImportedValue(value: string, column: Column): string | number | boolean {
  const text = repairText(String(value ?? "")).trim();
  if (!text) return "";
  if (column.type === "date") return parseSpreadsheetDate(text) ?? text;
  if (["number", "currency", "progress", "rating", "duration"].includes(column.type)) return parseLooseNumber(text) ?? text;
  return text;
}

function parseSpreadsheetDate(value: string) {
  const numeric = parseLooseNumber(value);
  if (numeric !== null && numeric > 20000 && numeric < 90000) {
    const date = new Date(Date.UTC(1899, 11, 30) + numeric * 86400000);
    return date.toISOString().slice(0, 10);
  }
  const brDate = value.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (brDate) {
    const year = Number(brDate[3].length === 2 ? `20${brDate[3]}` : brDate[3]);
    const month = Number(brDate[2]);
    const day = Number(brDate[1]);
    if (year && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
    }
  }
  const isoDate = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return isoDate ? isoDate[0] : null;
}

function parseLooseNumber(value: string) {
  const cleaned = value.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!cleaned || cleaned === "-" || cleaned === ".") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function uniqueFilledValues(values: string[]) {
  return [...new Set(values.map((value) => repairText(value).trim()).filter(Boolean))];
}

function firstFilledCell(row: string[]) {
  return row.find((cell) => cell.trim())?.trim() ?? "";
}

function boardNameFromFile(fileName: string) {
  const cleanName = repairText(fileName).replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  return cleanName ? `Planilha - ${cleanName}` : "Planilha importada";
}

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace>(() => normalizeWorkspace(initialWorkspace));
  const [ready, setReady] = useState(false);
  const [activeBoardId, setActiveBoardId] = useState(initialWorkspace.boards[0].id);
  const [view, setView] = useState<ViewMode>("table");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [ownerFilter, setOwnerFilter] = useState("Todos");
  const [priorityFilter, setPriorityFilter] = useState("Todas");
  const [sortMode, setSortMode] = useState<SortMode>("updated");
  const [columnPanel, setColumnPanel] = useState(false);
  const [automationPanel, setAutomationPanel] = useState(false);
  const [templatePanel, setTemplatePanel] = useState(false);
  const [historyPanel, setHistoryPanel] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedColumnIds, setSelectedColumnIds] = useState<string[]>([]);
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [automationTrigger, setAutomationTrigger] = useState("Quando status mudar para Concluído");
  const [automationCondition, setAutomationCondition] = useState("Sempre");
  const [automationAction, setAutomationAction] = useState("Registrar conclusão na atividade");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState("Carregando dados...");
  const [currentUser, setCurrentUser] = useState<SessionUser>({ email: "demo@flowdesk.local", name: "Usuário demo", role: "owner" });
  const [presenceUsers, setPresenceUsers] = useState<PresenceUser[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const serverUpdatedAtRef = useRef<string | null>(null);
  const skipNextSaveRef = useRef(false);
  const localChangeAtRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    async function bootWorkspace() {
      const saved = loadWorkspace();
      setWorkspace(saved);
      setActiveBoardId(saved.boards[0]?.id ?? initialWorkspace.boards[0].id);

      try {
        const sessionResponse = await fetch("/api/session", { headers: { accept: "application/json" } });
        if (sessionResponse.ok) {
          const sessionPayload = (await sessionResponse.json()) as { user?: SessionUser };
          if (sessionPayload.user) {
            setCurrentUser(sessionPayload.user);
          }
        }
        const response = await fetch("/api/workspace", { headers: { accept: "application/json" } });
        if (response.ok) {
          const payload = (await response.json()) as { workspace?: Workspace | null; updatedAt?: string | null; user?: SessionUser };
          if (payload.user) setCurrentUser(payload.user);
          serverUpdatedAtRef.current = payload.updatedAt ?? null;
          if (!cancelled && payload.workspace?.boards?.length) {
            const normalized = normalizeWorkspace(payload.workspace);
            setWorkspace(normalized);
            setActiveBoardId(normalized.boards[0].id);
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
            setSyncStatus("Sincronizado com banco");
          } else if (!cancelled) {
            setSyncStatus("Banco pronto, usando dados locais");
          }
        } else if (!cancelled) {
          setSyncStatus("Banco indisponível, salvando localmente");
        }
      } catch {
        if (!cancelled) setSyncStatus("Offline/local");
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    bootWorkspace();
    return () => {
      cancelled = true;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const channel = new BroadcastChannel("flowdesk-workspace");
    channelRef.current = channel;
    channel.onmessage = (event) => {
      if (event.data?.type === "workspace-updated") {
        if (Date.now() - localChangeAtRef.current < 10000) return;
        const normalized = normalizeWorkspace(event.data.workspace);
        setWorkspace(normalized);
      }
    };
    return () => channel.close();
  }, []);

  useEffect(() => {
    if (ready) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      if (skipNextSaveRef.current) {
        skipNextSaveRef.current = false;
        return;
      }
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          setSyncStatus("Salvando no banco...");
          const response = await fetch("/api/workspace", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ workspace }),
          });
          const payload = (await response.json().catch(() => ({}))) as { updatedAt?: string; user?: SessionUser; error?: string };
          const savedUser = payload.user;
          if (savedUser) {
            setCurrentUser((current) =>
              current.email === savedUser.email && current.name === savedUser.name && current.role === savedUser.role
                ? current
                : savedUser,
            );
          }
          if (payload.updatedAt) serverUpdatedAtRef.current = payload.updatedAt;
          setSyncStatus(response.ok ? "Salvo no banco" : payload.error ?? "Salvo localmente");
          if (response.ok) localChangeAtRef.current = 0;
          if (response.ok) channelRef.current?.postMessage({ type: "workspace-updated", workspace });
        } catch {
          setSyncStatus("Salvo localmente");
        } finally {
          saveTimerRef.current = null;
        }
      }, 600);
    }
  }, [workspace, ready]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    async function refreshWorkspace() {
      try {
        const response = await fetch("/api/workspace", { headers: { accept: "application/json" } });
        if (!response.ok) return;
        const payload = (await response.json()) as { workspace?: Workspace | null; updatedAt?: string | null; user?: SessionUser };
        if (cancelled) return;
        // Este polling roda a cada 5s. Trocar o objeto do usuario mesmo quando
        // nada mudou forcava um re-render global, que no canvas remontava nos e
        // arestas: o input perdia o foco e o arrasto era interrompido.
        const incomingUser = payload.user;
        if (incomingUser) {
          setCurrentUser((current) =>
            current.email === incomingUser.email && current.name === incomingUser.name && current.role === incomingUser.role
              ? current
              : incomingUser,
          );
        }
        if (Date.now() - localChangeAtRef.current < 10000 || saveTimerRef.current) return;
        if (payload.workspace?.boards?.length && isNewerServerUpdate(payload.updatedAt, serverUpdatedAtRef.current)) {
          const normalized = normalizeWorkspace(payload.workspace);
          serverUpdatedAtRef.current = payload.updatedAt;
          skipNextSaveRef.current = true;
          setWorkspace(normalized);
          setActiveBoardId((current) => normalized.boards.some((candidate) => candidate.id === current) ? current : normalized.boards[0].id);
          setSyncStatus("Atualizado por colaboração");
        }
      } catch {
        // Local state remains authoritative while offline.
      }
    }

    const interval = window.setInterval(refreshWorkspace, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    async function refreshPresence() {
      try {
        await fetch("/api/collaboration", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ boardId: activeBoardId }),
        });
        const response = await fetch("/api/collaboration", { headers: { accept: "application/json" } });
        if (!response.ok) return;
        const payload = (await response.json()) as { users?: PresenceUser[] };
        if (!cancelled) setPresenceUsers(payload.users ?? []);
      } catch {
        if (!cancelled) {
          setPresenceUsers([{ ...currentUser, board_id: activeBoardId, last_seen: new Date().toISOString() }]);
        }
      }
    }

    refreshPresence();
    const interval = window.setInterval(refreshPresence, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activeBoardId, currentUser, ready]);

  const board = workspace.boards.find((item) => item.id === activeBoardId) ?? workspace.boards[0];
  const boardStatusOptions = useMemo(() => getStatusOptions(board), [board]);
  useEffect(() => {
    setSelectedColumnIds((current) => current.filter((columnId) => board.columns.some((column) => column.id === columnId)));
  }, [board.columns]);
  useEffect(() => {
    if (statusFilter !== "Todos" && !boardStatusOptions.includes(statusFilter)) setStatusFilter("Todos");
  }, [boardStatusOptions, statusFilter]);
  const allItems = useMemo(() => board.groups.flatMap((group) => group.items.map((item) => ({ ...item, group }))), [board]);
  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const text = [item.title, ...Object.values(item.values).map(String)].join(" ").toLowerCase();
      const matchesSearch = text.includes(query.toLowerCase());
      const matchesStatus = statusFilter === "Todos" || item.values.status === statusFilter;
      const matchesOwner = ownerFilter === "Todos" || item.values.owner === ownerFilter;
      const matchesPriority = priorityFilter === "Todas" || item.values.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesOwner && matchesPriority;
    }).sort((a, b) => compareItems(a, b, sortMode));
  }, [allItems, query, statusFilter, ownerFilter, priorityFilter, sortMode]);
  useEffect(() => {
    setSelectedRowIds((current) => current.filter((itemId) => allItems.some((item) => item.id === itemId)));
  }, [allItems]);
  const selectedItem = allItems.find((item) => item.id === selectedItemId);
  const currentRole = currentUser.role;
  const canEdit = currentRole === "owner" || currentRole === "editor";
  const canManageStructure = currentRole === "owner";

  function updateBoard(nextBoard: Board) {
    if (!canEdit) return;
    localChangeAtRef.current = Date.now();
    setWorkspace((current) => ({
      ...current,
      boards: current.boards.map((candidate) => (candidate.id === nextBoard.id ?nextBoard : candidate)),
    }));
  }

  function patchBoard(mutator: (draft: Board) => Board) {
    updateBoard(mutator(board));
  }

  function addActivity(message: string, base = board) {
    return { ...base, activity: [`${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} - ${message}`, ...base.activity].slice(0, 12) };
  }

  function resetWorkspace() {
    if (!canManageStructure) return;
    localChangeAtRef.current = Date.now();
    const freshWorkspace = normalizeWorkspace(structuredClone(initialWorkspace));
    setWorkspace(freshWorkspace);
    setActiveBoardId(freshWorkspace.boards[0].id);
    setSelectedItemId(null);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(freshWorkspace));
  }

  function addBoard() {
    if (!canManageStructure) return;
    localChangeAtRef.current = Date.now();
    const newBoard: Board = {
      id: cryptoId(),
      name: `Novo quadro ${workspace.boards.length + 1}`,
      description: "Quadro flexível para organizar rotinas, entregas e prioridades.",
      type: "Equipe",
      columns: board.columns,
      groups: [{ id: cryptoId(), name: "Novo grupo", color: "#2f6fed", items: [] }],
      automations: [],
      activity: ["Quadro criado"],
    };
    setWorkspace((current) => ({ ...current, boards: [...current.boards, newBoard] }));
    setActiveBoardId(newBoard.id);
  }

  function createBoardFromTemplate(templateId: string) {
    if (!canManageStructure) return;
    localChangeAtRef.current = Date.now();
    const template = boardTemplates.find((item) => item.id === templateId);
    if (!template) return;
    const newBoard = normalizeBoard(template.create(workspace.boards.length + 1), initialWorkspace.boards[0], workspace.boards.length);
    setWorkspace((current) => ({ ...current, boards: [...current.boards, newBoard] }));
    setActiveBoardId(newBoard.id);
    setTemplatePanel(false);
  }

  function saveCurrentFilter() {
    if (!canEdit) return;
    localChangeAtRef.current = Date.now();
    const nameParts = [
      query ? `"${query}"` : null,
      statusFilter !== "Todos" ? statusFilter : null,
      ownerFilter !== "Todos" ? ownerFilter : null,
      priorityFilter !== "Todas" ? priorityFilter : null,
    ].filter(Boolean);
    const filter: SavedFilter = {
      id: cryptoId(),
      name: nameParts.join(" - ") || `Filtro ${workspace.savedFilters.length + 1}`,
      query,
      status: statusFilter,
      owner: ownerFilter,
      priority: priorityFilter,
      sort: sortMode,
    };
    setWorkspace((current) => ({ ...current, savedFilters: [filter, ...current.savedFilters].slice(0, 10) }));
  }

  function applySavedFilter(filter: SavedFilter) {
    setQuery(filter.query);
    setStatusFilter(filter.status);
    setOwnerFilter(filter.owner);
    setPriorityFilter(filter.priority);
    setSortMode(filter.sort);
  }

  function deleteSavedFilter(filterId: string) {
    if (!canEdit) return;
    localChangeAtRef.current = Date.now();
    setWorkspace((current) => ({ ...current, savedFilters: current.savedFilters.filter((filter) => filter.id !== filterId) }));
  }

  function toggleWidget(widgetId: string) {
    if (!canEdit) return;
    localChangeAtRef.current = Date.now();
    setWorkspace((current) => {
      const enabled = current.dashboardWidgets.includes(widgetId);
      return {
        ...current,
        dashboardWidgets: enabled
          ? current.dashboardWidgets.filter((item) => item !== widgetId)
          : [...current.dashboardWidgets, widgetId],
      };
    });
  }

  function duplicateBoard() {
    if (!canManageStructure) return;
    const clone: Board = {
      ...board,
      id: cryptoId(),
      name: `${board.name} cópia`,
      groups: board.groups.map((group) => ({
        ...group,
        id: cryptoId(),
        items: group.items.map((item) => ({ ...item, id: cryptoId(), subitems: item.subitems.map((sub) => ({ ...sub, id: cryptoId() })) })),
      })),
      activity: ["Quadro duplicado"],
    };
    setWorkspace((current) => ({ ...current, boards: [...current.boards, clone] }));
    setActiveBoardId(clone.id);
  }

  function deleteBoard() {
    if (!canManageStructure) return;
    if (workspace.boards.length === 1) return;
    const remaining = workspace.boards.filter((candidate) => candidate.id !== board.id);
    setWorkspace((current) => ({ ...current, boards: remaining }));
    setActiveBoardId(remaining[0].id);
  }

  function addGroup() {
    patchBoard((current) =>
      addActivity("Novo grupo criado", {
        ...current,
        groups: [...current.groups, { id: cryptoId(), name: `Grupo ${current.groups.length + 1}`, color: "#6b55d9", items: [] }],
      }),
    );
  }

  function updateGroup(groupId: string, patch: Partial<Pick<Group, "name" | "color" | "position" | "scripts">>) {
    patchBoard((current) => ({
      ...current,
      groups: current.groups.map((group) => (group.id === groupId ?{ ...group, ...patch } : group)),
    }));
  }

  function duplicateGroup(groupId: string) {
    patchBoard((current) => {
      const source = current.groups.find((group) => group.id === groupId);
      if (!source) return current;
      const clone: Group = {
        ...source,
        id: cryptoId(),
        name: `${source.name} cópia`,
        items: source.items.map((item) => cloneItem(item)),
      };
      return addActivity("Grupo duplicado", { ...current, groups: [...current.groups, clone] });
    });
  }

  function deleteGroup(groupId: string) {
    if (board.groups.length === 1) return;
    patchBoard((current) => addActivity("Grupo removido", { ...current, groups: current.groups.filter((group) => group.id !== groupId) }));
  }

  // Operacoes de grupo especificas do canvas: precisam cuidar de posicao e das
  // conexoes, que as versoes usadas pela tabela/kanban desconhecem.
  function canvasAddGroupAt(position: CanvasPosition) {
    patchBoard((current) =>
      addActivity("Nova fase criada no canvas", {
        ...current,
        groups: [...current.groups, { id: cryptoId(), name: `Fase ${current.groups.length + 1}`, color: "#6b55d9", items: [], position, scripts: [] }],
      }),
    );
  }

  function canvasDuplicateGroup(groupId: string) {
    patchBoard((current) => {
      const source = current.groups.find((group) => group.id === groupId);
      if (!source) return current;
      const base = source.position ?? { x: 0, y: 0 };
      const clone: Group = {
        ...source,
        id: cryptoId(),
        name: `${source.name} cópia`,
        items: source.items.map((item) => cloneItem(item)),
        scripts: (source.scripts ?? []).map((script) => ({ ...script, id: cryptoId() })),
        position: { x: base.x + 48, y: base.y + 48 },
      };
      return addActivity("Fase duplicada no canvas", { ...current, groups: [...current.groups, clone] });
    });
  }

  function canvasDeleteGroup(groupId: string) {
    if (board.groups.length === 1) return;
    patchBoard((current) =>
      addActivity("Fase removida do canvas", {
        ...current,
        groups: current.groups.filter((group) => group.id !== groupId),
        connections: (current.connections ?? []).filter(
          (connection) => connection.sourceGroupId !== groupId && connection.targetGroupId !== groupId,
        ),
      }),
    );
  }

  function canvasAddLinkedGroup(sourceGroupId: string) {
    patchBoard((current) => {
      const source = current.groups.find((group) => group.id === sourceGroupId);
      if (!source) return current;
      const base = source.position ?? { x: 0, y: 0 };
      const created: Group = {
        id: cryptoId(),
        name: `Fase ${current.groups.length + 1}`,
        color: source.color,
        items: [],
        position: { x: base.x + 320, y: base.y },
        scripts: [],
      };
      const connection: Connection = { id: cryptoId(), sourceGroupId, targetGroupId: created.id };
      return addActivity("Fase ligada criada", {
        ...current,
        groups: [...current.groups, created],
        connections: [...(current.connections ?? []), connection],
      });
    });
  }

  function addItem(groupId: string, title = "Novo item") {
    const defaults: Record<string, string | number | boolean> = {};
    board.columns.forEach((column) => {
      defaults[column.id] = defaultValue(column);
    });
    const creationAutomations = board.automations.filter((automation) => automation.active && automation.trigger === "Quando item for criado");
    creationAutomations.forEach((automation) => {
      if (automation.action === "Atribuir Ana Lima") defaults.owner = "Ana Lima";
      if (automation.action === "Alterar status para Em andamento") defaults.status = "Em andamento";
      if (automation.action === "Alterar status para Travado") defaults.status = "Travado";
    });
    const item: Item = {
      id: cryptoId(),
      title,
      values: defaults,
      subitems: [],
      comments: [],
      updatedAt: new Date().toISOString(),
    };
    patchBoard((current) => {
      const next = {
        ...current,
        groups: current.groups.map((group) => (group.id === groupId ?{ ...group, items: [...group.items, item] } : group)),
        automations: current.automations.map((automation) =>
          creationAutomations.some((created) => created.id === automation.id)
            ?{ ...automation, history: [`Novo item acionou: ${automation.action}`, ...automation.history].slice(0, 8) }
            : automation,
        ),
      };
      return addActivity("Novo item criado", next);
    });
  }

  function deleteItem(itemId: string) {
    patchBoard((current) =>
      addActivity("Item removido", {
        ...current,
        groups: current.groups.map((group) => ({ ...group, items: group.items.filter((item) => item.id !== itemId) })),
      }),
    );
    if (selectedItemId === itemId) setSelectedItemId(null);
  }

  function duplicateItem(itemId: string) {
    patchBoard((current) =>
      addActivity("Item duplicado", {
        ...current,
        groups: current.groups.map((group) => {
          const source = group.items.find((item) => item.id === itemId);
          return source ?{ ...group, items: [...group.items, { ...cloneItem(source), title: `${source.title} cópia` }] } : group;
        }),
      }),
    );
  }

  function toggleRowSelection(itemId: string) {
    setSelectedRowIds((current) =>
      current.includes(itemId) ? current.filter((candidate) => candidate !== itemId) : [...current, itemId],
    );
  }

  function toggleAllVisibleRows(itemIds: string[]) {
    setSelectedRowIds((current) => (itemIds.every((itemId) => current.includes(itemId)) ? [] : itemIds));
  }

  function clearRowSelection() {
    setSelectedRowIds([]);
  }

  // Usada pela selecao por retangulo do canvas: define a selecao de uma vez,
  // opcionalmente somando a' que ja existe (Shift).
  function selectRows(itemIds: string[], additive = false) {
    setSelectedRowIds((current) => {
      if (!additive) return itemIds;
      const merged = new Set(current);
      itemIds.forEach((itemId) => merged.add(itemId));
      return [...merged];
    });
  }

  function bulkDuplicateRows() {
    if (!canEdit || !selectedRowIds.length) return;
    patchBoard((current) =>
      addActivity(`${selectedRowIds.length} linha(s) duplicada(s)`, {
        ...current,
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.flatMap((item) =>
            selectedRowIds.includes(item.id) ? [item, { ...cloneItem(item), title: `${item.title} cópia` }] : [item],
          ),
        })),
      }),
    );
    setSelectedRowIds([]);
  }

  function bulkDeleteRows() {
    if (!canEdit || !selectedRowIds.length) return;
    patchBoard((current) =>
      addActivity(`${selectedRowIds.length} linha(s) removida(s)`, {
        ...current,
        groups: current.groups.map((group) => ({ ...group, items: group.items.filter((item) => !selectedRowIds.includes(item.id)) })),
      }),
    );
    if (selectedItemId && selectedRowIds.includes(selectedItemId)) setSelectedItemId(null);
    setSelectedRowIds([]);
  }

  function moveItem(itemId: string, targetBoardId: string, targetGroupId: string, beforeItemId: string | null = null) {
    if (!canEdit) return;
    setWorkspace((current) => {
      const sourceBoard = current.boards.find((candidate) => candidate.groups.some((group) => group.items.some((item) => item.id === itemId)));
      const targetBoard = current.boards.find((candidate) => candidate.id === targetBoardId);
      const sourceItem = sourceBoard?.groups.flatMap((group) => group.items).find((item) => item.id === itemId);
      if (!sourceBoard || !targetBoard || !sourceItem || beforeItemId === itemId) return current;
      const movedItem = alignItemForBoard(sourceItem, targetBoard);
      const placeItem = (items: Item[]) => {
        if (!beforeItemId) return [...items, movedItem];
        const targetIndex = items.findIndex((item) => item.id === beforeItemId);
        if (targetIndex < 0) return [...items, movedItem];
        const nextItems = [...items];
        nextItems.splice(targetIndex, 0, movedItem);
        return nextItems;
      };
      const boards = current.boards.map((candidate) => {
        if (candidate.id === sourceBoard.id && candidate.id === targetBoard.id) {
          return addActivity("Item movido de grupo", {
            ...candidate,
            groups: candidate.groups.map((group) => ({
              ...group,
              items:
                group.id === targetGroupId
                  ? placeItem(group.items.filter((item) => item.id !== itemId))
                  : group.items.filter((item) => item.id !== itemId),
            })),
          });
        }
        if (candidate.id === sourceBoard.id) {
          return addActivity(`Item movido para ${targetBoard.name}`, {
            ...candidate,
            groups: candidate.groups.map((group) => ({ ...group, items: group.items.filter((item) => item.id !== itemId) })),
          });
        }
        if (candidate.id === targetBoard.id) {
          return addActivity(`Item recebido de ${sourceBoard.name}`, {
            ...candidate,
            groups: candidate.groups.map((group) => (group.id === targetGroupId ?{ ...group, items: placeItem(group.items) } : group)),
          });
        }
        return candidate;
      });
      return { ...current, boards };
    });
    setActiveBoardId(targetBoardId);
  }

  function bulkMoveRows(targetBoardId: string, targetGroupId: string) {
    if (!canEdit || !selectedRowIds.length) return;
    setWorkspace((current) => {
      const targetBoard = current.boards.find((candidate) => candidate.id === targetBoardId);
      if (!targetBoard) return current;
      const selectedSet = new Set(selectedRowIds);
      const movingItems = current.boards
        .flatMap((candidateBoard) => candidateBoard.groups.flatMap((group) => group.items))
        .filter((item) => selectedSet.has(item.id))
        .map((item) => alignItemForBoard(item, targetBoard));
      if (!movingItems.length) return current;
      const sourceNames = current.boards
        .filter((candidateBoard) => candidateBoard.groups.some((group) => group.items.some((item) => selectedSet.has(item.id))))
        .map((candidateBoard) => candidateBoard.name)
        .join(", ");

      const boards = current.boards.map((candidateBoard) => {
        const withoutSelected = {
          ...candidateBoard,
          groups: candidateBoard.groups.map((group) => ({ ...group, items: group.items.filter((item) => !selectedSet.has(item.id)) })),
        };
        if (candidateBoard.id !== targetBoardId) {
          return candidateBoard.groups.some((group) => group.items.some((item) => selectedSet.has(item.id)))
            ? addActivity(`${selectedRowIds.length} linha(s) movida(s) para ${targetBoard.name}`, withoutSelected)
            : withoutSelected;
        }
        return addActivity(`Recebeu ${movingItems.length} linha(s) de ${sourceNames || "outro quadro"}`, {
          ...withoutSelected,
          groups: withoutSelected.groups.map((group) => (group.id === targetGroupId ?{ ...group, items: [...group.items, ...movingItems] } : group)),
        });
      });
      return { ...current, boards };
    });
    setActiveBoardId(targetBoardId);
    setSelectedRowIds([]);
  }

  function updateCell(itemId: string, column: Column, value: string | number | boolean) {
    patchBoard((current) => {
      const bulkCellTargetIds = selectedRowIds.includes(itemId) ? new Set(selectedRowIds) : new Set([itemId]);
      const updatedAt = new Date().toISOString();
      let next = {
        ...current,
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.map((item) =>
            bulkCellTargetIds.has(item.id)
              ?{ ...item, values: { ...item.values, [column.id]: value }, updatedAt }
              : item,
          ),
        })),
      };
      if (column.type === "status" && value === "Concluído") {
        const completedAutomations = next.automations.filter(
          (automation) => automation.active && automation.trigger === "Quando status mudar para Concluído",
        );
        const shouldMoveToExecution = completedAutomations.some((automation) => automation.action === "Mover para grupo Execução");
        if (shouldMoveToExecution) {
          const movedItems = next.groups.flatMap((group) => group.items).filter((item) => bulkCellTargetIds.has(item.id));
          const executionGroupId = findExecutionGroupId(next);
          if (movedItems.length && executionGroupId) {
            next = {
              ...next,
              groups: next.groups.map((group) => ({
                ...group,
                items:
                  group.id === executionGroupId
                    ? [...group.items.filter((item) => !bulkCellTargetIds.has(item.id)), ...movedItems]
                    : group.items.filter((item) => !bulkCellTargetIds.has(item.id)),
              })),
            };
          }
        }
        next = {
          ...next,
          automations: next.automations.map((automation) =>
            completedAutomations.some((completed) => completed.id === automation.id)
              ?{ ...automation, history: [`Status concluído acionado: ${automation.action}`, ...automation.history].slice(0, 8) }
              : automation,
          ),
        };
        next = addActivity(`Automação acionada em ${bulkCellTargetIds.size} linha(s)`, next);
      } else if (bulkCellTargetIds.size > 1) {
        next = addActivity(`${bulkCellTargetIds.size} linha(s) atualizada(s) em ${column.name}`, next);
      }
      return next;
    });
  }

  function updateItemStatus(itemId: string, status: string) {
    const statusColumn = findStatusColumn(board) ?? { id: "status", name: "Status", type: "status" as const, category: "Essenciais", options: statusOptions };
    updateCell(itemId, statusColumn, status);
  }

  function updateItemTitle(itemId: string, title: string) {
    patchBoard((current) => ({
      ...current,
      groups: current.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.id === itemId ? { ...item, title, updatedAt: new Date().toISOString() } : item,
        ),
      })),
    }));
  }

  function addColumn(template: Column) {
    const id = `${template.type}-${cryptoId().slice(0, 5)}`;
    const column: Column = {
      ...template,
      id,
      name: template.name,
      formula: template.type === "formula" ? DEFAULT_FORMULA : template.formula,
      mirrorSource: template.type === "mirror" ? board.columns[0]?.id : template.mirrorSource,
    };
    patchBoard((current) =>
      addActivity(`${column.name} adicionado à central de campos`, {
        ...current,
        columns: [...current.columns, column],
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.map((item) => ({ ...item, values: { ...item.values, [id]: defaultValue(column) } })),
        })),
      }),
    );
  }

  function reorderColumn(sourceColumnId: string, targetColumnId: string) {
    if (!canEdit || sourceColumnId === targetColumnId) return;
    patchBoard((current) => {
      const sourceIndex = current.columns.findIndex((column) => column.id === sourceColumnId);
      const targetIndex = current.columns.findIndex((column) => column.id === targetColumnId);
      if (sourceIndex < 0 || targetIndex < 0) return current;
      const nextColumns = [...current.columns];
      const [movedColumn] = nextColumns.splice(sourceIndex, 1);
      nextColumns.splice(targetIndex, 0, movedColumn);
      return addActivity("Coluna movida", { ...current, columns: nextColumns });
    });
  }

  function updateColumn(columnId: string, patch: Partial<Column>) {
    patchBoard((current) => ({
      ...current,
      columns: current.columns.map((column) => (column.id === columnId ? { ...column, ...patch } : column)),
    }));
  }

  function updateColumnOptionsAcrossBoards(sourceColumn: Column, options: string[], previousOptions = sourceColumn.options ?? []) {
    if (!canEdit || !options.length) return;
    const nextOptions = uniqueOptions(options);
    if (optionListsEqual(previousOptions, nextOptions)) return;
    localChangeAtRef.current = Date.now();
    setWorkspace((current) => ({
      ...current,
      boards: current.boards.map((candidateBoard) => {
        const matchedColumnIds = candidateBoard.columns
          .filter((column) => columnsShareOptions(column, sourceColumn))
          .map((column) => column.id);
        const updatedColumns = candidateBoard.columns.map((column) => (matchedColumnIds.includes(column.id) ? { ...column, options: nextOptions } : column));
        const updatedGroups = candidateBoard.groups.map((group) => ({
          ...group,
          items: group.items.map((item) => {
            const nextValues = { ...item.values };
            let changed = false;
            for (const columnId of matchedColumnIds) {
              const currentValue = nextValues[columnId];
              const nextValue = reconcileOptionValue(currentValue, previousOptions, nextOptions);
              if (nextValue !== currentValue) {
                nextValues[columnId] = nextValue;
                changed = true;
              }
            }
            return changed ?{ ...item, values: nextValues, updatedAt: new Date().toISOString() } : item;
          }),
        }));
        return candidateBoard.id === board.id
          ? addActivity(`Opcoes de ${sourceColumn.name} atualizadas`, { ...candidateBoard, columns: updatedColumns, groups: updatedGroups })
          : { ...candidateBoard, columns: updatedColumns, groups: updatedGroups };
      }),
    }));
  }

  function duplicateColumn(columnId: string) {
    const source = board.columns.find((column) => column.id === columnId);
    if (!source) return;
    const id = `${source.type}-${cryptoId().slice(0, 5)}`;
    const column: Column = { ...source, id, name: `${source.name} cópia` };
    patchBoard((current) =>
      addActivity("Coluna duplicada", {
        ...current,
        columns: [...current.columns, column],
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.map((item) => ({ ...item, values: { ...item.values, [id]: item.values[columnId] ?? defaultValue(column) } })),
        })),
      }),
    );
  }

  function moveColumn(columnId: string, direction: -1 | 1) {
    patchBoard((current) => {
      const index = current.columns.findIndex((column) => column.id === columnId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.columns.length) return current;
      const nextColumns = [...current.columns];
      [nextColumns[index], nextColumns[target]] = [nextColumns[target], nextColumns[index]];
      return { ...current, columns: nextColumns };
    });
  }

  function removeColumn(columnId: string) {
    if (["status", "owner", "due"].includes(columnId)) return;
    patchBoard((current) =>
      addActivity("Coluna removida", {
        ...current,
        columns: current.columns.filter((column) => column.id !== columnId),
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.map((item) => {
            const nextValues = { ...item.values };
            delete nextValues[columnId];
            return { ...item, values: nextValues };
          }),
        })),
      }),
    );
  }

  function toggleColumnSelection(columnId: string) {
    setSelectedColumnIds((current) =>
      current.includes(columnId) ? current.filter((item) => item !== columnId) : [...current, columnId],
    );
  }

  function clearColumnSelection() {
    setSelectedColumnIds([]);
  }

  function bulkDuplicateColumns() {
    if (!canEdit || !selectedColumnIds.length) return;
    patchBoard((current) => {
      let next = current;
      selectedColumnIds.forEach((columnId) => {
        const source = next.columns.find((column) => column.id === columnId);
        if (!source) return;
        const id = `${source.type}-${cryptoId().slice(0, 5)}`;
        const column: Column = { ...source, id, name: `${source.name} cópia` };
        next = {
          ...next,
          columns: [...next.columns, column],
          groups: next.groups.map((group) => ({
            ...group,
            items: group.items.map((item) => ({ ...item, values: { ...item.values, [id]: item.values[columnId] ?? defaultValue(column) } })),
          })),
        };
      });
      return addActivity(`${selectedColumnIds.length} coluna(s) duplicada(s)`, next);
    });
    setSelectedColumnIds([]);
  }

  function bulkRemoveColumns() {
    const removable = selectedColumnIds.filter((columnId) => !["status", "owner", "due"].includes(columnId));
    if (!canEdit || !removable.length) return;
    patchBoard((current) =>
      addActivity(`${removable.length} coluna(s) removida(s)`, {
        ...current,
        columns: current.columns.filter((column) => !removable.includes(column.id)),
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.map((item) => {
            const nextValues = { ...item.values };
            removable.forEach((columnId) => delete nextValues[columnId]);
            return { ...item, values: nextValues };
          }),
        })),
      }),
    );
    setSelectedColumnIds([]);
  }

  function bulkSetColumnWidth(width: number) {
    if (!canEdit || !selectedColumnIds.length) return;
    patchBoard((current) => ({
      ...current,
      columns: current.columns.map((column) => (selectedColumnIds.includes(column.id) ?{ ...column, width } : column)),
    }));
  }

  function toggleAutomation(automationId: string) {
    patchBoard((current) => ({
      ...current,
      automations: current.automations.map((automation) =>
        automation.id === automationId ?{ ...automation, active: !automation.active } : automation,
      ),
    }));
  }

  function deleteAutomation(automationId: string) {
    patchBoard((current) => addActivity("Automação removida", { ...current, automations: current.automations.filter((automation) => automation.id !== automationId) }));
  }

  function addAutomation(trigger: string, action: string, condition = "Sempre") {
    patchBoard((current) =>
      addActivity("Automação criada", {
        ...current,
        automations: [
          ...current.automations,
          {
            id: cryptoId(),
            name: `${trigger.replace("Quando ", "")}`,
            trigger,
            condition,
            action,
            active: true,
            history: [],
          },
        ],
      }),
    );
  }

  function runAutomations() {
    const today = new Date().toISOString().slice(0, 10);
    patchBoard((current) => {
      let changedItems = 0;
      const activeAutomations = current.automations.filter((automation) => automation.active);
      const recurringItems: Item[] = [];
      const moveToExecutionIds = new Set<string>();
      const nextGroups = current.groups.map((group) => ({
        ...group,
        items: group.items.map((item) => {
          const nextValues = { ...item.values };
          const nextComments = [...item.comments];
          let itemChanged = false;
          activeAutomations.forEach((automation) => {
            if (!automationMatches(automation, item, today)) return;
            if (automation.action === "Registrar alerta interno") {
              nextComments.unshift(`Alerta interno: ${automation.trigger} (${today})`);
              itemChanged = true;
            }
            if (automation.action === "Registrar conclusão na atividade") {
              nextComments.unshift(`Conclusão registrada automaticamente em ${today}`);
              itemChanged = true;
            }
            if (automation.action === "Atribuir Ana Lima" && nextValues.owner !== "Ana Lima") {
              nextValues.owner = "Ana Lima";
              itemChanged = true;
            }
            if (automation.action === "Alterar status para Em andamento" && nextValues.status !== "Em andamento") {
              nextValues.status = "Em andamento";
              itemChanged = true;
            }
            if (automation.action === "Alterar status para Travado" && nextValues.status !== "Travado") {
              nextValues.status = "Travado";
              itemChanged = true;
            }
            if (automation.action === "Mover para grupo Execução") {
              moveToExecutionIds.add(item.id);
              itemChanged = true;
            }
            const recurrenceKey = `_recurrence_${automation.id}`;
            if (automation.action === "Criar tarefa recorrente" && String(item.values.due) <= today && item.values[recurrenceKey] !== today) {
              const nextDue = new Date(today + "T00:00:00");
              nextDue.setDate(nextDue.getDate() + 7);
              nextValues[recurrenceKey] = today;
              recurringItems.push({
                ...cloneItem(item),
                title: `${item.title} recorrente`,
                values: { ...item.values, status: "Backlog", due: nextDue.toISOString().slice(0, 10), progress: 0 },
              });
              itemChanged = true;
            }
          });
          if (itemChanged) changedItems += 1;
          return itemChanged ?{ ...item, values: nextValues, comments: nextComments.slice(0, 12), updatedAt: new Date().toISOString() } : item;
        }),
      }));
      const executionGroupId = findExecutionGroupId(current);
      const movingItems = nextGroups.flatMap((group) => group.items).filter((item) => moveToExecutionIds.has(item.id));
      const movedGroups = moveToExecutionIds.size && executionGroupId
        ? nextGroups.map((group) => ({
          ...group,
          items:
            group.id === executionGroupId
              ? [...group.items.filter((item) => !moveToExecutionIds.has(item.id)), ...movingItems]
              : group.items.filter((item) => !moveToExecutionIds.has(item.id)),
        }))
        : nextGroups;
      const groupsWithRecurringItems = recurringItems.length
        ? movedGroups.map((group, index) => (index === 0 ?{ ...group, items: [...group.items, ...recurringItems] } : group))
        : movedGroups;
      const next = {
        ...current,
        groups: groupsWithRecurringItems,
        automations: current.automations.map((automation) =>
          automation.active
            ? { ...automation, history: [`Verificação executada: ${changedItems + recurringItems.length} ação(ões)`, ...automation.history].slice(0, 8) }
            : automation,
        ),
      };
      return addActivity(`Automações verificadas: ${changedItems + recurringItems.length} ação(ões)`, next);
    });
  }

  function addSubitem(itemId: string) {
    patchBoard((current) => ({
      ...current,
      groups: current.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.id === itemId
            ? { ...item, subitems: [...item.subitems, { id: cryptoId(), title: "Novo subitem", done: false }] }
            : item,
        ),
      })),
    }));
  }

  function toggleSubitem(itemId: string, subitemId: string) {
    patchBoard((current) => ({
      ...current,
      groups: current.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.id === itemId
            ?{ ...item, subitems: item.subitems.map((sub) => (sub.id === subitemId ?{ ...sub, done: !sub.done } : sub)) }
            : item,
        ),
      })),
    }));
  }

  function updateSubitemTitle(itemId: string, subitemId: string, title: string) {
    patchBoard((current) => ({
      ...current,
      groups: current.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.id === itemId
            ?{ ...item, subitems: item.subitems.map((sub) => (sub.id === subitemId ?{ ...sub, title } : sub)) }
            : item,
        ),
      })),
    }));
  }

  function deleteSubitem(itemId: string, subitemId: string) {
    patchBoard((current) => ({
      ...current,
      groups: current.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.id === itemId ?{ ...item, subitems: item.subitems.filter((sub) => sub.id !== subitemId) } : item,
        ),
      })),
    }));
  }

  function addComment(itemId: string, comment: string) {
    if (!comment.trim()) return;
    patchBoard((current) =>
      addActivity("Comentário adicionado", {
        ...current,
        groups: current.groups.map((group) => ({
          ...group,
          items: group.items.map((item) =>
            item.id === itemId ?{ ...item, comments: [comment.trim(), ...item.comments], updatedAt: new Date().toISOString() } : item,
          ),
        })),
      }),
    );
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "flowdesk-workspace.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    if (!canManageStructure) return;
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      localChangeAtRef.current = Date.now();
      if (file.name.toLowerCase().endsWith(".json")) {
        const imported = normalizeWorkspace(JSON.parse(await file.text()));
        if (imported.boards.length) {
          setWorkspace(imported);
          setActiveBoardId(imported.boards[0].id);
        }
      } else {
        const importedBoard = await importSpreadsheetAsBoard(file);
        setWorkspace((current) => ({ ...current, boards: [...current.boards, importedBoard] }));
        setActiveBoardId(importedBoard.id);
        setView("followup");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível importar este arquivo.";
      alert(message);
    }
    event.target.value = "";
  }

  return (
    <main className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <button
        className="sidebar-toggle"
        onClick={() => setSidebarCollapsed((current) => !current)}
        aria-expanded={!sidebarCollapsed}
        title={sidebarCollapsed ? "Mostrar menu lateral" : "Ocultar menu lateral"}
      >
        {sidebarCollapsed ? ">" : "<"}
      </button>
      <aside className="sidebar" aria-label="Navegação do workspace">
        <div className="brand">
          <span className="brand-mark">F</span>
          <div>
            <strong>{workspace.name}</strong>
            <small>organização operacional</small>
          </div>
        </div>
        <button className="primary full" onClick={addBoard} disabled={!canManageStructure} title="Criar quadro">
          + Quadro
        </button>
        <button className="secondary full" onClick={() => setTemplatePanel(true)} disabled={!canManageStructure} title="Criar por modelo">
          Modelos
        </button>
        <nav className="board-list">
          {workspace.boards.map((candidate) => (
            <button
              key={candidate.id}
              className={candidate.id === board.id ?"active" : ""}
              onClick={() => setActiveBoardId(candidate.id)}
              title={candidate.description}
            >
              <span>{candidate.name}</span>
              <small>{candidate.type}</small>
            </button>
          ))}
        </nav>
        <div className="sidebar-card">
          <strong>{workspace.members.length} membros</strong>
          <small>{currentUser.name}</small>
          <span className={`role-badge ${currentUser.role}`}>{roleLabel(currentUser.role)}</span>
          <div className="avatar-row">
            {workspace.members.map((member) => (
              <span key={member} title={member}>
                {member.slice(0, 1)}
              </span>
            ))}
          </div>
          <div className="presence-list">
            {(presenceUsers.length ? presenceUsers : [{ ...currentUser, board_id: activeBoardId, last_seen: new Date().toISOString() }]).slice(0, 5).map((member) => (
              <p key={member.email}><i />{member.name}<small>{member.board_id === activeBoardId ? "neste quadro" : "online"}</small></p>
            ))}
          </div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <input
              className="board-title"
              value={board.name}
              onChange={(event) => patchBoard((current) => ({ ...current, name: event.target.value }))}
              disabled={!canEdit}
              aria-label="Nome do quadro"
            />
            <input
              className="board-description"
              value={board.description}
              onChange={(event) => patchBoard((current) => ({ ...current, description: event.target.value }))}
              disabled={!canEdit}
              aria-label="Descrição do quadro"
            />
          </div>
          <div className="top-actions">
            <span className="sync-status">{syncStatus}</span>
            <button className="icon-button" onClick={() => setHistoryPanel(true)} title="Abrir historico do quadro" aria-label="Abrir historico"><Icon name="history" /></button>
            <button className="icon-button" onClick={exportJson} title="Exportar workspace" aria-label="Exportar workspace"><Icon name="export" /></button>
            <button className="icon-button" onClick={() => fileInputRef.current?.click()} disabled={!canManageStructure} title="Importar planilha ou backup" aria-label="Importar planilha ou backup"><Icon name="import" /></button>
            <input ref={fileInputRef} type="file" accept=".json,.csv,.tsv,.txt,.xlsx,application/json,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={importJson} />
          </div>
        </header>

        <div className="board-view-tabs tabs" role="tablist" aria-label="Visualizações do quadro">
          {viewOptions.map((option) => (
            <button key={option.id} className={view === option.id ?"active" : ""} onClick={() => setView(option.id)} role="tab">
              <Icon name={option.icon} /> {option.label}
            </button>
          ))}
        </div>

        <div className="toolbar">
          <div className="filters search-line">
            <input className="toolbar-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar itens, tags, pessoas..." />
            <button className={filtersOpen ? "active" : ""} onClick={() => setFiltersOpen((current) => !current)} title="Abrir filtros">Filtros</button>
            <div className={`filter-popover ${filtersOpen ? "open" : ""}`}>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filtrar por status">
              <option>Todos</option>
              {boardStatusOptions.map((status) => <option key={status}>{status}</option>)}
            </select>
            <select value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)} aria-label="Filtrar por responsável">
              <option>Todos</option>
              {people.map((person) => <option key={person}>{person}</option>)}
            </select>
            <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} aria-label="Filtrar por prioridade">
              <option>Todas</option>
              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
            </select>
            <select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} aria-label="Ordenar itens">
              <option value="updated">Atualização</option>
              <option value="due">Prazo</option>
              <option value="priority">Prioridade</option>
              <option value="progress">Progresso</option>
            </select>
            <div className="saved-filter-popover" aria-label="Filtros salvos">
              {workspace.savedFilters.map((filter) => (
                <span key={filter.id}>
                  <button onClick={() => applySavedFilter(filter)}>{filter.name}</button>
                  <button onClick={() => deleteSavedFilter(filter.id)} title="Excluir filtro">x</button>
                </span>
              ))}
            </div>
            </div>
            <button onClick={saveCurrentFilter} disabled={!canEdit} title="Salvar filtro atual">Salvar filtro</button>
            <button onClick={() => setAutomationPanel(true)} disabled={!canEdit} title="Abrir automações">Automações</button>
          </div>
        </div>

        {!canEdit && <div className="permission-banner">Modo visualização: altere o papel para Owner ou Editor para editar este workspace.</div>}

        <div className="saved-filters" aria-label="Filtros salvos">
          {workspace.savedFilters.map((filter) => (
            <span key={filter.id}>
              <button onClick={() => applySavedFilter(filter)}>{filter.name}</button>
              <button onClick={() => deleteSavedFilter(filter.id)} title="Excluir filtro" aria-label="Excluir filtro"><TrashIcon /></button>
            </span>
          ))}
        </div>

        <section className="content-grid">
          <div className="main-panel">
            {view === "table" && (
              <TableView
                workspace={workspace}
                board={board}
                editable={canEdit}
                selectedColumnIds={selectedColumnIds}
                selectedRowIds={selectedRowIds}
                filteredIds={new Set(filteredItems.map((item) => item.id))}
                onAddGroup={addGroup}
                onAddItem={addItem}
                onDeleteItem={deleteItem}
                onDuplicateItem={duplicateItem}
                onMoveItem={moveItem}
                onToggleColumnSelection={toggleColumnSelection}
                onClearColumnSelection={clearColumnSelection}
                onBulkDuplicateColumns={bulkDuplicateColumns}
                onBulkRemoveColumns={bulkRemoveColumns}
                onBulkSetColumnWidth={bulkSetColumnWidth}
                onToggleRowSelection={toggleRowSelection}
                onToggleAllVisibleRows={toggleAllVisibleRows}
                onClearRowSelection={clearRowSelection}
                onBulkDuplicateRows={bulkDuplicateRows}
                onBulkDeleteRows={bulkDeleteRows}
                onBulkMoveRows={bulkMoveRows}
                onAddColumn={addColumn}
                onUpdateCell={updateCell}
                onUpdateItemTitle={updateItemTitle}
                onSelectItem={setSelectedItemId}
                onRemoveColumn={removeColumn}
                onUpdateColumn={updateColumn}
                onUpdateColumnOptions={updateColumnOptionsAcrossBoards}
                onReorderColumn={reorderColumn}
                onUpdateGroup={updateGroup}
                onDuplicateGroup={duplicateGroup}
                onDeleteGroup={deleteGroup}
              />
            )}
            {view === "kanban" && <KanbanView board={board} items={filteredItems} onSelectItem={setSelectedItemId} onStatusChange={updateItemStatus} />}
            {view === "calendar" && <CalendarView items={filteredItems} onSelectItem={setSelectedItemId} />}
            {view === "timeline" && <TimelineView board={board} items={filteredItems} />}
            {view === "cards" && <CardsView board={board} items={filteredItems} onSelectItem={setSelectedItemId} />}
            {view === "followup" && <FollowUpView board={board} items={filteredItems} onSelectItem={setSelectedItemId} />}
            {view === "analytics" && <AnalyticsView board={board} items={filteredItems} widgets={workspace.dashboardWidgets} onToggleWidget={toggleWidget} />}
            {view === "canvas" && (
              <CanvasView
                board={board}
                editable={canEdit}
                onUpdateBoard={updateBoard}
                onUpdateGroup={updateGroup}
                onAddGroupAt={canvasAddGroupAt}
                onDuplicateGroup={canvasDuplicateGroup}
                onDeleteGroup={canvasDeleteGroup}
                onAddLinkedGroup={canvasAddLinkedGroup}
                onSelectItem={setSelectedItemId}
                onMoveItem={moveItem}
                onAddItem={addItem}
                selectedRowIds={selectedRowIds}
                onToggleRowSelection={toggleRowSelection}
                onClearRowSelection={clearRowSelection}
                onSelectRows={selectRows}
                onBulkMoveRows={bulkMoveRows}
              />
            )}
          </div>

          {false && (<aside className="inspector">
            <h2>Atividade recente</h2>
            <ul className="activity-list">
              {board.activity.map((activity, index) => <li key={`${activity}-${index}`}>{activity}</li>)}
            </ul>
            <h2>Item aberto</h2>
            {selectedItem ?(
              <div className="item-detail">
                <input
                  className="detail-title"
                  value={selectedItem.title}
                  onChange={(event) => updateItemTitle(selectedItem.id, event.target.value)}
                  disabled={!canEdit}
                  aria-label="Nome do item aberto"
                />
                <small>{selectedItem.group.name}</small>
                <button onClick={() => addSubitem(selectedItem.id)} disabled={!canEdit}>+ Subitem</button>
                <form
                  className="comment-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = event.currentTarget;
                    const input = form.elements.namedItem("comment") as HTMLInputElement;
                    addComment(selectedItem.id, input.value);
                    input.value = "";
                  }}
                >
                  <input name="comment" placeholder="Adicionar comentário..." disabled={!canEdit} />
                  <button disabled={!canEdit}>Enviar</button>
                </form>
                {selectedItem.subitems.map((subitem) => (
                  <label key={subitem.id} className="check-row">
                    <input type="checkbox" checked={subitem.done} disabled={!canEdit} onChange={() => toggleSubitem(selectedItem.id, subitem.id)} />
                    <input value={subitem.title} disabled={!canEdit} onChange={(event) => updateSubitemTitle(selectedItem.id, subitem.id, event.target.value)} aria-label="Nome do subitem" />
                    <button onClick={() => deleteSubitem(selectedItem.id, subitem.id)} disabled={!canEdit} title="Excluir subitem" aria-label="Excluir subitem"><TrashIcon /></button>
                  </label>
                ))}
                <p>{selectedItem.comments[0] ?? "Sem comentários ainda."}</p>
              </div>
            ) : (
              <p className="muted">Selecione um item para ver subitens, comentários e detalhes.</p>
            )}
          </aside>)}
        </section>
      </section>

      {historyPanel && (
        <Panel title="Histórico" onClose={() => setHistoryPanel(false)}>
          <ul className="activity-list drawer-list">
            {board.activity.map((activity, index) => <li key={`${activity}-${index}`}>{activity}</li>)}
          </ul>
        </Panel>
      )}

      {selectedItem && (
        <Panel title="Item aberto" onClose={() => setSelectedItemId(null)}>
          <div className="item-detail drawer-detail">
            <input
              className="detail-title"
              value={selectedItem.title}
              onChange={(event) => updateItemTitle(selectedItem.id, event.target.value)}
              disabled={!canEdit}
              aria-label="Nome do item aberto"
            />
            <small>{selectedItem.group.name}</small>
            <button onClick={() => addSubitem(selectedItem.id)} disabled={!canEdit}>+ Subitem</button>
            <form
              className="comment-form"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const input = form.elements.namedItem("comment") as HTMLInputElement;
                addComment(selectedItem.id, input.value);
                input.value = "";
              }}
            >
              <input name="comment" placeholder="Adicionar comentário..." disabled={!canEdit} />
              <button disabled={!canEdit}>Enviar</button>
            </form>
            {selectedItem.subitems.map((subitem) => (
              <label key={subitem.id} className="check-row">
                <input type="checkbox" checked={subitem.done} disabled={!canEdit} onChange={() => toggleSubitem(selectedItem.id, subitem.id)} />
                <input value={subitem.title} disabled={!canEdit} onChange={(event) => updateSubitemTitle(selectedItem.id, subitem.id, event.target.value)} aria-label="Nome do subitem" />
                <button onClick={() => deleteSubitem(selectedItem.id, subitem.id)} disabled={!canEdit} title="Excluir subitem">x</button>
              </label>
            ))}
            <div className="drawer-section">
              <h3>Atualizacoes</h3>
              <p>{selectedItem.comments[0] ?? "Sem comentários ainda."}</p>
            </div>
            {Boolean(selectedItem.group.scripts?.length) && (
              <details className="drawer-section">
                <summary><h3 style={{ display: "inline" }}>Scripts do grupo</h3></summary>
                {selectedItem.group.scripts!.map((script) => (
                  <div key={script.id} className="script-item">
                    <strong>{script.title}</strong>
                    <p style={{ whiteSpace: "pre-wrap" }}>{script.body}</p>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(script.body)}
                    >
                      Copiar
                    </button>
                  </div>
                ))}
              </details>
            )}
          </div>
        </Panel>
      )}

      {columnPanel && (
        <Panel title="Central de campos" onClose={() => setColumnPanel(false)}>
          <div className="catalog">
            {["Essenciais", "Colaboração", "Planejamento", "Dados", "Avançado"].map((category) => (
              <section key={category}>
                <h3>{category}</h3>
                {columnCatalog.filter((column) => column.category === category).map((column) => (
                  <button key={column.id} onClick={() => addColumn(column)} disabled={!canManageStructure}>
                    <span>{column.name}</span>
                    <small>{column.type}</small>
                  </button>
                ))}
              </section>
            ))}
          </div>
        </Panel>
      )}

      {templatePanel && (
        <Panel title="Modelos de quadro" onClose={() => setTemplatePanel(false)}>
          <div className="template-list">
            {boardTemplates.map((template) => (
              <button key={template.id} onClick={() => createBoardFromTemplate(template.id)} disabled={!canManageStructure}>
                <strong>{template.name}</strong>
                <small>{template.description}</small>
              </button>
            ))}
          </div>
        </Panel>
      )}

      {automationPanel && (
        <Panel title="Automações" onClose={() => setAutomationPanel(false)}>
          <button className="primary full" onClick={runAutomations} disabled={!canEdit}>Executar verificação agora</button>
          <div className="automation-composer">
            <label>
              Quando
              <select value={automationTrigger} onChange={(event) => setAutomationTrigger(event.target.value)}>
                {automationTriggers.map((trigger) => <option key={trigger}>{trigger}</option>)}
              </select>
            </label>
            <label>
              Se
              <select value={automationCondition} onChange={(event) => setAutomationCondition(event.target.value)}>
                {automationConditions.map((condition) => <option key={condition}>{condition}</option>)}
              </select>
            </label>
            <label>
              Então
              <select value={automationAction} onChange={(event) => setAutomationAction(event.target.value)}>
                {automationActions.map((action) => <option key={action}>{action}</option>)}
              </select>
            </label>
            <button onClick={() => addAutomation(automationTrigger, automationAction, automationCondition)} disabled={!canEdit}>Criar automação</button>
          </div>
          <div className="automation-builder">
            {[
              ["Quando status mudar para Concluído", "Registrar conclusão na atividade"],
              ["Quando data chegar", "Registrar alerta interno"],
              ["Quando item for criado", "Atribuir Ana Lima"],
              ["Quando prioridade for Crítica", "Alterar status para Em andamento"],
              ["Quando status estiver Travado", "Atribuir Ana Lima"],
              ["Quando progresso chegar a 100%", "Mover para grupo Execução"],
            ].map(([trigger, action]) => (
              <button key={trigger} onClick={() => addAutomation(trigger, action)} disabled={!canEdit}>
                <strong>{trigger}</strong>
                <small>{action}</small>
              </button>
            ))}
          </div>
          <div className="automation-list">
            {board.automations.map((automation) => (
              <article key={automation.id}>
                <label className="switch-row">
                  <input type="checkbox" checked={automation.active} disabled={!canEdit} onChange={() => toggleAutomation(automation.id)} />
                  <span>{automation.name}</span>
                </label>
                <p>{automation.trigger} se {automation.condition ?? "Sempre"} &rarr; {automation.action}</p>
                <button className="danger" onClick={() => deleteAutomation(automation.id)} disabled={!canEdit}>Excluir automação</button>
                <small>{automation.history[0] ?? "Sem execuções registradas"}</small>
              </article>
            ))}
          </div>
        </Panel>
      )}
    </main>
  );
}

const viewOptions: { id: ViewMode; label: string; icon: IconName }[] = [
  { id: "table", label: "Tabela", icon: "table" },
  { id: "kanban", label: "Kanban", icon: "kanban" },
  { id: "calendar", label: "Calendário", icon: "calendar" },
  { id: "timeline", label: "Timeline", icon: "timeline" },
  { id: "cards", label: "Cards", icon: "cards" },
  { id: "followup", label: "Follow Up", icon: "followup" },
  { id: "analytics", label: "Dashboard", icon: "analytics" },
  { id: "canvas", label: "Flow Canvas", icon: "canvas" },
];

function Icon({ name }: { name: IconName }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
      {name === "history" && <><path {...common} d="M4 12a8 8 0 1 0 2.34-5.66" /><path {...common} d="M4 5v5h5" /><path {...common} d="M12 8v5l3 2" /></>}
      {name === "export" && <><path {...common} d="M12 4v10" /><path {...common} d="m8 10 4 4 4-4" /><path {...common} d="M5 18h14" /></>}
      {name === "import" && <><path {...common} d="M12 20V10" /><path {...common} d="m8 14 4-4 4 4" /><path {...common} d="M5 6h14" /></>}
      {name === "table" && <><rect {...common} x="4" y="5" width="16" height="14" rx="2" /><path {...common} d="M4 10h16M9 5v14M15 5v14" /></>}
      {name === "kanban" && <><rect {...common} x="4" y="5" width="4" height="14" rx="1.5" /><rect {...common} x="10" y="5" width="4" height="10" rx="1.5" /><rect {...common} x="16" y="5" width="4" height="12" rx="1.5" /></>}
      {name === "calendar" && <><rect {...common} x="4" y="6" width="16" height="14" rx="2" /><path {...common} d="M8 4v4M16 4v4M4 10h16" /></>}
      {name === "timeline" && <><path {...common} d="M5 7h14M5 12h10M5 17h14" /><circle cx="5" cy="7" r="1.5" fill="currentColor" /><circle cx="5" cy="12" r="1.5" fill="currentColor" /><circle cx="5" cy="17" r="1.5" fill="currentColor" /></>}
      {name === "cards" && <><rect {...common} x="5" y="6" width="10" height="12" rx="2" /><path {...common} d="M9 4h8a2 2 0 0 1 2 2v10" /></>}
      {name === "followup" && <><path {...common} d="M5 12a7 7 0 1 0 2.05-4.95" /><path {...common} d="M5 6v5h5" /><path {...common} d="M12 8v4l3 2" /><path {...common} d="M4 19h6" /></>}
      {name === "analytics" && <><path {...common} d="M5 19V5M5 19h14" /><rect x="8" y="12" width="2.8" height="5" rx="1" fill="currentColor" /><rect x="12" y="8" width="2.8" height="9" rx="1" fill="currentColor" /><rect x="16" y="10" width="2.8" height="7" rx="1" fill="currentColor" /></>}
      {name === "canvas" && <><rect {...common} x="3.5" y="4" width="7" height="6" rx="1.5" /><rect {...common} x="13.5" y="14" width="7" height="6" rx="1.5" /><path {...common} d="M10.5 7h4a2 2 0 0 1 2 2v5" /></>}
    </svg>
  );
}

function SortIcon({ direction }: { direction: "asc" | "desc" }) {
  return (
    <svg className="sort-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={direction === "desc" ? "M4 6l4 4 4-4" : "M4 10l4-4 4 4"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GripIcon({ compact = false }: { compact?: boolean }) {
  const dots = compact ? [[7, 5], [7, 8], [7, 11]] : [[6, 5], [10, 5], [6, 8], [10, 8], [6, 11], [10, 11]];
  return (
    <svg className="grip-icon" viewBox="0 0 16 16" aria-hidden="true">
      {dots.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.1" fill="currentColor" />)}
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg className="mini-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 11.5 2.5 14l2.5-.5 7.2-7.2-2-2L3 11.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m9.5 4 2 2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="mini-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="mini-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 4h10M6 4V3h4v1M5 6l.5 7h5L11 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function defaultValue(column: Column) {
  if (column.type === "status") return getColumnOptions(column)[0] ?? "Backlog";
  if (column.type === "person") return getColumnOptions(column)[0] ?? people[0];
  if (column.type === "date") return new Date().toISOString().slice(0, 10);
  if (column.type === "priority") return getColumnOptions(column)[0] ?? "Média";
  if (column.type === "dropdown") return getColumnOptions(column)[0] ?? "";
  if (column.type === "duration") return 1;
  if (column.type === "progress" || column.type === "number" || column.type === "rating" || column.type === "currency") return 0;
  if (column.type === "checkbox") return false;
  if (column.type === "formula") return "Calculado automaticamente";
  if (column.type === "mirror") return "Espelho configurável";
  return "";
}

function insertColumnNearStart(columns: Column[], column: Column) {
  const nextColumns = [...columns];
  const requiredCount = nextColumns.filter((item) => ["status", "owner", "due"].includes(item.id)).length;
  nextColumns.splice(Math.max(0, requiredCount), 0, column);
  return nextColumns;
}

function cloneItem(item: Item): Item {
  return {
    ...item,
    id: cryptoId(),
    values: { ...item.values },
    subitems: item.subitems.map((subitem) => ({ ...subitem, id: cryptoId() })),
    comments: [...item.comments],
    updatedAt: new Date().toISOString(),
  };
}

function alignItemForBoard(item: Item, board: Board): Item {
  const values: Record<string, string | number | boolean> = {};
  board.columns.forEach((column) => {
    values[column.id] = item.values[column.id] ?? defaultValue(column);
  });
  return { ...item, values, updatedAt: new Date().toISOString() };
}

function compareItems(a: Item & { group: Group }, b: Item & { group: Group }, sortMode: SortMode) {
  if (sortMode === "due") return String(a.values.due ?? "").localeCompare(String(b.values.due ?? ""));
  if (sortMode === "progress") return (Number(b.values.progress) || 0) - (Number(a.values.progress) || 0);
  if (sortMode === "priority") return priorityRank(b.values.priority) - priorityRank(a.values.priority);
  return String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""));
}

function compareTableSortValues(a: Item, b: Item, sort: NonNullable<TableSort>, columns: Column[]) {
  const column = columns.find((candidate) => candidate.id === sort.key);
  const direction = sort.direction === "asc" ? 1 : -1;
  if (sort.key === "title") return direction * a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base", numeric: true });
  const aValue = a.values[sort.key];
  const bValue = b.values[sort.key];
  if (column && ["number", "progress", "rating", "currency", "duration"].includes(column.type)) {
    return direction * ((Number(aValue) || 0) - (Number(bValue) || 0));
  }
  if (column?.type === "checkbox") {
    return direction * (Number(Boolean(aValue)) - Number(Boolean(bValue)));
  }
  if (column?.type === "date" || column?.type === "timeline") {
    return direction * String(aValue ?? "").localeCompare(String(bValue ?? ""));
  }
  return direction * String(aValue ?? "").localeCompare(String(bValue ?? ""), "pt-BR", { sensitivity: "base", numeric: true });
}

function priorityRank(value: unknown) {
  const ranks = Object.fromEntries(priorities.map((priority, index) => [priority, index + 1]));
  return ranks[String(value)] ?? 0;
}

function findExecutionGroupId(board: Board) {
  return board.groups.find((group) => /execu|entrega|atendimento/i.test(group.name))?.id ?? board.groups[0]?.id;
}

function automationMatches(automation: Automation, item: Item, today: string) {
  return triggerMatches(automation.trigger, item, today) && conditionMatches(automation.condition ?? "Sempre", item, today);
}

function triggerMatches(trigger: string, item: Item, today: string) {
  if (trigger === "Quando data chegar") return Boolean(item.values.due) && String(item.values.due) <= today;
  if (trigger === "Quando prioridade for Crítica") return item.values.priority === "Crítica";
  if (trigger === "Quando status estiver Travado") return item.values.status === "Travado";
  if (trigger === "Quando progresso chegar a 100%") return Number(item.values.progress) >= 100;
  if (trigger === "Quando status mudar para Concluído") return item.values.status === "Concluído";
  return false;
}

function conditionMatches(condition: string, item: Item, today: string) {
  if (condition === "Status não for Concluído") return item.values.status !== "Concluído";
  if (condition === "Prioridade for Alta ou Crítica") return ["Alta", "Crítica"].includes(String(item.values.priority));
  if (condition === "Prazo estiver vencido") return Boolean(item.values.due) && String(item.values.due) < today;
  if (condition === "Responsável estiver vazio") return !item.values.owner;
  return true;
}

function roleLabel(role: Role) {
  if (role === "owner") return "Owner";
  if (role === "editor") return "Editor";
  return "Viewer";
}

function TableView({
  workspace,
  board,
  editable,
  selectedColumnIds,
  selectedRowIds,
  filteredIds,
  onAddGroup,
  onAddItem,
  onDeleteItem,
  onDuplicateItem,
  onMoveItem,
  onToggleColumnSelection,
  onClearColumnSelection,
  onBulkDuplicateColumns,
  onBulkRemoveColumns,
  onBulkSetColumnWidth,
  onToggleRowSelection,
  onToggleAllVisibleRows,
  onClearRowSelection,
  onBulkDuplicateRows,
  onBulkDeleteRows,
  onBulkMoveRows,
  onAddColumn,
  onUpdateCell,
  onUpdateItemTitle,
  onSelectItem,
  onRemoveColumn,
  onUpdateColumn,
  onUpdateColumnOptions,
  onReorderColumn,
  onUpdateGroup,
  onDuplicateGroup,
  onDeleteGroup,
}: {
  workspace: Workspace;
  board: Board;
  editable: boolean;
  selectedColumnIds: string[];
  selectedRowIds: string[];
  filteredIds: Set<string>;
  onAddGroup: () => void;
  onAddItem: (groupId: string, title?: string) => void;
  onDeleteItem: (itemId: string) => void;
  onDuplicateItem: (itemId: string) => void;
  onMoveItem: (itemId: string, targetBoardId: string, targetGroupId: string, beforeItemId?: string | null) => void;
  onToggleColumnSelection: (columnId: string) => void;
  onClearColumnSelection: () => void;
  onBulkDuplicateColumns: () => void;
  onBulkRemoveColumns: () => void;
  onBulkSetColumnWidth: (width: number) => void;
  onToggleRowSelection: (itemId: string) => void;
  onToggleAllVisibleRows: (itemIds: string[]) => void;
  onClearRowSelection: () => void;
  onBulkDuplicateRows: () => void;
  onBulkDeleteRows: () => void;
  onBulkMoveRows: (targetBoardId: string, targetGroupId: string) => void;
  onAddColumn: (template: Column) => void;
  onUpdateCell: (itemId: string, column: Column, value: string | number | boolean) => void;
  onUpdateItemTitle: (itemId: string, title: string) => void;
  onSelectItem: (itemId: string) => void;
  onRemoveColumn: (columnId: string) => void;
  onUpdateColumn: (columnId: string, patch: Partial<Column>) => void;
  onUpdateColumnOptions: (column: Column, options: string[], previousOptions?: string[]) => void;
  onReorderColumn: (sourceColumnId: string, targetColumnId: string) => void;
  onUpdateGroup: (groupId: string, patch: Partial<Pick<Group, "name" | "color">>) => void;
  onDuplicateGroup: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
}) {
  const [draftItemTitles, setDraftItemTitles] = useState<Record<string, string>>({});
  const [openColumnMenuId, setOpenColumnMenuId] = useState<string | null>(null);
  const [tableSort, setTableSort] = useState<TableSort>(null);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<string[]>([]);
  const visibleItemIds = board.groups.flatMap((group) => group.items.filter((item) => filteredIds.has(item.id)).map((item) => item.id));
  const allVisibleSelected = visibleItemIds.length > 0 && visibleItemIds.every((itemId) => selectedRowIds.includes(itemId));
  const hasSelection = selectedColumnIds.length > 0 || selectedRowIds.length > 0;
  const gridTemplateColumns = `292px ${board.columns.map((column) => `${Math.max(112, Math.min(520, column.width ?? 156))}px`).join(" ")} 182px`;
  const moveTargets = workspace.boards.flatMap((candidateBoard) =>
    candidateBoard.groups.map((group) => ({
      id: `${candidateBoard.id}::${group.id}`,
      boardId: candidateBoard.id,
      groupId: group.id,
      label: candidateBoard.id === board.id ? group.name : `${candidateBoard.name} / ${group.name}`,
    })),
  );

  function startColumnResize(column: Column, event: ReactPointerEvent<HTMLButtonElement>) {
    if (!editable) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = column.width ?? 168;
    const pointerId = event.pointerId;
    event.currentTarget.setPointerCapture(pointerId);

    function handleMove(moveEvent: PointerEvent) {
      const width = Math.max(124, Math.min(460, startWidth + moveEvent.clientX - startX));
      onUpdateColumn(column.id, { width });
    }

    function handleUp() {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  }

  function updateDraftItem(groupId: string, title: string) {
    setDraftItemTitles((current) => ({ ...current, [groupId]: title }));
  }

  function commitDraftItem(groupId: string) {
    const title = (draftItemTitles[groupId] ?? "").trim();
    if (!editable || !title) return;
    onAddItem(groupId, title);
    setDraftItemTitles((current) => ({ ...current, [groupId]: "" }));
  }

  function startColumnDrag(columnId: string, event: ReactDragEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, button, select")) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("text/flowdesk-column", columnId);
    event.dataTransfer.effectAllowed = "move";
  }

  function dropColumn(targetColumnId: string, event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    const sourceColumnId = event.dataTransfer.getData("text/flowdesk-column");
    if (sourceColumnId) onReorderColumn(sourceColumnId, targetColumnId);
  }

  function addColumnFromBlank(value: string, select: HTMLSelectElement) {
    const template = columnCatalog.find((column) => column.id === value);
    if (template) onAddColumn(template);
    select.value = "";
  }

  function toggleTableSort(key: string) {
    setTableSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
  }

  function visibleGroupItems(group: Group) {
    const items = group.items.filter((item) => filteredIds.has(item.id));
    if (!tableSort) return items;
    return [...items].sort((a, b) => compareTableSortValues(a, b, tableSort, board.columns));
  }

  function toggleGroupCollapsed(groupId: string) {
    setCollapsedGroupIds((current) =>
      current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId],
    );
  }

  return (
    <div className="table-view">
      {board.groups.map((group) => {
        const isCollapsed = collapsedGroupIds.includes(group.id);

        return (
        <section
          className={`group-section ${isCollapsed ? "collapsed" : ""}`}
          key={group.id}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            const itemId = event.dataTransfer.getData("text/flowdesk-item");
            if (itemId) onMoveItem(itemId, board.id, group.id);
          }}
        >
          <div className="group-header" style={{ borderLeftColor: group.color }}>
            <input className="group-color" type="color" value={group.color} disabled={!editable} onChange={(event) => onUpdateGroup(group.id, { color: event.target.value })} aria-label="Cor do grupo" />
            <input className="group-name" value={group.name} disabled={!editable} onChange={(event) => onUpdateGroup(group.id, { name: event.target.value })} aria-label="Nome do grupo" />
            <span>{group.items.length} itens</span>
            <div className="group-actions">
              <button className="collapse-button" onClick={() => toggleGroupCollapsed(group.id)}>{isCollapsed ? "Expandir" : "Minimizar"}</button>
              <button onClick={() => onDuplicateGroup(group.id)} disabled={!editable || hasSelection}>Duplicar</button>
              <button onClick={() => onDeleteGroup(group.id)} disabled={!editable || hasSelection || board.groups.length === 1}>Excluir</button>
              {selectedColumnIds.length > 0 && (
                <div className="bulk-column-bar inline">
                  <strong>{selectedColumnIds.length} coluna(s)</strong>
                  <button onClick={() => onBulkSetColumnWidth(152)} disabled={!editable}>Compactar</button>
                  <button onClick={() => onBulkSetColumnWidth(220)} disabled={!editable}>Ampliar</button>
                  <button onClick={onBulkDuplicateColumns} disabled={!editable}>Duplicar colunas</button>
                  <button className="danger" onClick={onBulkRemoveColumns} disabled={!editable}>Excluir colunas</button>
                  <button onClick={onClearColumnSelection}>Limpar</button>
                </div>
              )}
              {selectedRowIds.length > 0 && (
                <div className="bulk-row-bar inline">
                  <strong>{selectedRowIds.length} linha(s)</strong>
                  <select
                    defaultValue=""
                    disabled={!editable}
                    onChange={(event) => {
                      const target = moveTargets.find((candidate) => candidate.id === event.target.value);
                      if (target) onBulkMoveRows(target.boardId, target.groupId);
                      event.currentTarget.value = "";
                    }}
                    aria-label="Mover linhas selecionadas"
                  >
                    <option value="" disabled>Mover para...</option>
                    {moveTargets.map((target) => <option key={target.id} value={target.id}>{target.label}</option>)}
                  </select>
                  <button onClick={onBulkDuplicateRows} disabled={!editable}>Duplicar linhas</button>
                  <button className="danger" onClick={onBulkDeleteRows} disabled={!editable}>Excluir linhas</button>
                  <button onClick={onClearRowSelection}>Limpar</button>
                </div>
              )}
            </div>
          </div>
          {!isCollapsed && (
          <div className="data-table">
            <div className="table-row table-head" style={{ gridTemplateColumns }}>
              <div className="item-head">
                <label className="row-check" title="Selecionar linhas visíveis">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    disabled={!editable || !visibleItemIds.length}
                    onChange={() => onToggleAllVisibleRows(visibleItemIds)}
                    aria-label="Selecionar linhas visíveis"
                  />
                </label>
                <span>Item</span>
                <button
                  className={`sort-button ${tableSort?.key === "title" ? tableSort.direction : ""}`}
                  onClick={() => toggleTableSort("title")}
                  title="Ordenar itens"
                  aria-label="Ordenar itens"
                >
                  <SortIcon direction={tableSort?.key === "title" ? tableSort.direction : "asc"} />
                </button>
              </div>
              {board.columns.map((column) => (
                <div
                  className={`column-head ${selectedColumnIds.includes(column.id) ? "selected" : ""}`}
                  key={column.id}
                  draggable={editable}
                  onDragStart={(event) => startColumnDrag(column.id, event)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => dropColumn(column.id, event)}
                >
                  <span className="drag-grip" title="Arraste para mover coluna"><GripIcon /></span>
                  <label className="column-check" title="Selecionar coluna">
                    <input
                      type="checkbox"
                      checked={selectedColumnIds.includes(column.id)}
                      disabled={!editable}
                      onChange={() => onToggleColumnSelection(column.id)}
                      aria-label={`Selecionar coluna ${column.name}`}
                    />
                  </label>
                  <input
                    value={column.name}
                    readOnly
                    disabled={!editable}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      setOpenColumnMenuId((current) => current === column.id ? null : column.id);
                    }}
                    aria-label="Nome da coluna"
                  />
                  <button
                    className={`sort-button ${tableSort?.key === column.id ? tableSort.direction : ""}`}
                    onClick={() => toggleTableSort(column.id)}
                    disabled={!editable}
                    title={`Ordenar por ${column.name}`}
                    aria-label={`Ordenar por ${column.name}`}
                  >
                    <SortIcon direction={tableSort?.key === column.id ? tableSort.direction : "asc"} />
                  </button>
                  {column.type === "formula" && (
                    <input
                      className="formula-config"
                      value={column.formula ?? DEFAULT_FORMULA}
                      disabled={!editable}
                      onChange={(event) => onUpdateColumn(column.id, { formula: event.target.value })}
                      title="Use campos entre chaves, como {progress} * {budget} / 100"
                      aria-label="Fórmula da coluna"
                    />
                  )}
                  {column.type === "mirror" && (
                    <select
                      className="formula-config"
                      value={column.mirrorSource ?? board.columns.find((candidate) => candidate.id !== column.id)?.id ?? ""}
                      disabled={!editable}
                      onChange={(event) => onUpdateColumn(column.id, { mirrorSource: event.target.value })}
                      aria-label="Campo espelhado"
                    >
                      {board.columns.filter((candidate) => candidate.id !== column.id).map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>{candidate.name}</option>
                      ))}
                    </select>
                  )}
                  {openColumnMenuId === column.id && (
                    <div className="column-menu" onPointerDown={(event) => event.stopPropagation()} onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
                      <ColumnOptionsEditor column={column} editable={editable} onUpdateColumnOptions={onUpdateColumnOptions} />
                      {!["status", "owner", "due"].includes(column.id) && <button className="danger" onClick={() => onRemoveColumn(column.id)}>Excluir</button>}
                    </div>
                  )}
                  <button className="resize-handle" onPointerDown={(event) => startColumnResize(column, event)} disabled={!editable} title="Arraste para ajustar largura" aria-label={`Redimensionar ${column.name}`} />
                </div>
              ))}
              <div className="column-head blank-column-head">
                <select
                  defaultValue=""
                  disabled={!editable}
                  onChange={(event) => addColumnFromBlank(event.target.value, event.currentTarget)}
                  aria-label="Adicionar coluna"
                >
                  <option value="" disabled>+ Campo</option>
                  {["Essenciais", "Colaboração", "Planejamento", "Dados", "Avançado"].map((category) => (
                    <optgroup key={category} label={category}>
                      {columnCatalog.filter((column) => column.category === category).map((column) => (
                        <option key={column.id} value={column.id}>{column.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
            {visibleGroupItems(group).map((item) => (
              <div
                className={`table-row ${selectedRowIds.includes(item.id) ? "row-selected" : ""}`}
                key={item.id}
                draggable
                onDragStart={(event) => {
                  const target = event.target as HTMLElement;
                  if (target.closest("input, button, select, a")) {
                    event.preventDefault();
                    return;
                  }
                  event.dataTransfer.setData("text/flowdesk-item", item.id);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.stopPropagation();
                  const itemId = event.dataTransfer.getData("text/flowdesk-item");
                  if (itemId) onMoveItem(itemId, board.id, group.id, item.id);
                }}
                style={{ gridTemplateColumns }}
              >
                <label className="item-name">
                  <span className="row-drag-grip" title="Arraste para mover linha" onClick={(event) => event.preventDefault()}><GripIcon compact /></span>
                  <input
                    className="row-select-input"
                    type="checkbox"
                    checked={selectedRowIds.includes(item.id)}
                    disabled={!editable}
                    onChange={() => onToggleRowSelection(item.id)}
                    aria-label={`Selecionar ${item.title}`}
                  />
                  <input value={item.title} disabled={!editable} onChange={(event) => onUpdateItemTitle(item.id, event.target.value)} aria-label="Nome do item" />
                  <button type="button" onClick={() => onSelectItem(item.id)} title="Abrir detalhes">Abrir</button>
                </label>
                {board.columns.map((column) => (
                  <CellEditor
                    key={column.id}
                    board={board}
                    column={column}
                    item={item}
                    value={item.values[column.id]}
                    disabled={!editable}
                    onChange={(value) => onUpdateCell(item.id, column, value)}
                    onUpdateColumnOptions={onUpdateColumnOptions}
                  />
                ))}
                <div className="blank-cell blank-column-cell">Novo campo</div>
              </div>
            ))}
            <div className="table-row blank-item-row" style={{ gridTemplateColumns }}>
              <label className="item-name blank-item-name">
                <span className="row-select-spacer" aria-hidden="true" />
                <input
                  value={draftItemTitles[group.id] ?? ""}
                  disabled={!editable}
                  placeholder="+ Escreva para criar novo item"
                  onChange={(event) => updateDraftItem(group.id, event.target.value)}
                  onBlur={() => commitDraftItem(group.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitDraftItem(group.id);
                    }
                  }}
                  aria-label={`Novo item em ${group.name}`}
                />
                <span className="blank-item-hint">Enter</span>
              </label>
              {board.columns.map((column) => (
                <div key={column.id} className="blank-cell">{column.name}</div>
              ))}
              <div className="blank-cell blank-column-cell">Campo</div>
            </div>
          </div>
          )}
        </section>
        );
      })}
      <button className="ghost add-group" onClick={onAddGroup} disabled={!editable}>+ Novo grupo</button>
    </div>
  );
}

function hasEditableOptions(column: Column) {
  return Boolean(column.options) || ["status", "person", "priority", "dropdown"].includes(column.type);
}

function parseColumnOptions(value: string) {
  return value
    .split(/[,;\n]/)
    .map((option) => option.trim())
    .filter(Boolean);
}

function uniqueOptions(options: string[]) {
  const seen = new Set<string>();
  return options
    .map((option) => repairText(String(option)).trim())
    .filter((option) => {
      const key = normalizedText(option);
      if (!option || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function optionListsEqual(a: string[], b: string[]) {
  const left = uniqueOptions(a);
  const right = uniqueOptions(b);
  return left.length === right.length && left.every((option, index) => normalizedText(option) === normalizedText(right[index]));
}

function columnsShareOptions(column: Column, sourceColumn: Column) {
  if (column.id === sourceColumn.id) return true;
  if (sourceColumn.type === "status" && column.type === "status") return true;
  if (sourceColumn.type === "priority" && column.type === "priority") return true;
  if (sourceColumn.type === "person" && column.type === "person") return true;
  return column.type === sourceColumn.type && normalizedText(column.name) === normalizedText(sourceColumn.name);
}

function reconcileOptionValue(value: unknown, previousOptions: string[], nextOptions: string[]) {
  const currentValue = String(value ?? "");
  const oldIndex = previousOptions.findIndex((option) => normalizedText(option) === normalizedText(currentValue));
  if (oldIndex >= 0) return nextOptions[oldIndex] ?? nextOptions[0] ?? "";
  return nextOptions.some((option) => normalizedText(option) === normalizedText(currentValue)) ? currentValue : currentValue;
}

function getColumnOptions(column: Column) {
  const configured = uniqueOptions(column.options ?? []);
  if (configured.length) return configured;
  if (column.type === "status") return statusOptions;
  if (column.type === "person") return people;
  if (column.type === "priority") return priorities;
  if (column.type === "dropdown") return ["Opcao A", "Opcao B"];
  return [];
}

function getStatusOptions(board: Board) {
  const statusColumn = findStatusColumn(board);
  return statusColumn ? getColumnOptions(statusColumn) : statusOptions;
}

function ColumnOptionsEditor({
  column,
  editable,
  onUpdateColumnOptions,
}: {
  column: Column;
  editable: boolean;
  onUpdateColumnOptions: (column: Column, options: string[], previousOptions?: string[]) => void;
}) {
  const [draftOptions, setDraftOptions] = useState<string[]>(column.options ?? []);
  const [newOption, setNewOption] = useState("");
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    setDraftOptions(column.options ?? []);
    setNewOption("");
  }, [column.id, column.options]);

  useEffect(() => {
    setEditMode(false);
  }, [column.id]);

  if (!hasEditableOptions(column)) {
    return <div className="column-options-list"><small>Esta coluna nao usa opções.</small></div>;
  }

  function commitOptions(options: string[]) {
    const parsed = uniqueOptions(options);
    if (!parsed.length) return;
    const previousOptions = column.options ?? [];
    setDraftOptions(parsed);
    if (optionListsEqual(previousOptions, parsed)) return;
    onUpdateColumnOptions(column, parsed, previousOptions);
  }

  function updateOption(index: number, value: string) {
    setDraftOptions((current) => current.map((option, optionIndex) => optionIndex === index ? value : option));
  }

  function removeOption(index: number) {
    setDraftOptions((current) => current.filter((_, optionIndex) => optionIndex !== index));
  }

  function commitNewOption() {
    const options = parseColumnOptions(newOption);
    if (options.length) setDraftOptions((current) => [...current, ...options]);
    setNewOption("");
  }

  function finishEditing() {
    const options = parseColumnOptions(newOption);
    const nextOptions = options.length ? [...draftOptions, ...options] : draftOptions;
    commitOptions(nextOptions);
    setNewOption("");
    setEditMode(false);
  }

  return (
    <div className={`column-options-list ${editMode ? "editing" : ""}`}>
      {draftOptions.map((option, index) =>
        editMode ? (
          <label className="option-row" key={`${column.id}-${index}`}>
            <input
              value={option}
              disabled={!editable}
              onChange={(event) => updateOption(index, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  finishEditing();
                }
              }}
              aria-label={`Opcao ${index + 1} da coluna ${column.name}`}
            />
            <button type="button" className="danger" disabled={!editable || draftOptions.length === 1} onClick={() => removeOption(index)} title="Excluir opcao">x</button>
          </label>
        ) : (
          <button className="column-option-choice" type="button" key={`${column.id}-${index}`} disabled>
            {option}
          </button>
        ),
      )}
      {editMode && (
        <label className="option-row blank-option-row">
          <input
            value={newOption}
            disabled={!editable}
            placeholder="+ Nova opcao"
            onChange={(event) => setNewOption(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitNewOption();
              }
            }}
            aria-label={`Nova opcao da coluna ${column.name}`}
          />
        </label>
      )}
      <button className="column-menu-edit" type="button" disabled={!editable} onClick={() => (editMode ? finishEditing() : setEditMode(true))}>
        {editMode ? "Salvar opções" : <><PencilIcon /> Editar</>}
      </button>
    </div>
  );
}

function DropdownCell({
  column,
  value,
  disabled,
  onChange,
  onUpdateColumnOptions,
}: {
  column: Column;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onUpdateColumnOptions: (column: Column, options: string[], previousOptions?: string[]) => void;
}) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const ignoreNextOutsidePointerRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [draftOptions, setDraftOptions] = useState<string[]>(getColumnOptions(column));
  const [newOption, setNewOption] = useState("");
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const options = getColumnOptions(column);
  const displayValue = value || options[0] || "Selecionar";
  const canUsePortal = typeof document !== "undefined";

  useEffect(() => {
    setDraftOptions(options);
    setNewOption("");
  }, [column.id, column.options]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    function closeOnOutsidePointer(event: PointerEvent) {
      if (ignoreNextOutsidePointerRef.current) {
        ignoreNextOutsidePointerRef.current = false;
        return;
      }
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
        setEditMode(false);
      }
    }
    function refreshMenuPosition() {
      updateMenuPosition();
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    window.addEventListener("resize", refreshMenuPosition);
    window.addEventListener("scroll", refreshMenuPosition, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      window.removeEventListener("resize", refreshMenuPosition);
      window.removeEventListener("scroll", refreshMenuPosition, true);
    };
  }, [open, editMode, draftOptions.length]);

  function updateMenuPosition() {
    const nextPosition = calculateMenuPosition();
    if (nextPosition) setMenuPosition(nextPosition);
  }

  function calculateMenuPosition() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const width = Math.max(190, rect.width);
    const estimatedHeight = Math.min(320, 50 + options.length * 36 + (editMode ? 44 : 0));
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    const preferredTop = rect.bottom + 6;
    const top = preferredTop + estimatedHeight > window.innerHeight
      ? Math.max(8, rect.top - estimatedHeight - 6)
      : preferredTop;
    return { top, left, width };
  }

  function commitOptions(nextDraft: string[]) {
    const nextOptions = uniqueOptions(nextDraft);
    if (!nextOptions.length) return;
    const previousOptions = column.options ?? [];
    setDraftOptions(nextOptions);
    if (optionListsEqual(previousOptions, nextOptions)) return;
    onUpdateColumnOptions(column, nextOptions, previousOptions);
    if (!nextOptions.some((option) => normalizedText(option) === normalizedText(value))) {
      onChange(nextOptions[0]);
    }
  }

  function updateOption(index: number, option: string) {
    setDraftOptions((current) => current.map((currentOption, optionIndex) => (optionIndex === index ? option : currentOption)));
  }

  function finishOptionEdit() {
    const extraOptions = parseColumnOptions(newOption);
    commitOptions(extraOptions.length ? [...draftOptions, ...extraOptions] : draftOptions);
    setNewOption("");
    setEditMode(false);
  }

  function removeOption(index: number) {
    const nextOptions = draftOptions.filter((_, optionIndex) => optionIndex !== index);
    commitOptions(nextOptions);
  }

  function addNewOption() {
    const extraOptions = parseColumnOptions(newOption);
    if (!extraOptions.length) return;
    commitOptions([...draftOptions, ...extraOptions]);
    setNewOption("");
  }

  const dropdownMenu = open && menuPosition ? (
    <div
      ref={menuRef}
      className={`dropdown-cell-menu ${editMode ? "editing" : ""}`}
      style={{ top: menuPosition.top, left: menuPosition.left, width: menuPosition.width }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      {draftOptions.map((option, index) =>
        editMode ? (
          <label className="dropdown-option-edit" key={`${column.id}-${index}`}>
            <input
              value={option}
              disabled={disabled}
              onChange={(event) => updateOption(index, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  finishOptionEdit();
                }
              }}
              aria-label={`Editar opcao ${option}`}
            />
            <button type="button" disabled={disabled || draftOptions.length === 1} onMouseDown={(event) => event.preventDefault()} onClick={() => removeOption(index)} title="Excluir opcao">
              <CloseIcon />
            </button>
          </label>
        ) : (
          <button
            type="button"
            className={normalizedText(option) === normalizedText(value) ? "selected" : ""}
            key={`${column.id}-${index}`}
            onClick={() => {
              onChange(option);
              setOpen(false);
            }}
          >
            {option}
          </button>
        ),
      )}
      {editMode && (
        <label className="dropdown-option-edit blank-option-row">
          <input
            value={newOption}
            disabled={disabled}
            placeholder="+ Nova opcao"
            onChange={(event) => setNewOption(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addNewOption();
              }
            }}
            aria-label={`Nova opcao de ${column.name}`}
          />
        </label>
      )}
      <button type="button" className="dropdown-edit-action" disabled={disabled} onClick={() => (editMode ? finishOptionEdit() : setEditMode(true))}>
        <PencilIcon /> {editMode ? "Concluir" : "Editar"}
      </button>
    </div>
  ) : null;

  return (
    <div className={`dropdown-cell ${column.type}`} onPointerDown={(event) => event.stopPropagation()}>
      <button
        type="button"
        ref={triggerRef}
        className="dropdown-cell-trigger"
        disabled={disabled}
        onPointerDown={(event) => {
          event.stopPropagation();
          ignoreNextOutsidePointerRef.current = true;
          setOpen((current) => {
            const nextOpen = !current;
            if (nextOpen) {
              const nextPosition = calculateMenuPosition();
              if (nextPosition) setMenuPosition(nextPosition);
            }
            return nextOpen;
          });
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen((current) => {
              const nextOpen = !current;
              if (nextOpen) {
                const nextPosition = calculateMenuPosition();
                if (nextPosition) setMenuPosition(nextPosition);
              }
              return nextOpen;
            });
          }
        }}
      >
        <span>{displayValue}</span>
        <SortIcon direction={open ? "asc" : "desc"} />
      </button>
      {canUsePortal && dropdownMenu ? createPortal(dropdownMenu, document.body) : dropdownMenu}
    </div>
  );
}

function CellEditor({
  board,
  column,
  item,
  value,
  disabled,
  onChange,
  onUpdateColumnOptions,
}: {
  board: Board;
  column: Column;
  item: Item;
  value: string | number | boolean;
  disabled?: boolean;
  onChange: (value: string | number | boolean) => void;
  onUpdateColumnOptions: (column: Column, options: string[], previousOptions?: string[]) => void;
}) {
  if (column.type === "status" || column.type === "person" || column.type === "priority" || column.type === "dropdown") {
    return <DropdownCell column={column} value={String(value ?? "")} disabled={disabled} onChange={onChange} onUpdateColumnOptions={onUpdateColumnOptions} />;
  }
  if (column.type === "checkbox") {
    return <input type="checkbox" checked={Boolean(value)} disabled={disabled} onChange={(event) => onChange(event.target.checked)} aria-label={column.name} />;
  }
  if (column.type === "progress") {
    return (
      <label className="progress-cell">
        <input type="range" min="0" max="100" value={Number(value) || 0} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} />
        <span>{Number(value) || 0}%</span>
      </label>
    );
  }
  if (column.type === "currency") {
    return (
      <label className="money-cell">
        <span>R$</span>
        <input type="number" min="0" value={Number(value) || 0} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} />
      </label>
    );
  }
  if (column.type === "duration") {
    return (
      <label className="duration-cell">
        <input type="number" min="0" step="0.5" value={Number(value) || 0} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} />
        <span>h</span>
      </label>
    );
  }
  if (column.type === "file") {
    return <FileCell boardId={board.id} itemId={item.id} columnId={column.id} value={String(value ?? "")} disabled={disabled} onChange={onChange} />;
  }
  if (column.type === "formula") {
    const result = evaluateFormula(column.formula ?? DEFAULT_FORMULA, item.values);
    return <input className="readonly-cell" value={result} disabled title={column.formula ?? DEFAULT_FORMULA} readOnly />;
  }
  if (column.type === "mirror") {
    const source = board.columns.find((candidate) => candidate.id === column.mirrorSource) ?? board.columns.find((candidate) => candidate.id !== column.id);
    return <input className="readonly-cell" value={source ? formatCellDisplay(item.values[source.id]) : "Selecione um campo"} disabled title={source ? `Espelhando ${source.name}` : "Campo espelhado"} readOnly />;
  }
  const inputType = column.type === "number" || column.type === "rating" ?"number" : column.type === "date" ?"date" : column.type === "email" ?"email" : column.type === "phone" ?"tel" : column.type === "link" ?"url" : "text";
  const placeholder =
    column.type === "file"
      ? "Nome do arquivo ou link"
      : column.type === "relation"
        ? "Quadro/item relacionado"
        : column.type === "dependency"
          ? "Depende de..."
          : undefined;
  return (
    <input
      type={inputType}
      value={String(value ?? "")}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => onChange(inputType === "number" ? Number(event.target.value) : event.target.value)}
    />
  );
}

function FileCell({
  boardId,
  itemId,
  columnId,
  value,
  disabled,
  onChange,
}: {
  boardId: string;
  itemId: string;
  columnId: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string | number | boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const file = parseUploadedFile(value);

  async function uploadFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", selected);
      body.append("boardId", boardId);
      body.append("itemId", itemId);
      body.append("columnId", columnId);

      const response = await fetch("/api/files", { method: "POST", body });
      const payload = (await response.json()) as { file?: UploadedFile; error?: string };
      if (!response.ok || !payload.file) throw new Error(payload.error ?? "Falha ao enviar arquivo.");
      onChange(JSON.stringify(payload.file));
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível enviar o arquivo.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="file-cell">
      <input ref={inputRef} type="file" hidden onChange={uploadFile} />
      {file ? (
        <a href={file.url} target="_blank" rel="noreferrer" title={file.name}>
          {file.name}
          <small>{formatFileSize(file.size)}</small>
        </a>
      ) : (
        <span>Nenhum arquivo</span>
      )}
      <button type="button" disabled={disabled || uploading} onClick={() => inputRef.current?.click()}>
        {uploading ? "Enviando..." : "Anexar"}
      </button>
      {file && (
        <button type="button" disabled={disabled || uploading} onClick={() => onChange("")} title="Remover anexo">
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

function parseUploadedFile(value: string): UploadedFile | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<UploadedFile>;
    if (parsed.key && parsed.name && parsed.url) return parsed as UploadedFile;
  } catch {
    return null;
  }
  return null;
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 102.4) / 10} KB`;
  return `${Math.round(size / 1024 / 102.4) / 10} MB`;
}

function formatCellDisplay(value: unknown) {
  const file = typeof value === "string" ? parseUploadedFile(value) : null;
  if (file) return file.name;
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  return String(value ?? "");
}

function evaluateFormula(expression: string, values: Record<string, string | number | boolean>) {
  const source = expression.replace(/\{([^}]+)\}/g, (_, field: string) => String(toNumber(values[field.trim()])));
  try {
    const parser = new FormulaParser(source);
    const result = parser.parse();
    if (!Number.isFinite(result)) return "Erro";
    return Number.isInteger(result) ? String(result) : String(Math.round(result * 100) / 100);
  } catch {
    return "Erro";
  }
}

function toNumber(value: unknown) {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  const parsed = Number(String(value ?? "").replace(/[^\d.,-]/g, "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

class FormulaParser {
  private position = 0;

  constructor(private readonly input: string) {}

  parse() {
    const result = this.parseExpression();
    this.skipSpaces();
    if (this.position < this.input.length) throw new Error("Unexpected token");
    return result;
  }

  private parseExpression(): number {
    let value = this.parseTerm();
    while (true) {
      this.skipSpaces();
      if (this.match("+")) value += this.parseTerm();
      else if (this.match("-")) value -= this.parseTerm();
      else return value;
    }
  }

  private parseTerm(): number {
    let value = this.parseFactor();
    while (true) {
      this.skipSpaces();
      if (this.match("*")) value *= this.parseFactor();
      else if (this.match("/")) value /= this.parseFactor();
      else return value;
    }
  }

  private parseFactor(): number {
    this.skipSpaces();
    if (this.match("-")) return -this.parseFactor();
    if (/[a-zA-Z_]/.test(this.input[this.position] ?? "")) return this.parseFunction();
    if (this.match("(")) {
      const value = this.parseExpression();
      if (!this.match(")")) throw new Error("Missing closing parenthesis");
      return value;
    }
    return this.parseNumber();
  }

  private parseFunction(): number {
    const name = this.parseIdentifier().toLowerCase();
    if (!this.match("(")) throw new Error("Function call expected");
    const args: number[] = [];
    if (!this.match(")")) {
      do {
        args.push(this.parseExpression());
      } while (this.match(","));
      if (!this.match(")")) throw new Error("Missing function closing parenthesis");
    }
    if (name === "sum") return args.reduce((sum, value) => sum + value, 0);
    if (name === "avg") return args.reduce((sum, value) => sum + value, 0) / Math.max(1, args.length);
    if (name === "min") return Math.min(...args);
    if (name === "max") return Math.max(...args);
    if (name === "abs") return Math.abs(args[0] ?? 0);
    if (name === "round") {
      const precision = Math.max(0, Math.min(6, Math.round(args[1] ?? 0)));
      const factor = 10 ** precision;
      return Math.round((args[0] ?? 0) * factor) / factor;
    }
    throw new Error("Unknown function");
  }

  private parseIdentifier() {
    const start = this.position;
    while (/[a-zA-Z_]/.test(this.input[this.position] ?? "")) this.position += 1;
    return this.input.slice(start, this.position);
  }

  private parseNumber() {
    this.skipSpaces();
    const start = this.position;
    while (/[0-9.]/.test(this.input[this.position] ?? "")) this.position += 1;
    if (start === this.position) throw new Error("Number expected");
    return Number(this.input.slice(start, this.position));
  }

  private match(token: string) {
    this.skipSpaces();
    if (this.input[this.position] !== token) return false;
    this.position += 1;
    return true;
  }

  private skipSpaces() {
    while (/\s/.test(this.input[this.position] ?? "")) this.position += 1;
  }
}

function KanbanView({ board, items, onSelectItem, onStatusChange }: { board: Board; items: (Item & { group: Group })[]; onSelectItem: (itemId: string) => void; onStatusChange: (itemId: string, status: string) => void }) {
  const statusColumn = findStatusColumn(board);
  const statuses = getStatusOptions(board);
  return (
    <div className="kanban">
      {statuses.map((status) => (
        <section
          key={status}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            const itemId = event.dataTransfer.getData("text/flowdesk-item");
            if (itemId) onStatusChange(itemId, status);
          }}
        >
          <h3>{status}</h3>
          {items.filter((item) => statusValueForItem(item, statusColumn) === status).map((item) => (
            <TaskCard key={item.id} board={board} item={item} onSelectItem={onSelectItem} onStatusChange={onStatusChange} />
          ))}
        </section>
      ))}
    </div>
  );
}

function CalendarView({ items, onSelectItem }: { items: (Item & { group: Group })[]; onSelectItem: (itemId: string) => void }) {
  const datedItems = items.filter((item) => item.values.due);
  const baseDate = datedItems[0]?.values.due ? new Date(String(datedItems[0].values.due) + "T00:00:00") : new Date();
  const monthStart = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  const gridStart = new Date(monthStart);
  gridStart.setDate(monthStart.getDate() - monthStart.getDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    const key = day.toISOString().slice(0, 10);
    return { day, key, items: datedItems.filter((item) => String(item.values.due) === key) };
  });
  return (
    <div className="calendar-month">
      <header>
        <strong>{monthStart.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</strong>
        <span>{datedItems.length} itens com prazo</span>
      </header>
      <div className="calendar-weekdays">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="calendar-grid">
        {days.map(({ day, key, items: dayItems }) => (
          <section key={key} className={day.getMonth() === monthStart.getMonth() ? "" : "muted-day"}>
            <time>{day.getDate()}</time>
            {dayItems.map((item) => <button key={item.id} onClick={() => onSelectItem(item.id)}>{item.title}</button>)}
          </section>
        ))}
      </div>
    </div>
  );
}

function TimelineView({ board, items }: { board: Board; items: (Item & { group: Group })[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const statusColumn = findStatusColumn(board);
  const doneStatus = getStatusOptions(board).find((status) => normalizedText(status).includes("conclu")) ?? "Concluído";
  const sorted = [...items].sort((a, b) => String(a.values.due).localeCompare(String(b.values.due)));
  return (
    <div className="timeline">
      {sorted.map((item) => {
        const progress = Number(item.values.progress) || 0;
        const isLate = String(item.values.due) < today && statusValueForItem(item, statusColumn) !== doneStatus;
        return (
          <article key={item.id} className={isLate ? "late" : ""}>
            <div>
              <strong>{item.title}</strong>
              <span>{String(item.values.due ?? "")} - {String(item.values.owner ?? "")} - {item.group.name}</span>
            </div>
            <div className="timeline-track">
              <span style={{ width: String(Math.max(12, progress)) + "%" }} />
            </div>
            <b>{progress}%</b>
          </article>
        );
      })}
    </div>
  );
}

const followUpBuckets = [
  { id: "24h", label: "24 horas", maxHours: 24 },
  { id: "48h", label: "48 horas", maxHours: 48 },
  { id: "72h", label: "72 horas", maxHours: 72 },
  { id: "7d", label: "7 dias", maxHours: 24 * 7 },
  { id: "15d", label: "15 dias", maxHours: 24 * 15 },
  { id: "30d", label: "30 dias", maxHours: 24 * 30 },
];

function FollowUpView({ board, items, onSelectItem }: { board: Board; items: (Item & { group: Group })[]; onSelectItem: (itemId: string) => void }) {
  const contactColumn = findContactDateColumn(board);
  const statusColumn = findStatusColumn(board);
  const now = new Date();
  const [collapsedStatusIds, setCollapsedStatusIds] = useState<string[]>([]);
  const statusTables = buildFollowUpStatusTables(items, statusColumn);

  function toggleStatusTable(statusId: string) {
    setCollapsedStatusIds((current) =>
      current.includes(statusId) ? current.filter((id) => id !== statusId) : [...current, statusId],
    );
  }

  return (
    <div className="followup-view">
      <header className="followup-header">
        <div>
          <strong>Follow Up</strong>
          <span>Tabelas por {statusColumn?.name ?? "Status"} com etapa baseada em {contactColumn?.name ?? "Data contato / Prazo"}</span>
        </div>
        <small>{items.length} contato(s) analisado(s)</small>
      </header>
      <div className="followup-tables">
        {statusTables.map((statusTable) => {
          const isCollapsed = collapsedStatusIds.includes(statusTable.id);

          return (
            <section key={statusTable.id} className={`followup-table-section ${isCollapsed ? "collapsed" : ""}`}>
              <header className="followup-table-header">
                <div>
                  <strong>{statusTable.label}</strong>
                  <span>{statusTable.items.length} contato(s)</span>
                </div>
                <button className="collapse-button" onClick={() => toggleStatusTable(statusTable.id)}>{isCollapsed ? "Expandir" : "Minimizar"}</button>
              </header>
              {!isCollapsed && (
                <div className="followup-table">
                  <div className="followup-table-row followup-table-head">
                    <span>Contato</span>
                    <span>Etapa</span>
                    <span>Data contato</span>
                    <span>Responsável</span>
                    <span>Grupo</span>
                  </div>
                  {statusTable.items.map((item) => {
                    const contactDate = getContactDate(item, contactColumn);
                    return (
                      <button key={item.id} className="followup-table-row" onClick={() => onSelectItem(item.id)}>
                        <strong>{item.title}</strong>
                        <span className="followup-stage">{followUpStageForDate(contactDate, now)}</span>
                        <time>{contactDate ? contactDate.toLocaleDateString("pt-BR") : "Sem data"}</time>
                        <span>{String(item.values.owner ?? item.values.responsavel ?? item.values["responsavel"] ?? "Sem responsável")}</span>
                        <span>{item.group.name}</span>
                      </button>
                    );
                  })}
                  {!statusTable.items.length && <div className="followup-empty">Nenhum contato neste status.</div>}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function FollowUpCard({ item, contactColumn, now, onSelectItem }: { item: Item & { group: Group }; contactColumn?: Column; now: Date; onSelectItem: (itemId: string) => void }) {
  const contactDate = getContactDate(item, contactColumn);
  return (
    <button className="followup-card" onClick={() => onSelectItem(item.id)}>
      <strong>{item.title}</strong>
      <span>{contactDate ? formatFollowUpAge(contactDate, now) : "Sem data de contato"}</span>
      <small>{String(item.values.owner ?? item.values.responsavel ?? item.group.name)} - {String(item.values.status ?? item.group.name)}</small>
      {contactDate && <time>{contactDate.toLocaleDateString("pt-BR")}</time>}
    </button>
  );
}

function findStatusColumn(board: Board) {
  return board.columns.find((column) => normalizedText(`${column.id} ${column.name}`).includes("status"))
    ?? board.columns.find((column) => column.id === "status")
    ?? board.columns.find((column) => column.type === "status");
}

function buildFollowUpStatusTables(items: (Item & { group: Group })[], statusColumn?: Column) {
  const labels = new Map<string, { id: string; label: string; items: (Item & { group: Group })[] }>();

  for (const option of statusColumn?.options ?? []) {
    const label = String(option || "Sem status").trim() || "Sem status";
    labels.set(normalizedText(label), { id: normalizedText(label) || "sem-status", label, items: [] });
  }

  for (const item of items) {
    const label = statusValueForItem(item, statusColumn);
    const id = normalizedText(label) || "sem-status";
    if (!labels.has(id)) labels.set(id, { id, label, items: [] });
    labels.get(id)?.items.push(item);
  }

  if (!labels.size) labels.set("sem-status", { id: "sem-status", label: "Sem status", items: [] });
  return Array.from(labels.values());
}

function statusValueForItem(item: Item, statusColumn?: Column) {
  const rawValue = statusColumn ? item.values[statusColumn.id] : item.values.status;
  const label = String(rawValue ?? "Sem status").trim();
  return label || "Sem status";
}

function followUpStageForDate(date: Date | null, now: Date) {
  if (!date) return "Sem data";
  const hours = Math.max(0, (now.getTime() - date.getTime()) / 3600000);
  const bucket = followUpBuckets.find((candidate) => hours <= candidate.maxHours);
  return bucket?.label ?? "+30 dias";
}

function findContactDateColumn(board: Board) {
  const preferred = board.columns.find((column) => {
    const name = normalizedText(`${column.id} ${column.name}`);
    return column.type === "date" && (name.includes("data-contato") || name.includes("data contato") || name.includes("ultimo contato") || name.includes("último contato") || name.includes("follow"));
  });
  if (preferred) return preferred;
  return board.columns.find((column) => column.type === "date" && normalizedText(`${column.id} ${column.name}`).includes("contato"))
    ?? board.columns.find((column) => column.type === "date" && normalizedText(column.name).includes("data"))
    ?? board.columns.find((column) => column.id === "due")
    ?? board.columns.find((column) => column.type === "date");
}

function getContactDate(item: Item, contactColumn?: Column) {
  const rawValue = contactColumn ? item.values[contactColumn.id] : item.values.contactDate ?? item.values.due;
  if (!rawValue) return null;
  const normalized = parseSpreadsheetDate(String(rawValue)) ?? String(rawValue);
  const date = new Date(`${normalized}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatFollowUpAge(date: Date, now: Date) {
  const hours = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 3600000));
  if (hours < 24) return `${hours || 1}h desde o contato`;
  const days = Math.floor(hours / 24);
  return `${days} dia(s) desde o contato`;
}

function CardsView({ board, items, onSelectItem }: { board: Board; items: (Item & { group: Group })[]; onSelectItem: (itemId: string) => void }) {
  return <div className="cards-grid">{items.map((item) => <TaskCard key={item.id} board={board} item={item} onSelectItem={onSelectItem} />)}</div>;
}

function TaskCard({ board, item, onSelectItem, onStatusChange }: { board: Board; item: Item & { group: Group }; onSelectItem: (itemId: string) => void; onStatusChange?: (itemId: string, status: string) => void }) {
  const statusColumn = findStatusColumn(board);
  const statusValue = statusValueForItem(item, statusColumn);
  return (
    <article
      className="task-card"
      draggable
      onDragStart={(event) => event.dataTransfer.setData("text/flowdesk-item", item.id)}
    >
      <span className={"pill " + statusValue.toLowerCase().replaceAll(" ", "-")}>{statusValue}</span>
      <button className="card-title" onClick={() => onSelectItem(item.id)}>{item.title}</button>
      <small>{item.group.name} - {String(item.values.owner ?? "")}</small>
      <div className="mini-progress"><span style={{ width: String(Number(item.values.progress) || 0) + "%" }} /></div>
      {onStatusChange && (
        <select value={statusValue} onChange={(event) => onStatusChange(item.id, event.target.value)} aria-label="Alterar status">
          {getStatusOptions(board).map((status) => <option key={status}>{status}</option>)}
        </select>
      )}
      <em>{String(item.values.priority ?? "Média")}</em>
    </article>
  );
}

const dashboardWidgetOptions = [
  { id: "totals", label: "Números" },
  { id: "status", label: "Status" },
  { id: "owners", label: "Responsáveis" },
  { id: "priorities", label: "Prioridades" },
  { id: "automations", label: "Automações" },
];

function AnalyticsView({ board, items, widgets, onToggleWidget }: { board: Board; items: (Item & { group: Group })[]; widgets: string[]; onToggleWidget: (widgetId: string) => void }) {
  const statusColumn = findStatusColumn(board);
  const statuses = getStatusOptions(board);
  const doneStatus = statuses.find((status) => normalizedText(status).includes("conclu")) ?? "Concluído";
  const done = items.filter((item) => statusValueForItem(item, statusColumn) === doneStatus).length;
  const overdue = items.filter((item) => String(item.values.due) < new Date().toISOString().slice(0, 10) && statusValueForItem(item, statusColumn) !== doneStatus).length;
  const average = Math.round(items.reduce((sum, item) => sum + (Number(item.values.progress) || 0), 0) / Math.max(1, items.length));
  const isVisible = (id: string) => widgets.includes(id);
  return (
    <div className="analytics">
      <section className="widget-picker">
        {dashboardWidgetOptions.map((widget) => (
          <label key={widget.id}>
            <input type="checkbox" checked={isVisible(widget.id)} onChange={() => onToggleWidget(widget.id)} />
            <span>{widget.label}</span>
          </label>
        ))}
      </section>
      {isVisible("totals") && <article><small>Total de itens</small><strong>{items.length}</strong></article>}
      {isVisible("totals") && <article><small>Concluídos</small><strong>{done}</strong></article>}
      {isVisible("totals") && <article><small>Atrasados</small><strong>{overdue}</strong></article>}
      {isVisible("totals") && <article><small>Progresso médio</small><strong>{average}%</strong></article>}
      {isVisible("status") && (
        <section className="chart-card">
          <h3>Status do quadro</h3>
          {statuses.map((status) => {
            const count = items.filter((item) => statusValueForItem(item, statusColumn) === status).length;
            return <div className="bar-row" key={status}><span>{status}</span><div><i style={{ width: String((count / Math.max(1, items.length)) * 100) + "%" }} /></div><b>{count}</b></div>;
          })}
        </section>
      )}
      {isVisible("owners") && (
        <section className="chart-card">
          <h3>Responsáveis</h3>
          {people.map((person) => <p key={person}>{person}<strong>{items.filter((item) => item.values.owner === person).length}</strong></p>)}
        </section>
      )}
      {isVisible("priorities") && (
        <section className="chart-card wide">
          <h3>Prioridades imediatas</h3>
          {items.filter((item) => ["Alta", "Crítica"].includes(String(item.values.priority))).map((item) => <p key={item.id}>{item.title}<strong>{String(item.values.due)}</strong></p>)}
        </section>
      )}
      {isVisible("automations") && (
        <section className="chart-card">
          <h3>Automações ativas</h3>
          <strong>{board.automations.filter((automation) => automation.active).length}</strong>
        </section>
      )}
    </div>
  );
}



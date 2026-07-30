export type ColumnType =
  | "status"
  | "person"
  | "number"
  | "date"
  | "text"
  | "timeline"
  | "checkbox"
  | "dropdown"
  | "link"
  | "email"
  | "phone"
  | "tags"
  | "rating"
  | "priority"
  | "progress"
  | "formula"
  | "dependency"
  | "currency"
  | "file"
  | "relation"
  | "mirror"
  | "duration";

export type Role = "owner" | "editor" | "viewer";

export type SessionUser = {
  email: string;
  name: string;
  role: Role;
};

export type PresenceUser = SessionUser & {
  board_id: string;
  last_seen: string;
};

export type Column = {
  id: string;
  name: string;
  type: ColumnType;
  category: string;
  options?: string[];
  required?: boolean;
  formula?: string;
  mirrorSource?: string;
  width?: number;
};

export type SubItem = {
  id: string;
  title: string;
  done: boolean;
};

export type Item = {
  id: string;
  title: string;
  values: Record<string, string | number | boolean>;
  subitems: SubItem[];
  comments: string[];
  updatedAt: string;
};

export type Script = {
  id: string;
  title: string;
  body: string;
};

export type CanvasPosition = { x: number; y: number };

export type Group = {
  id: string;
  name: string;
  color: string;
  items: Item[];
  position?: CanvasPosition;
  scripts?: Script[];
};

export type Connection = {
  id: string;
  sourceGroupId: string;
  targetGroupId: string;
  label?: string;
  sourceHandle?: string;
};

export type CanvasNote = {
  id: string;
  text: string;
  position: CanvasPosition;
};

export type Automation = {
  id: string;
  name: string;
  trigger: string;
  condition?: string;
  action: string;
  active: boolean;
  history: string[];
};

export type Board = {
  id: string;
  name: string;
  description: string;
  type: string;
  groups: Group[];
  columns: Column[];
  automations: Automation[];
  activity: string[];
  imported?: boolean;
  connections?: Connection[];
  canvasViewport?: { x: number; y: number; zoom: number };
  notes?: CanvasNote[];
};

export type Workspace = {
  name: string;
  members: string[];
  boards: Board[];
  savedFilters: SavedFilter[];
  dashboardWidgets: string[];
  memberRoles: Record<string, Role>;
};

export type ViewMode = "table" | "kanban" | "calendar" | "timeline" | "cards" | "analytics" | "followup" | "canvas";
export type SortMode = "updated" | "due" | "priority" | "progress";
export type TableSort = { key: string; direction: "asc" | "desc" } | null;
export type IconName = "history" | "export" | "import" | "table" | "kanban" | "calendar" | "timeline" | "cards" | "analytics" | "followup" | "canvas";

export type SavedFilter = {
  id: string;
  name: string;
  query: string;
  status: string;
  owner: string;
  priority: string;
  sort: SortMode;
};

export type UploadedFile = {
  key: string;
  name: string;
  size: number;
  type: string;
  url: string;
  uploadedAt: string;
};

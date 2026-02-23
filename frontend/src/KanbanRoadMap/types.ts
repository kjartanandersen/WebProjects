

export type ColumnId = "planned" | "ongoing" | "finished";

export type DBCard = {
  id: string;
  task: string;
  description: string;
  columnName: string;
};

export type Card = {
  id: string;
  task: string;
  description: string;
  createdAt: number;
};

export type Column = {
  id: ColumnId;
  title: string;
  cardIds: string[];
};

export type BoardState = {
  columns: Record<ColumnId, Column>;
  cards: Record<string, Card>;
};
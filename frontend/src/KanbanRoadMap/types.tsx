export type ColumnId = "planned" | "ongoing" | "finished";

export type Card = {
  id: string;
  title: string;
  note: string;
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
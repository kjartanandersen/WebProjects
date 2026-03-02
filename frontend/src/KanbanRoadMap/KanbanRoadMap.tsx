
import React, { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import type { BoardState, ColumnId, Card } from "./types";
import AddEntryModal from "./AddEntryModal";


const STORAGE_KEY = "engine_roadmap_board_v1";

const defaultState: BoardState = {
  columns: {
    planned: { id: "planned", title: "Planned", cardIds: [] },
    ongoing: { id: "ongoing", title: "Ongoing", cardIds: [] },
    finished: { id: "finished", title: "Finished", cardIds: [] },
  },
  cards: {},
};

function loadState(): BoardState {
  return defaultState;
}

function saveState(state: BoardState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function findColumnIdByCardId(state: BoardState, cardId: string): ColumnId | null {
  const colIds: ColumnId[] = ["planned", "ongoing", "finished"];
  for (const c of colIds) {
    if (state.columns[c].cardIds.includes(cardId)) return c;
  }
  return null;
}

function ColumnDroppable({
  columnId,
  children,
}: {
  columnId: ColumnId;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({
    id: `col:${columnId}`,
  });

  return (
    <div ref={setNodeRef} style={styles.columnBody}>
      {children}
    </div>
  );
}

function Board() {
  const [state, setState] = useState<BoardState>(() => loadState());
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [activeColumnId, SetActiveColumnId] = useState<ColumnId | null>(null);
  
  const [dataLoaded, setDataLoaded] = useState<boolean>(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const fetchData = async () => {

    try {
    
    const response = await fetch('http://127.0.0.1:3000/api/cards', {
      method: "GET",
      headers: {
          'Content-Type' : 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error('Getting Cards Failed!');
    }

    const result: BoardState = await response.json();
    
    setState(result);
    
    return result;



  } catch (error) {
      console.error(error);
      return defaultState;
    }
  };

  useEffect(() => {
    if (!dataLoaded) {
      fetchData();
    }
    
    saveState(state);
  }, []);

  const allColumns = useMemo(() => (["planned", "ongoing", "finished"] as ColumnId[]), []);

  const [newTitle, setNewTitle] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newColumn, setNewColumn] = useState<ColumnId>("planned");
  const [addModal, setAddModal] = useState<boolean>(false);
  

  function addCard() {
    const title = newTitle.trim();
    if (!title) return;

    

    setNewTitle("");
    setNewNote("");
  }

  async function deleteCard(cardId: string) {

    try {
      const response = await fetch(`http://127.0.0.1:3000/api/cards/${ cardId }`, {
      method: "DELETE",
      headers: {
          'Content-Type' : 'application/json'
      }
    });
    if (!response.ok) {
      throw new Error(`Response status: ${ response.status }`);
    }


    } catch (error) {
      console.error(error);
      return;
    }

    setState((prev) => {
      const fromCol = findColumnIdByCardId(prev, cardId);
      if (!fromCol) return prev;

      const { [cardId]: _, ...restCards } = prev.cards;
      
      
      

      return {
        ...prev,
        cards: restCards,
        columns: {
          ...prev.columns,
          [fromCol]: {
            ...prev.columns[fromCol],
            cardIds: prev.columns[fromCol].cardIds.filter((id) => id !== cardId),
          },
        },
      };
    });
  }

  function onDragStart(e: DragStartEvent) {
    const id = e.active.id;
    if (typeof id === "string") setActiveCardId(id);
  }

  function onDragOver(e: DragOverEvent) {
    
    const { active, over } = e;
    if (!over) return;
    
    const activeId = String(active.id);
    const overId = String(over.id);

    // If we're over a column container, just move to end of that column.
    if (overId.startsWith("col:")) {
      
      const overCol = overId.replace("col:", "") as ColumnId;
      SetActiveColumnId(overCol);
      setState((prev) => moveCardToColumn(prev, activeId, overCol));
      return;
    }

    // Otherwise we're over another card; reorder/move relative to that card.
    setState((prev) => moveCardOverCard(prev, activeId, overId));
  }

  async function onDragEnd(e: DragEndEvent) {
    
    const { active, over } = e;
    if (!over || !activeColumnId) return;
    
    const overColumn = String(activeColumnId);
    const activeCard = String(active.id);

    console.log(overColumn);
    console.log(activeCard);
    
    const body = {
      columnId: overColumn
    };

    try {
      const response = await fetch(`http://127.0.0.1:3000/api/cards/${ activeCard }`, {
      method: "PUT",
      headers: {
          'Content-Type' : 'application/json'
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`Response status: ${ response.status }`);
    }
    } catch (error) {
      console.error(error);
      return;
    }
    
    setActiveCardId(null);
    SetActiveColumnId(null);

  }

  function moveCardToColumn(prev: BoardState, cardId: string, targetCol: ColumnId): BoardState {
    const fromCol = findColumnIdByCardId(prev, cardId);
    if (!fromCol) return prev;

    if (fromCol === targetCol) return prev;

    const nextFromIds = prev.columns[fromCol].cardIds.filter((id) => id !== cardId);
    const nextToIds = [cardId, ...prev.columns[targetCol].cardIds.filter((id) => id !== cardId)];

    return {
      ...prev,
      columns: {
        ...prev.columns,
        [fromCol]: { ...prev.columns[fromCol], cardIds: nextFromIds },
        [targetCol]: { ...prev.columns[targetCol], cardIds: nextToIds },
      },
    };
  }

  function moveCardOverCard(prev: BoardState, activeId: string, overId: string): BoardState {
    if (activeId === overId) return prev;

    const fromCol = findColumnIdByCardId(prev, activeId);
    const overCol = findColumnIdByCardId(prev, overId);

    if (!fromCol || !overCol) return prev;

    // Remove active from its column
    const fromIds = prev.columns[fromCol].cardIds.filter((id) => id !== activeId);

    // Insert active into the overCol at overIndex
    const overIds = prev.columns[overCol].cardIds.filter((id) => id !== activeId);
    const overIndex = overIds.indexOf(overId);
    const insertAt = overIndex < 0 ? overIds.length : overIndex;

    const nextOverIds = [...overIds.slice(0, insertAt), activeId, ...overIds.slice(insertAt)];

    // If same column, it's a reorder: use arrayMove for stable behavior
    if (fromCol === overCol) {
      const oldIndex = prev.columns[fromCol].cardIds.indexOf(activeId);
      const newIndex = prev.columns[fromCol].cardIds.indexOf(overId);
      if (oldIndex === -1 || newIndex === -1) return prev;

      const reordered = arrayMove(prev.columns[fromCol].cardIds, oldIndex, newIndex);
      return {
        ...prev,
        columns: {
          ...prev.columns,
          [fromCol]: { ...prev.columns[fromCol], cardIds: reordered },
        },
      };
    }

    // Move across columns
    return {
      ...prev,
      columns: {
        ...prev.columns,
        [fromCol]: { ...prev.columns[fromCol], cardIds: fromIds },
        [overCol]: { ...prev.columns[overCol], cardIds: nextOverIds },
      },
    };
  }

  function resetBoard() {
    setState(defaultState);
  }

  function btnAddModal() {
    
      setAddModal(!addModal)

    
  }

  function addModalOnClick() {
    if (addModal)
    {

      setAddModal(false);
    }
  }

  const activeCard = activeCardId ? state.cards[activeCardId] : null;

  return (
    <>
    {addModal && <AddEntryModal handleClose={addModalOnClick} setState={setState}  />} 
    <div>
      <div style={styles.page} >
        <header style={styles.header}>
          <div>
            <h1 style={styles.h1}>Game Engine Roadmap</h1>
            <p style={styles.sub}>
              Add tasks and drag cards between columns. Saved to localStorage.
            </p>
          </div>
          <button style={styles.secondaryBtn} onClick={resetBoard} title="Clear local board state">
            Reset
          </button>
        </header>

        
        <button className=" bg-gray-600 hover:cursor-pointer rounded-md p-1.5" onClick={btnAddModal}>Add Task</button>
        { /*
        
        <section style={styles.composer}>
          <input
            style={styles.input}
            placeholder="Task title (e.g., 'Add Vulkan descriptor cache')"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addCard();
            }}
          />
          <input
            style={styles.input}
            placeholder="Optional note (e.g., links, constraints, acceptance criteria)"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addCard();
            }}
          />
          <select style={styles.select} value={newColumn} onChange={(e) => setNewColumn(e.target.value as ColumnId)}>
            <option value="planned">Planned</option>
            <option value="ongoing">Ongoing</option>
            <option value="finished">Finished</option>
          </select>
          <button style={styles.primaryBtn} onClick={addCard}>
            Add
          </button>
        </section>
        
        */ }
        

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
        >
          <main style={styles.board}>
            {allColumns.map((colId) => {
              const col = state.columns[colId];
              const items = col.cardIds;

              return (
                
                <SortableContext items={items} key={colId}>
                  <ColumnDroppable columnId={col.id}>
                    <h3>{col.title}</h3>
                    {items.map((cardId) => (
                      <CardItem
                        key={cardId}
                        card={state.cards[cardId]}
                        onDelete={() => deleteCard(cardId)}
                      />
                    ))}
                    {items.length === 0 && <div style={styles.empty}>Drop here</div>}
                  </ColumnDroppable>
              </SortableContext>
              );
            })}
          </main>

          {/* Lightweight “drag preview” */}
          {activeCard && (
            <div style={styles.dragOverlay}>
              <div style={{ ...styles.card, ...styles.cardDragging }}>
                <div style={styles.cardTitle}>{activeCard.task}</div>
                {activeCard.description && <div style={styles.cardNote}>{activeCard.description}</div>}
              </div>
            </div>
          )}
        </DndContext>
      </div>
    </div>
      
    </>
  );
}

function CardItem({ card, onDelete }: { card: Card; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });

  const style: React.CSSProperties = {
    
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <div style={styles.cardTop}>
        <div style={styles.cardTitle}>{card.task}</div>
        <button style={styles.iconBtn} onClick={onDelete} title="Delete">
          ✕
        </button>
      </div>
      {card.description && <div style={styles.cardNote}>{card.description}</div>}
      <div style={styles.cardMeta}>{new Date(card.createdAt).toLocaleString()}</div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: 1100, margin: "0 auto", padding: 16, fontFamily: "system-ui, sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 },
  h1: { margin: 0, fontSize: 28, color: 'rgb(255, 255, 255)' },
  sub: { margin: "6px 0 0", opacity: 0.75 },
  composer: { display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 },
  input: { padding: "10px 12px", minWidth: 260, flex: "1 1 260px", borderRadius: 10, border: "1px solid #ddd" },
  select: { padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd" },
  primaryBtn: { padding: "10px 14px", borderRadius: 10, border: "1px solid #111", background: "#111", color: "#fff" },
  secondaryBtn: { padding: "10px 14px", borderRadius: 10, border: "1px solid #ddd", background: "#fff" },
  board: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 },
  column: { border: "1px solid #e5e5e5", borderRadius: 14, padding: 12, background: "#fafafa", minHeight: 420 },
  columnHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  h2: { margin: 0, fontSize: 18 },
  count: { fontSize: 12, opacity: 0.7, border: "1px solid #e0e0e0", padding: "2px 8px", borderRadius: 999, background: "#fff" },
  columnBody: { display: "flex", flexDirection: "column", gap: 10, minHeight: 360 },
  empty: { opacity: 0.5, fontSize: 13, padding: 10, border: "1px dashed #ddd", borderRadius: 12, textAlign: "center" },
  card: { background: "#fff", border: "1px solid #e6e6e6", borderRadius: 12, padding: 10, boxShadow: "0 1px 0 rgba(0,0,0,0.03)" },
  cardDragging: { border: "1px solid #bbb" },
  cardTop: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" },
  cardTitle: { fontWeight: 650 },
  cardNote: { marginTop: 6, opacity: 0.85, fontSize: 13, whiteSpace: "pre-wrap" },
  cardMeta: { marginTop: 8, fontSize: 11, opacity: 0.6 },
  iconBtn: { border: "1px solid #eee", background: "#fff", borderRadius: 10, padding: "2px 8px", cursor: "pointer" },
  dragOverlay: {
    position: "fixed",
    left: 16,
    bottom: 16,
    width: 320,
    pointerEvents: "none",
    opacity: 0.95,
  },
};

export default function KanbanRoadmap() {
  return <Board />;
}

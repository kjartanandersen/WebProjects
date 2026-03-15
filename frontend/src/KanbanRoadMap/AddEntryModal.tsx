import { useState } from "react";

import type { BoardState, Card, ColumnId, DBCard } from "./types";
import { uid } from "./utils";


export default function AddEntryModal({ handleClose, setState }: { handleClose: () => void; setState: (value: React.SetStateAction<BoardState>) => void; }) {
  const [isWaiting, setIsWaiting] = useState(false);

  const stopProp = (event: React.MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
  }
  
  async function addCard(formData: FormData) {
    setIsWaiting(true);
    const task = formData.get("task")?.toString() as string;
    const description = formData.get("description")?.toString() as string;
    const column = formData.get("column")?.toString() as ColumnId;

    const id = uid();
    const card: Card = { id: id, task: task, description: description.trim(), createdAt: Date.now() };
    const dbCard: DBCard = { id: id, task: task, description: description, columnName: column };
    console.log(JSON.stringify(dbCard));

    try {
        const response = await fetch('http://127.0.0.1:3000/api/cards', {
            method: "POST",
            headers: {
                'Content-Type' : 'application/json'
            },
            body: JSON.stringify(dbCard)

        });

        if (!response.ok) {
            throw new Error('Adding Card Failed!');
        }

        setState((prev) => {
        const next: BoardState = {
            ...prev,
            cards: { ...prev.cards, [id]: card },
            columns: {
            ...prev.columns,
            [column]: {
                ...prev.columns[column],
                cardIds: [id, ...prev.columns[column].cardIds],
            },
            },
        };
        return next;
        });

        handleClose();

    } catch (error) {
        console.error("Error: ", error);
        setIsWaiting(false);
    }
    finally {
        setIsWaiting(false);
    }

    // alert(`Task: ${task}\nDescription: ${description}\nColumn: ${column}`);
  }

    return (
    
    <div onClick={handleClose} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
    {/* Modal Container */}
    <div onClick={stopProp} className=" flex flex-col w-2/6  p-6 bg-gray-800 rounded-xl shadow-2xl">
        <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold text-white">Add Task</h3>
            <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
        <form action={addCard} className="flex flex-col">
            <div>
                <input name="task" className="w-3/4 rounded-md p-1 m-3   bg-black text-white" type="text" placeholder="Task"></input>
            </div>
            <br />
            <div>
                <textarea  className="w-3/4 rounded-md p-1 m-3 bg-black text-white" placeholder="Description" name="description" rows={4} cols={40} ></textarea>
            </div>
            <div>
                <select name="column" className="bg-black rounded-2xl p-2">
                    <option value={"planned"}>Planned</option>
                    <option value={"ongoing"}>Ongoing</option>
                    <option value={"finished"}>Finished</option>
                </select>
            </div>
            <div className="flex justify-end">
                <button
                    onClick={handleClose}
                    className=" mr-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    name="button"
                    disabled={isWaiting}
                    className="ml-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                    Add
                </button>

            </div>

        </form>
        
    </div>
    </div>
    
  );
}

import { BrowserRouter, Routes, Route } from "react-router";
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import KanbanRoadMap from "./KanbanRoadMap/KanbanRoadMap.tsx";

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
        <Route path="/" element={<App />} />
        <Route path="/kanban" element={<KanbanRoadMap />} />
    </Routes>
  </BrowserRouter>
  ,
)

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api/client";

const BACKEND = import.meta.env.VITE_BACKEND_URL; // http://localhost:4000/api

export default function App() {
  const navigate = useNavigate();
  
  return (
    <div style={{ padding: 24 }}>
      <h1>Airtable Form Builder</h1>
      <div style={{ display:'flex', gap:12, marginBottom:16 }}>
        <button onClick={() => navigate("/builder")}>Form Builder</button>
        <button onClick={() => navigate("/forms")}>My Forms</button>
      </div>
      {/* your existing home content */}
    </div>
  );
}

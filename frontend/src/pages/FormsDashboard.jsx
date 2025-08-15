// frontend/src/pages/FormsDashboard.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

function fmt(dt) {
  try {
    return new Date(dt).toLocaleString();
  } catch {
    return dt || "-";
  }
}

export default function FormsDashboard() {
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  async function load() {
    setLoading(true);
    setMsg("");
    try {
      const r = await api.get("/forms");
      setRows(r.data.forms || []);
    } catch (e) {
      setMsg(e?.response?.data?.error || "Failed to load forms.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(id) {
    if (!confirm("Delete this form? This cannot be undone.")) return;
    const prev = rows;
    setRows(rows.filter((x) => x._id !== id)); // optimistic
    try {
      await api.delete(`/forms/${id}`);
      setMsg("Form deleted.");
    } catch (e) {
      setRows(prev);
      setMsg(e?.response?.data?.error || "Delete failed.");
    }
  }

  async function copyLink(id) {
    const url = `${window.location.origin}/form/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setMsg("Share link copied to clipboard.");
    } catch {
      setMsg("Copy failed. You can manually copy: " + url);
    }
  }

  if (loading) return <div style={{ padding: 24 }}>Loading…</div>;

  return (
    <div style={{ maxWidth: 960, margin: "2rem auto", fontFamily: "system-ui" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>My Forms</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => nav("/builder")}>+ New Form</button>
          <button onClick={load}>Refresh</button>
        </div>
      </div>

      {msg && (
        <p style={{ marginTop: 8, color: msg.toLowerCase().includes("fail") ? "crimson" : "limegreen" }}>
          {msg}
        </p>
      )}

      {rows.length === 0 ? (
        <div style={{ marginTop: 24, opacity: 0.8 }}>
          <p>No forms yet.</p>
          <button onClick={() => nav("/builder")}>Create your first form</button>
        </div>
      ) : (
        <div style={{ marginTop: 16, overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              border: "1px solid #333",
              minWidth: 700,
            }}
          >
            <thead style={{ background: "#1f1f1f" }}>
              <tr>
                <th style={th}>Title</th>
                <th style={th}>Base ID</th>
                <th style={th}>Table ID</th>
                <th style={th}>Created</th>
                <th style={th}>Updated</th>
                <th style={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f._id}>
                  <td style={td}>{f.title || "(untitled)"}</td>
                  <td style={tdMono}>{f.baseId}</td>
                  <td style={tdMono}>{f.tableId}</td>
                  <td style={td}>{fmt(f.createdAt)}</td>
                  <td style={td}>{fmt(f.updatedAt)}</td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>
                    <button onClick={() => nav(`/form/${f._id}`)}>Open</button>{" "}
                    <button onClick={() => window.open(`/form/${f._id}?preview=1`, "_blank")}>
                      Preview
                    </button>{" "}
                    <button onClick={() => copyLink(f._id)}>Copy link</button>{" "}
                    <button onClick={() => handleDelete(f._id)} style={{ color: "crimson" }}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const th = { textAlign: "left", padding: "10px 12px", borderBottom: "1px solid #333" };
const td = { padding: "10px 12px", borderBottom: "1px solid #333" };
const tdMono = { ...td, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 };

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// simple evaluator
function isVisible(q, answers) {
  const rule = q.showIf;
  if (!rule || !rule.dependsOnFieldId) return true;
  const actual = answers[rule.dependsOnFieldId];
  switch (rule.operator) {
    case "eq": return actual === rule.value;
    case "neq": return actual !== rule.value;
    case "includes": return Array.isArray(actual) && actual.includes(rule.value);
    default: return true;
  }
}

const toMessage = (v) =>
  typeof v === 'string' ? v : (v?.error || v?.message || JSON.stringify(v));

const isEmpty = (v) => v === undefined || v === '' || (Array.isArray(v) && v.length===0);

export default function FormViewer() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';
  const [attempted, setAttempted] = useState(false);
  const [form, setForm] = useState(null);
  const [answers, setAnswers] = useState({});
  const [notice, setNotice] = useState({ type: '', text: '' });

  // NEW: track submission state to show record id on the PDF
  const [submitted, setSubmitted] = useState(false);
  const [recordId, setRecordId] = useState(null);

  useEffect(() => {
    api.get(`/forms/${id}`).then(r => setForm(r.data.form)).catch(e => {
      setNotice({ type: 'err', text: toMessage(e?.response?.data || e.message || 'Failed to load form') });
    });
  }, [id]);

  const questions = useMemo(() => {
    if (!form) return [];
    return form.questions
      .sort((a,b) => (a.order||0)-(b.order||0))
      .filter(q => isVisible(q, answers));
  }, [form, answers]);

  function setValue(fieldId, val) {
    setAnswers(a => ({ ...a, [fieldId]: val }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAttempted(true);
    setNotice({ type: '', text: '' });

    if (isPreview) return; // disabled in preview

    // client-side required check (visible only)
    for (const q of form.questions) {
      if (!isVisible(q, answers)) continue;
      if (q.required && isEmpty(answers[q.airtableFieldId])) {
        setNotice({ type: 'err', text: `Missing required: ${q.label || q.airtableFieldId}` });
        return;
      }
    }

    try {
      const r = await api.post(`/forms/${id}/submit`, answers);
      setSubmitted(true);
      setRecordId(r.data?.record?.id || null);
      setNotice({ type: 'ok', text: 'Submitted! New record created.' });
    } catch (e) {
      setNotice({ type: 'err', text: toMessage(e?.response?.data || e.message || 'Submit failed') });
    }
  }

  // ======== PDF EXPORT ========
  function normalizeAnswer(q, val) {
    if (q.type === "multipleAttachments") {
      if (!val) return "";
      const urls = Array.isArray(val) ? val : String(val).split(",").map(s=>s.trim()).filter(Boolean);
      return urls.join("\n");
    }
    if (Array.isArray(val)) return val.join(", ");
    return val ?? "";
  }

  function exportPdf() {
    if (!form) return;

    const doc = new jsPDF({ unit: "pt" }); // portrait, A4 by default
    const title = form.title || "Form Response";
    const now = new Date().toLocaleString();

    doc.setFontSize(16);
    doc.text(title, 40, 40);
    doc.setFontSize(10);
    doc.text(`Generated: ${now}`, 40, 58);
    doc.text(`Form ID: ${id}`, 40, 72);
    if (recordId) doc.text(`Airtable Record ID: ${recordId}`, 40, 86);

    // build rows: only visible questions
    const rows = (form.questions || [])
      .filter(q => isVisible(q, answers))
      .map(q => [
        q.label || q.airtableFieldId,
        normalizeAnswer(q, answers[q.airtableFieldId])
      ]);

    autoTable(doc, {
      startY: 100,
      head: [["Question", "Answer"]],
      body: rows,
      styles: { cellPadding: 6, fontSize: 10, overflow: "linebreak" },
      headStyles: { fillColor: [30, 30, 30] },
      columnStyles: {
        0: { cellWidth: 200 }, // Question
        1: { cellWidth: 340 }, // Answer
      },
      didDrawPage: (data) => {
        // footer
        const pageSize = doc.internal.pageSize;
        const pageHeight = pageSize.getHeight();
        doc.setFontSize(9);
        doc.text(
          `${title} — ${recordId ? "Submitted" : "Preview"} — page ${doc.internal.getNumberOfPages()}`,
          40, pageHeight - 20
        );
      }
    });

    const filename = `${(title || "form").replace(/\s+/g, "_")}-${recordId ? "response" : "preview"}.pdf`;
    doc.save(filename);
  }
  // ======== PDF EXPORT END ========

  if (!form) return <div style={{padding:20}}>{notice.text || "Loading..."}</div>;

  return (
    <div style={{ maxWidth: 720, margin: "2rem auto", fontFamily: "system-ui" }}>
      <h2>{form.title}</h2>

      {isPreview && (
        <div style={{ marginBottom: 8, color: "#888" }}>
          Preview mode — submit is disabled. You can still export a PDF preview.
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 16 }}>
        {questions.map(q => {
          const fid = q.airtableFieldId;
          const val = answers[fid];

          const requiredHint = (
            attempted && q.required && isVisible(q, answers) && isEmpty(val) && (
              <div style={{ color: "crimson", fontSize: 12, marginTop: 4 }}>
                This field is required
              </div>
            )
          );

          if (q.type === "singleLineText") {
            return (
              <label key={fid} style={{ display: "grid", gap: 6 }}>
                {q.label || "Text"} {q.required && "*"}
                <input value={val || ""} onChange={e=>setValue(fid, e.target.value)} />
                {requiredHint}
              </label>
            );
          }

          if (q.type === "longText") {
            return (
              <label key={fid} style={{ display: "grid", gap: 6 }}>
                {q.label || "Long text"} {q.required && "*"}
                <textarea value={val || ""} onChange={e=>setValue(fid, e.target.value)} rows={4}/>
                {requiredHint}
              </label>
            );
          }

          if (q.type === "singleSelect") {
            const opts = q.options?.choices || [];
            return (
              <label key={fid} style={{ display: "grid", gap: 6 }}>
                {q.label || "Select one"} {q.required && "*"}
                <select value={val || ""} onChange={e=>setValue(fid, e.target.value)}>
                  <option value="">--</option>
                  {opts.map(o => <option key={o.id || o.name} value={o.name}>{o.name}</option>)}
                </select>
                {requiredHint}
              </label>
            );
          }

          if (q.type === "multipleSelects") {
            const opts = q.options?.choices || [];
            const arr = Array.isArray(val) ? val : [];
            return (
              <fieldset key={fid} style={{border:"1px solid #333", padding:8}}>
                <legend>{q.label || "Select many"} {q.required && "*"}</legend>
                {opts.map(o => (
                  <label key={o.id || o.name} style={{display:"block"}}>
                    <input
                      type="checkbox"
                      checked={arr.includes(o.name)}
                      onChange={(e)=>{
                        if (e.target.checked) setValue(fid, [...arr, o.name]);
                        else setValue(fid, arr.filter(x=>x!==o.name));
                      }}
                    />
                    {o.name}
                  </label>
                ))}
                {requiredHint}
              </fieldset>
            );
          }

          if (q.type === "multipleAttachments") {
            return (
              <label key={fid} style={{ display: "grid", gap: 6 }}>
                {q.label || "Attachment URLs (comma-separated)"} {q.required && "*"}
                <input
                  placeholder="https://... , https://..."
                  value={val || ""}
                  onChange={e=>setValue(fid, e.target.value)}
                />
                {requiredHint}
              </label>
            );
          }

          return <div key={fid}>Unsupported field type: {q.type}</div>;
        })}

        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" disabled={isPreview}>Submit</button>
          <button type="button" onClick={exportPdf}>Export PDF</button>
        </div>
      </form>

      {notice.text && (
        <p style={{ marginTop: 8, color: /^submitted/i.test(String(notice.text)) ? "limegreen" : "crimson" }}>
          {String(notice.text)}
        </p>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";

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
      setNotice({ type: 'ok', text: 'Submitted! New record created.' });
    } catch (e) {
      setNotice({ type: 'err', text: toMessage(e?.response?.data || e.message || 'Submit failed') });
    }
  }

  if (!form) return <div style={{padding:20}}>{notice.text || "Loading..."}</div>;

  return (
    <div style={{ maxWidth: 720, margin: "2rem auto", fontFamily: "system-ui" }}>
      <h2>{form.title}</h2>
      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 16 }}>
        {questions.map(q => {
          const fid = q.airtableFieldId;
          const val = answers[fid];

          if (q.type === "singleLineText") {
            return (
              <label key={fid}>
                {q.label || "Text"} {q.required && "*"}
                <input value={val || ""} onChange={e=>setValue(fid, e.target.value)} />
                {attempted && q.required && isVisible(q, answers) && isEmpty(answers[q.airtableFieldId]) && (
                  <div style={{ color:'crimson', fontSize:12, marginTop:4 }}>This field is required</div>
                )}
              </label>
            );
          }

          if (q.type === "longText") {
            return (
              <label key={fid}>
                {q.label || "Long text"} {q.required && "*"}
                <textarea value={val || ""} onChange={e=>setValue(fid, e.target.value)} />
                {attempted && q.required && isVisible(q, answers) && isEmpty(answers[q.airtableFieldId]) && (
                  <div style={{ color:'crimson', fontSize:12, marginTop:4 }}>This field is required</div>
                )}
              </label>
            );
          }

          if (q.type === "singleSelect") {
            const opts = q.options?.choices || [];
            return (
              <label key={fid}>
                {q.label || "Select one"} {q.required && "*"}
                <select value={val || ""} onChange={e=>setValue(fid, e.target.value)}>
                  <option value="">--</option>
                  {opts.map(o => <option key={o.id || o.name} value={o.name}>{o.name}</option>)}
                </select>
                {attempted && q.required && isVisible(q, answers) && isEmpty(answers[q.airtableFieldId]) && (
                  <div style={{ color:'crimson', fontSize:12, marginTop:4 }}>This field is required</div>
                )}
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
                {attempted && q.required && isVisible(q, answers) && isEmpty(answers[q.airtableFieldId]) && (
                  <div style={{ color:'crimson', fontSize:12, marginTop:4 }}>This field is required</div>
                )}
              </fieldset>
            );
          }

          if (q.type === "multipleAttachments") {
            return (
              <label key={fid}>
                {q.label || "Attachment URLs (comma-separated)"} {q.required && "*"}
                <input
                  placeholder="https://... , https://..."
                  value={val || ""}
                  onChange={e=>setValue(fid, e.target.value)}
                />
                {attempted && q.required && isVisible(q, answers) && isEmpty(answers[q.airtableFieldId]) && (
                  <div style={{ color:'crimson', fontSize:12, marginTop:4 }}>This field is required</div>
                )}
              </label>
            );
          }

          return <div key={fid}>Unsupported field type: {q.type}</div>;
        })}
        {isPreview && <div style={{marginBottom:8, color:'#888'}}>Preview mode — submit is disabled.</div>}
        <button type="submit" disabled={isPreview}>Submit</button>
      </form>
      {notice.text && (
        <p style={{ color: notice.type === 'ok' ? 'limegreen' : 'crimson' }}>
          {notice.text}
        </p>
      )}
    </div>
  );
}

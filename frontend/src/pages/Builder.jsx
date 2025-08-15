import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';

export default function Builder() {
  const navigate = useNavigate();
  const [bases, setBases] = useState([]);
  const [baseId, setBaseId] = useState('');
  const [tables, setTables] = useState([]);
  const [tableId, setTableId] = useState('');
  const [fields, setFields] = useState([]);
  const [selected, setSelected] = useState({}); // { fieldId: {label, required, order} }
  const [title, setTitle] = useState('My Form');

  useEffect(() => {
    api.get('/airtable/bases').then(r => setBases(r.data.bases || []));
  }, []);

  async function loadTables(id) {
    setBaseId(id);
    setTableId('');
    setFields([]);
    const r = await api.get('/airtable/tables', { params: { baseId: id }});
    setTables(r.data.tables || []);
  }
  async function loadFields(tid) {
    setTableId(tid);
    const r = await api.get('/airtable/fields', { params: { baseId, tableId: tid }});
    setFields(r.data.fields || []);
  }

  function toggleField(f) {
    setSelected(prev => {
      const next = { ...prev };
      if (next[f.id]) delete next[f.id];
      else next[f.id] = { 
        label: f.name, 
        type: f.type, 
        required: false, 
        order: Object.keys(prev).length + 1,
        options: f.options // Store options for conditional logic
      };
      return next;
    });
  }

  function updateCondition(fieldId, condition) {
    setSelected(prev => ({
      ...prev,
      [fieldId]: {
        ...prev[fieldId],
        showIf: condition
      }
    }));
  }

  // Get available fields for conditional logic (only earlier questions)
  function getAvailableFieldsForCondition(currentFieldId) {
    const currentOrder = selected[currentFieldId]?.order || 0;
    return Object.entries(selected)
      .filter(([id, field]) => field.order < currentOrder)
      .map(([id, field]) => ({ id, label: field.label || field.name, type: field.type, options: field.options }))
      .sort((a, b) => selected[a.id].order - selected[b.id].order);
  }

  async function saveForm() {
    const questions = Object.entries(selected).map(([airtableFieldId, q]) => ({
      airtableFieldId, 
      label: q.label, 
      type: q.type, 
      required: q.required, 
      order: q.order,
      showIf: q.showIf || null
    })).sort((a,b) => a.order - b.order);

    const r = await api.post('/forms', { title, baseId, tableId, questions });
    // Navigate to the form viewer
    navigate(`/form/${r.data.form._id}`);
  }

  return (
    <div style={{ maxWidth: 900, margin: '2rem auto' }}>
      <h2>Form Builder</h2>

      <div style={{ display:'grid', gap:12 }}>
        <label>Form title <input value={title} onChange={e=>setTitle(e.target.value)} /></label>

        <label>
          Base
          <select value={baseId} onChange={e=>loadTables(e.target.value)}>
            <option value="">Select base</option>
            {bases.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>

        {tables.length>0 && (
          <label>
            Table
            <select value={tableId} onChange={e=>loadFields(e.target.value)}>
              <option value="">Select table</option>
              {tables.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}

                 {fields.length>0 && (
           <>
             <h4>Choose fields (only supported types shown)</h4>
             <ul style={{ listStyle: 'none', padding: 0 }}>
               {fields.map(f => (
                 <li key={f.id} style={{ 
                   border: '1px solid #ddd', 
                   margin: '8px 0', 
                   padding: '12px', 
                   borderRadius: '4px' 
                 }}>
                   <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                     <input type="checkbox" checked={!!selected[f.id]} onChange={()=>toggleField(f)} />
                     <strong>{f.name}</strong> ({f.type})
                   </label>
                   
                   {selected[f.id] && (
                     <div style={{ marginTop: '12px', display: 'grid', gap: '8px' }}>
                       <div>
                         <label>
                           Label override: 
                           <input 
                             placeholder="Label override" 
                             value={selected[f.id].label}
                             onChange={e=>setSelected(s=>({ ...s, [f.id]: {...s[f.id], label:e.target.value} }))}
                             style={{ marginLeft: '8px' }}
                           />
                         </label>
                       </div>
                       
                       <div>
                         <label>
                           <input 
                             type="checkbox" 
                             checked={selected[f.id].required}
                             onChange={e=>setSelected(s=>({ ...s, [f.id]: {...s[f.id], required:e.target.checked} }))}
                           />
                           Required
                         </label>
                       </div>

                                               {/* Conditional Logic Controls */}
                        <div style={{ 
                          border: '1px solid #ccc', 
                          padding: '12px', 
                          borderRadius: '4px',
                          backgroundColor: '#f9f9f9'
                        }}>
                          <h5 style={{ margin: '0 0 8px 0' }}>
                            Show this question if:
                            {selected[f.id].showIf?.dependsOnFieldId && (
                              <span style={{ 
                                fontSize: '0.8em', 
                                color: '#666', 
                                fontWeight: 'normal',
                                marginLeft: '8px'
                              }}>
                                (Conditional)
                              </span>
                            )}
                          </h5>
                         
                         <div style={{ display: 'grid', gap: '8px' }}>
                           <div>
                             <label>
                               Depends on: 
                               <select 
                                 value={selected[f.id].showIf?.dependsOnFieldId || ''}
                                 onChange={e => {
                                   const dependsOnFieldId = e.target.value;
                                   updateCondition(f.id, dependsOnFieldId ? {
                                     ...selected[f.id].showIf,
                                     dependsOnFieldId
                                   } : null);
                                 }}
                                 style={{ marginLeft: '8px' }}
                               >
                                 <option value="">Always show</option>
                                 {getAvailableFieldsForCondition(f.id).map(field => (
                                   <option key={field.id} value={field.id}>
                                     {field.label} ({field.type})
                                   </option>
                                 ))}
                               </select>
                             </label>
                           </div>

                           {selected[f.id].showIf?.dependsOnFieldId && (
                             <>
                               <div>
                                 <label>
                                   Operator: 
                                   <select 
                                     value={selected[f.id].showIf?.operator || 'eq'}
                                     onChange={e => updateCondition(f.id, {
                                       ...selected[f.id].showIf,
                                       operator: e.target.value
                                     })}
                                     style={{ marginLeft: '8px' }}
                                   >
                                     <option value="eq">equals</option>
                                     <option value="neq">not equals</option>
                                     <option value="includes">includes</option>
                                   </select>
                                 </label>
                               </div>

                               <div>
                                 <label>
                                   Value: 
                                   {(() => {
                                     const dependsOnField = getAvailableFieldsForCondition(f.id)
                                       .find(field => field.id === selected[f.id].showIf?.dependsOnFieldId);
                                     
                                     if (dependsOnField?.type === 'singleSelect' || dependsOnField?.type === 'multipleSelects') {
                                       const choices = dependsOnField.options?.choices || [];
                                       return (
                                         <select 
                                           value={selected[f.id].showIf?.value || ''}
                                           onChange={e => updateCondition(f.id, {
                                             ...selected[f.id].showIf,
                                             value: e.target.value
                                           })}
                                           style={{ marginLeft: '8px' }}
                                         >
                                           <option value="">Select value</option>
                                           {choices.map(choice => (
                                             <option key={choice.id || choice.name} value={choice.name}>
                                               {choice.name}
                                             </option>
                                           ))}
                                         </select>
                                       );
                                     } else {
                                       return (
                                         <input 
                                           type="text"
                                           placeholder="Enter value"
                                           value={selected[f.id].showIf?.value || ''}
                                           onChange={e => updateCondition(f.id, {
                                             ...selected[f.id].showIf,
                                             value: e.target.value
                                           })}
                                           style={{ marginLeft: '8px' }}
                                         />
                                       );
                                     }
                                   })()}
                                 </label>
                               </div>
                             </>
                           )}
                         </div>
                       </div>
                     </div>
                   )}
                 </li>
               ))}
             </ul>
             <button onClick={saveForm}>Save Form</button>
           </>
         )}
      </div>
    </div>
  );
}

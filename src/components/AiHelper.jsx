import { useState } from 'react';
import { buildPrompt, parseAiResponse } from '../lib/aiPrompt.js';

// Copiar un prompt para cualquier IA e importar su respuesta (JSON) en el formulario
export default function AiHelper({ category, form, onApply }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null); // { kind: 'ok' | 'error', text }
  const [promptShown, setPromptShown] = useState('');

  async function copyPrompt() {
    const prompt = buildPrompt(category, form);
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptShown('');
      setMsg({ kind: 'ok', text: 'Prompt copiado. Pégalo en tu IA y luego importa aquí su respuesta.' });
    } catch {
      // Sin permiso para el portapapeles: se muestra para copiarlo a mano
      setPromptShown(prompt);
      setMsg({ kind: 'error', text: 'No se pudo copiar automáticamente: selecciona el texto y cópialo.' });
    }
  }

  async function pasteFromClipboard() {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      setMsg({ kind: 'error', text: 'No se pudo leer el portapapeles: pega la respuesta en el cuadro.' });
    }
  }

  function apply() {
    try {
      const { values, missing, ignored } = parseAiResponse(category, text);
      onApply(values);
      const n = Object.keys(values).length;
      let t = `${n} ${n === 1 ? 'valor importado' : 'valores importados'}. Revísalos y guarda.`;
      if (missing.length) t += ` Sin dato: ${missing.join(', ')}.`;
      if (ignored.length) t += ` Opciones no reconocidas: ${ignored.join(', ')}.`;
      setMsg({ kind: missing.length || ignored.length ? 'warn' : 'ok', text: t });
      setText('');
      setOpen(false);
    } catch (e) {
      setMsg({ kind: 'error', text: e.message });
    }
  }

  return (
    <div className="ai-helper">
      <div className="ai-buttons">
        <button type="button" className="btn btn-small" onClick={copyPrompt}>
          📋 Copiar prompt para IA
        </button>
        <button type="button" className="btn btn-small" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          📥 Importar respuesta
        </button>
      </div>
      {promptShown && (
        <textarea
          className="ai-prompt"
          rows="8"
          readOnly
          value={promptShown}
          onFocus={(e) => e.target.select()}
          aria-label="Prompt para la IA"
        />
      )}
      {open && (
        <div className="ai-import">
          <textarea
            rows="6"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='Pega aquí la respuesta de la IA, por ejemplo {"intensidad": 70, …}'
            aria-label="Respuesta de la IA"
          />
          <div className="ai-buttons">
            <button type="button" className="btn btn-small" onClick={pasteFromClipboard}>
              Pegar del portapapeles
            </button>
            <button type="button" className="btn btn-small btn-primary" onClick={apply} disabled={!text.trim()}>
              Aplicar valores
            </button>
          </div>
        </div>
      )}
      {msg && <p className={`small ai-msg ai-msg-${msg.kind}`} role="status">{msg.text}</p>}
    </div>
  );
}

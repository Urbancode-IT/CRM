import { useEffect, useState } from 'react';
import api from '../services/api';

export default function AiPage() {
  const [question, setQuestion] = useState('How many students joined this month?');
  const [answer, setAnswer] = useState('');
  const [risk, setRisk] = useState(null);
  const [fees, setFees] = useState(null);
  const [draft, setDraft] = useState('');
  const [docText, setDocText] = useState('');
  const [docQuestion, setDocQuestion] = useState('');
  const [docAnswer, setDocAnswer] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/ai/attendance-risk'), api.get('/ai/fee-insights').catch(() => ({ data: null }))])
      .then(([r, f]) => {
        setRisk(r.data);
        setFees(f.data);
      })
      .catch((err) => setError(err.response?.data?.message || 'AI modules unavailable'));
  }, []);

  async function ask(e) {
    e.preventDefault();
    const res = await api.post('/ai/assistant', { question });
    setAnswer(res.data.answer);
  }

  async function makeDraft() {
    const res = await api.post('/ai/email-drafts', {
      purpose: 'fee reminder',
      context: { outstanding: fees?.outstanding || 0 },
    });
    setDraft(res.data.draft || '');
  }

  async function askDoc(e) {
    e.preventDefault();
    const uploaded = await api.post('/ai/documents', {
      title: 'Uploaded note',
      fileName: 'note.txt',
      text: docText,
    });
    const res = await api.post(`/ai/documents/${uploaded.data.document.id}/ask`, { question: docQuestion });
    setDocAnswer(res.data.answer);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">AI workspace</h1>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">CRM assistant</h2>
        <form onSubmit={ask} className="mt-3 flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
            Ask
          </button>
        </form>
        {answer ? <p className="mt-3 text-sm text-slate-700">{answer}</p> : null}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Attendance risk</h2>
          <p className="mt-2 text-sm text-slate-600">{risk?.insight || 'Loading...'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Fee insights</h2>
          <p className="mt-2 text-sm text-slate-600">{fees?.insight || 'Loading...'}</p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Email drafting</h2>
        <button type="button" onClick={makeDraft} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
          Draft fee reminder
        </button>
        {draft ? <pre className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{draft}</pre> : null}
        <p className="mt-2 text-xs text-slate-500">Review the draft before sending. Nothing is emailed automatically.</p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Document Q&A</h2>
        <form onSubmit={askDoc} className="mt-3 space-y-2">
          <textarea
            required
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
            placeholder="Paste document text"
            className="h-28 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            required
            value={docQuestion}
            onChange={(e) => setDocQuestion(e.target.value)}
            placeholder="Ask a question about this document"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
            Ask document
          </button>
        </form>
        {docAnswer ? <p className="mt-3 text-sm text-slate-700">{docAnswer}</p> : null}
      </section>
    </div>
  );
}

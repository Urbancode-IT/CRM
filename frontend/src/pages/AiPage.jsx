import { useEffect, useState } from 'react';
import api from '../services/api';
import PageHeader from '../components/PageHeader';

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
      <PageHeader title="AI workspace" subtitle="Ask about your centre, draft messages and read documents." />
      {error ? <p className="alert alert-error">{error}</p> : null}

      <section className="card p-6">
        <h2 className="section-title">CRM assistant</h2>
        <form onSubmit={ask} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            aria-label="Your question"
            className="input flex-1"
          />
          <button type="submit" className="btn btn-primary">
            Ask
          </button>
        </form>
        {answer ? (
          <p className="mt-4 whitespace-pre-wrap rounded-xl bg-brand-50 p-4 text-sm leading-relaxed text-slate-700">
            {answer}
          </p>
        ) : null}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="section-title">Attendance risk</h2>
          <p className="mt-2 text-sm text-slate-600">{risk?.insight || 'Loading...'}</p>
        </div>
        <div className="card p-6">
          <h2 className="section-title">Fee insights</h2>
          <p className="mt-2 text-sm text-slate-600">{fees?.insight || 'Loading...'}</p>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Email drafting</h2>
        <button type="button" onClick={makeDraft} className="btn btn-secondary mt-3">
          Draft fee reminder
        </button>
        {draft ? (
          <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm text-slate-700">
            {draft}
          </pre>
        ) : null}
        <p className="mt-2 text-xs text-slate-500">
          Review the draft before sending. Nothing is emailed automatically.
        </p>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Document Q&A</h2>
        <form onSubmit={askDoc} className="mt-3 space-y-2">
          <textarea
            required
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
            placeholder="Paste document text"
            className="input h-28 w-full"
          />
          <input
            required
            value={docQuestion}
            onChange={(e) => setDocQuestion(e.target.value)}
            placeholder="Ask a question about this document"
            className="input w-full"
          />
          <button type="submit" className="btn btn-primary">
            Ask document
          </button>
        </form>
        {docAnswer ? (
          <p className="mt-4 whitespace-pre-wrap rounded-xl bg-brand-50 p-4 text-sm leading-relaxed text-slate-700">
            {docAnswer}
          </p>
        ) : null}
      </section>
    </div>
  );
}

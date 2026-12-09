import { useCallback, useEffect, useState } from 'react';
import { CheckSquare, Plus, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const emptyForm = { title: '', description: '', companyId: '', assignedTo: '', dueAt: '' };

export default function TasksPage({ token }) {
  const [tasks, setTasks] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [taskResult, companyResult, assigneeResult] = await Promise.all([
        apiRequest('/tasks?limit=100', { token }),
        apiRequest('/companies?limit=100', { token }),
        apiRequest('/tasks/assignees', { token })
      ]);
      setTasks(taskResult.data || []);
      setCompanies(companyResult.data || []);
      setAssignees(assigneeResult.data || []);
      setForm((current) => ({
        ...current,
        companyId: current.companyId || companyResult.data?.[0]?._id || '',
        assignedTo: current.assignedTo || assigneeResult.data?.[0]?._id || ''
      }));
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        dueAt: new Date(form.dueAt).toISOString(),
        ...(form.companyId ? { companyId: form.companyId } : {}),
        ...(form.assignedTo ? { assignedTo: form.assignedTo } : {})
      };
      await apiRequest('/tasks', { token, method: 'POST', body: JSON.stringify(payload) });
      setForm((current) => ({ ...emptyForm, companyId: current.companyId, assignedTo: current.assignedTo }));
      setShowForm(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(id, status) {
    setError('');
    try {
      await apiRequest('/tasks/' + id, { token, method: 'PATCH', body: JSON.stringify({ status }) });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeAssignee(id, assignedTo) {
    setError('');
    try {
      await apiRequest('/tasks/' + id, { token, method: 'PATCH', body: JSON.stringify({ assignedTo }) });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const pending = tasks.filter((task) => task.displayStatus === 'Pending').length;
  const overdue = tasks.filter((task) => task.displayStatus === 'Overdue').length;
  const completed = tasks.filter((task) => task.displayStatus === 'Completed').length;

  return (
    <section className="data-page">
      <div className="page-heading">
        <div><span className="page-kicker">SALES PRODUCTIVITY</span><h2>Tasks</h2><p>Keep follow-ups clear, assigned and on schedule.</p></div>
        <button className="primary-action" onClick={() => setShowForm((value) => !value)}><Plus size={16} />New task</button>
      </div>

      <div className="task-summary">
        <div><span>Pending</span><strong>{pending}</strong></div>
        <div><span>Overdue</span><strong className="overdue-number">{overdue}</strong></div>
        <div><span>Completed</span><strong>{completed}</strong></div>
      </div>

      {showForm && (
        <form className="data-form" onSubmit={submit}>
          <div className="form-title">Create a follow-up task</div>
          <div className="form-grid">
            <label>Task title<input required minLength="2" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Call prospect about ERP demo" /></label>
            <label>Due date and time<input required type="datetime-local" value={form.dueAt} onChange={(event) => setForm({ ...form, dueAt: event.target.value })} /></label>
            <label>Related company<select value={form.companyId} onChange={(event) => setForm({ ...form, companyId: event.target.value })}><option value="">No company selected</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.name}</option>)}</select></label>
            <label>Assign to<select required value={form.assignedTo} onChange={(event) => setForm({ ...form, assignedTo: event.target.value })}><option value="">Select assignee</option>{assignees.map((assignee) => <option key={assignee._id} value={assignee._id}>{assignee.name} · {assignee.role}</option>)}</select></label>
            <label>Description<input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Notes for this follow-up" /></label>
          </div>
          <div className="form-actions"><button type="button" className="secondary-action" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-action" disabled={saving || !assignees.length}>{saving ? 'Saving…' : 'Create task'}</button></div>
        </form>
      )}

      {error && <div className="inline-error">{error}</div>}
      <div className="table-toolbar"><button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16} /></button><span className="record-count">{tasks.length} tasks</span></div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th>Task</th><th>Company</th><th>Due date</th><th>Assigned to</th><th>Status</th><th>Update</th></tr></thead>
          <tbody>
            {tasks.length === 0 ? <tr><td colSpan="6" className="table-empty"><CheckSquare size={22} /><strong>No tasks yet</strong><span>Create a follow-up task to keep your pipeline moving.</span></td></tr> :
              tasks.map((task) => (
                <tr key={task._id}>
                  <td><strong>{task.title}</strong><small>{task.description || 'No description'}</small></td>
                  <td>{task.companyId?.name || '—'}</td>
                  <td>{new Date(task.dueAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td><select className="stage-select" aria-label={'Assignee for ' + task.title} value={task.assignedTo?._id || ''} onChange={(event) => changeAssignee(task._id, event.target.value)}>{assignees.map((assignee) => <option key={assignee._id} value={assignee._id}>{assignee.name}</option>)}</select></td>
                  <td><span className={'task-status ' + task.displayStatus.toLowerCase().replace(' ', '-')}>{task.displayStatus}</span></td>
                  <td><select className="stage-select" value={task.status} onChange={(event) => changeStatus(task._id, event.target.value)}>{['Pending', 'In Progress', 'Completed'].map((status) => <option key={status}>{status}</option>)}</select></td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>
    </section>
  );
}

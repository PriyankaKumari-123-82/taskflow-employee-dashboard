import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const urgencyRank = { critical: 4, high: 3, medium: 2, low: 1 };

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);
  const [employee, setEmployee] = useState('All employees');
  const [status, setStatus] = useState('All statuses');
  const [page, setPage] = useState(() => window.location.hash.slice(1) || 'tasks');
  const [settings, setSettings] = useState({ email: true, urgent: true, daily: false, compact: false });

  const loadTasks = async () => {
    setLoading(true);
    setErrors([]);
    const sources = [['CRM', '/api/crm/tasks'], ['Helpdesk', '/api/helpdesk/tasks']];
    const results = await Promise.allSettled(sources.map(async ([name, url]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${name} tasks could not be loaded`);
      return response.json();
    }));
    const loaded = [];
    const failures = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') loaded.push(...result.value.tasks.map(task => ({ ...task, source: result.value.source })));
      else failures.push(result.reason.message || `${sources[index][0]} failed`);
    });
    setTasks(loaded);
    setErrors(failures);
    setLoading(false);
  };

  useEffect(() => {
    fetch('/api/auth/me').then(response => response.ok ? response.json() : Promise.reject()).then(data => setUser(data.user)).catch(() => setUser(null)).finally(() => setAuthLoading(false));
  }, []);
  useEffect(() => { if (user) loadTasks(); }, [user]);
  useEffect(() => {
    const onHashChange = () => setPage(window.location.hash.slice(1) || 'tasks');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const employees = [...new Set(tasks.map(task => task.employee))].sort();
  const filtered = useMemo(() => tasks
    .filter(task => employee === 'All employees' || task.employee === employee)
    .filter(task => status === 'All statuses' || task.status === status)
    .sort((a, b) => {
      if (a.status === 'Completed' && b.status !== 'Completed') return 1;
      if (b.status === 'Completed' && a.status !== 'Completed') return -1;
      const deadlineDiff = new Date(a.deadline) - new Date(b.deadline);
      return deadlineDiff !== 0 ? deadlineDiff : urgencyRank[b.urgency] - urgencyRank[a.urgency];
    }), [tasks, employee, status]);

  const open = tasks.filter(t => t.status !== 'Completed').length;
  const urgent = tasks.filter(t => ['critical', 'high'].includes(t.urgency) && t.status !== 'Completed').length;
  const dueToday = tasks.filter(t => new Date(t.deadline).toDateString() === new Date('2026-11-27').toDateString() && t.status !== 'Completed').length;

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setTasks([]);
    window.location.hash = '';
  };

  if (authLoading) return <div className="auth-state"><span className="spinner" />Checking your session…</div>;
  if (!user) return <Login onLogin={setUser} />;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">T</span><span>TaskFlow</span></div>
      <nav><a className={page === 'tasks' ? 'active' : ''} href="#tasks"><Icon name="grid" />My tasks</a><a className={page === 'team' ? 'active' : ''} href="#team"><Icon name="people" />Team</a><a className={page === 'reports' ? 'active' : ''} href="#reports"><Icon name="chart" />Reports</a></nav>
      <div className="sidebar-bottom"><a className={page === 'settings' ? 'active' : ''} href="#settings"><Icon name="gear" />Settings</a><div className="profile"><span className="avatar">{user.name.split(' ').map(n => n[0]).join('')}</span><span><strong>{user.name}</strong><small>{user.role}</small></span><button onClick={logout} title="Log out" aria-label="Log out">↪</button></div></div>
    </aside>

    <main>
      <header><div><p className="eyebrow">Friday, 27 November</p><h1>{page === 'tasks' ? 'Good morning, Alex' : page === 'team' ? 'Team overview' : page === 'reports' ? 'Reports' : 'Settings'}</h1><p className="subtitle">{page === 'tasks' ? 'Here’s what needs your attention today.' : page === 'team' ? 'See workload and progress across your team.' : page === 'reports' ? 'Track task volume and performance at a glance.' : 'Manage your dashboard preferences.'}</p></div><button className="icon-button" aria-label="Notifications">♧<span /></button></header>

      {page === 'tasks' && <><section className="metrics">
        <Metric label="Open tasks" value={open} note="Across all sources" icon="check" tone="violet" />
        <Metric label="Due today" value={dueToday} note="Time-sensitive" icon="clock" tone="amber" />
        <Metric label="High priority" value={urgent} note="Needs attention" icon="bolt" tone="red" />
      </section>

      <section className="task-section" id="tasks">
        <div className="section-title"><div><h2>My tasks</h2><p>Prioritized by deadline and urgency</p></div><div className="filters">
          <Select label="Employee" value={employee} onChange={setEmployee} options={['All employees', ...employees]} />
          <Select label="Status" value={status} onChange={setStatus} options={['All statuses', 'Open', 'In progress', 'Waiting', 'Completed']} />
        </div></div>

        {errors.length > 0 && <div className="error-banner"><span>!</span><div><strong>Some tasks are unavailable</strong><p>{errors.join('. ')}. Showing results from connected sources.</p></div><button onClick={loadTasks}>Retry</button></div>}

        <div className="table-wrap">
          {loading ? <div className="state"><span className="spinner" />Loading tasks…</div> : filtered.length === 0 ? <div className="state">No tasks match these filters.</div> : <table>
            <thead><tr><th>Task</th><th>Source</th><th>Assignee</th><th>Due</th><th>Priority</th><th>Status</th><th aria-label="Open" /></tr></thead>
            <tbody>{filtered.map(task => <TaskRow key={task.id} task={task} />)}</tbody>
          </table>}
        </div>
        <p className="result-count">Showing {filtered.length} of {tasks.length} tasks</p>
      </section></>}
      {page === 'team' && <TeamView tasks={tasks} loading={loading} />}
      {page === 'reports' && <ReportsView tasks={tasks} loading={loading} />}
      {page === 'settings' && <SettingsView settings={settings} setSettings={setSettings} />}
    </main>
  </div>;
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('alex@taskflow.dev');
  const [password, setPassword] = useState('Taskflow123!');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to sign in');
      onLogin(data.user);
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  return <main className="login-page"><section className="login-brand"><div className="brand"><span className="brand-mark">T</span><span>TaskFlow</span></div><div><span className="login-kicker">ONE VIEW. EVERY PRIORITY.</span><h1>Turn scattered tasks into focused work.</h1><p>Bring customer requests, support issues, and deadlines together in one clear workspace.</p></div><div className="login-quote"><span>“</span><p>TaskFlow helps our team see what matters and act before customers have to ask.</p><small>— Customer Success Team</small></div></section><section className="login-panel"><form onSubmit={submit}><div className="login-logo"><span className="brand-mark">T</span></div><h2>Welcome back</h2><p>Sign in to continue to your workspace.</p>{error && <div className="login-error" role="alert">{error}</div>}<label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></label><div className="login-options"><label><input type="checkbox" defaultChecked /> Remember me</label><span>Forgot password?</span></div><button className="login-button" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button><small className="demo-hint">Demo credentials are pre-filled</small></form></section></main>;
}

function TeamView({ tasks, loading }) {
  const people = [...new Set(tasks.map(t => t.employee))].map((name, index) => {
    const assigned = tasks.filter(t => t.employee === name);
    return { name, role: ['Customer Success', 'Account Manager', 'Support Specialist'][index] || 'Team member', assigned, open: assigned.filter(t => t.status !== 'Completed').length, urgent: assigned.filter(t => ['high', 'critical'].includes(t.urgency) && t.status !== 'Completed').length };
  });
  if (loading) return <div className="state"><span className="spinner" />Loading team…</div>;
  return <section className="view-card"><div className="view-heading"><div><h2>Team members</h2><p>Current task ownership and workload</p></div><span className="count-pill">{people.length} members</span></div><div className="team-grid">{people.map(person => {
    const completion = Math.round((person.assigned.filter(t => t.status === 'Completed').length / person.assigned.length) * 100) || 0;
    return <article className="person-card" key={person.name}><div className="person-head"><span className="person-avatar">{person.name.split(' ').map(n => n[0]).join('')}</span><div><strong>{person.name}</strong><small>{person.role}</small></div><span className="online-dot" /></div><div className="person-stats"><span><strong>{person.open}</strong><small>Open tasks</small></span><span><strong>{person.urgent}</strong><small>High priority</small></span></div><div className="progress-label"><span>Completion</span><strong>{completion}%</strong></div><div className="progress"><span style={{ width: `${completion}%` }} /></div><a href={`#tasks`} onClick={() => {}}>View assigned tasks <span>→</span></a></article>;
  })}</div></section>;
}

function ReportsView({ tasks, loading }) {
  if (loading) return <div className="state"><span className="spinner" />Loading reports…</div>;
  const statuses = ['Open', 'In progress', 'Waiting', 'Completed'].map(name => ({ name, value: tasks.filter(t => t.status === name).length }));
  const max = Math.max(...statuses.map(s => s.value), 1);
  const sources = ['CRM', 'Helpdesk'].map(name => ({ name, total: tasks.filter(t => t.source === name).length, complete: tasks.filter(t => t.source === name && t.status === 'Completed').length }));
  const completed = tasks.filter(t => t.status === 'Completed').length;
  return <section><div className="report-summary"><article><small>Total tasks</small><strong>{tasks.length}</strong><span>Across two sources</span></article><article><small>Completion rate</small><strong>{Math.round(completed / tasks.length * 100)}%</strong><span>{completed} tasks completed</span></article><article><small>Urgent workload</small><strong>{tasks.filter(t => ['high', 'critical'].includes(t.urgency) && t.status !== 'Completed').length}</strong><span>Requires attention</span></article></div><div className="report-grid"><article className="view-card"><div className="view-heading"><div><h2>Tasks by status</h2><p>Current distribution</p></div></div><div className="bar-chart">{statuses.map(item => <div className="bar-item" key={item.name}><span>{item.name}</span><div><i style={{ width: `${item.value / max * 100}%` }} /></div><strong>{item.value}</strong></div>)}</div></article><article className="view-card"><div className="view-heading"><div><h2>Source performance</h2><p>Completion by application</p></div></div><div className="source-report">{sources.map(source => <div key={source.name}><span className={`source-icon ${source.name.toLowerCase()}`}>{source.name[0]}</span><span><strong>{source.name}</strong><small>{source.total} total tasks</small></span><b>{Math.round(source.complete / source.total * 100)}%</b></div>)}</div></article></div></section>;
}

function SettingsView({ settings, setSettings }) {
  const toggle = key => setSettings(current => ({ ...current, [key]: !current[key] }));
  return <section className="settings-grid"><article className="view-card settings-card"><div className="view-heading"><div><h2>Notifications</h2><p>Choose how you want to be notified</p></div></div><SettingRow title="Email notifications" text="Receive updates when tasks are assigned" checked={settings.email} onChange={() => toggle('email')} /><SettingRow title="Urgent task alerts" text="Get notified about critical and high priority tasks" checked={settings.urgent} onChange={() => toggle('urgent')} /><SettingRow title="Daily summary" text="Receive a daily task overview each morning" checked={settings.daily} onChange={() => toggle('daily')} /></article><article className="view-card settings-card"><div className="view-heading"><div><h2>Display</h2><p>Customize your dashboard experience</p></div></div><SettingRow title="Compact task view" text="Show more tasks with reduced spacing" checked={settings.compact} onChange={() => toggle('compact')} /><label className="setting-select"><span><strong>Default page</strong><small>Page shown when you sign in</small></span><select defaultValue="My tasks"><option>My tasks</option><option>Team</option><option>Reports</option></select></label></article></section>;
}

function SettingRow({ title, text, checked, onChange }) { return <label className="setting-row"><span><strong>{title}</strong><small>{text}</small></span><input type="checkbox" checked={checked} onChange={onChange} /><i /></label>; }

function TaskRow({ task }) {
  const date = new Date(task.deadline);
  const today = new Date('2026-11-27T12:00:00+05:30');
  const tomorrow = new Date('2026-11-28T12:00:00+05:30');
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const day = sameDay(date, today) ? 'Today' : sameDay(date, tomorrow) ? 'Tomorrow' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const dueTone = date < today && task.status !== 'Completed' ? 'overdue' : sameDay(date, today) ? 'today' : '';
  return <tr className={task.status === 'Completed' ? 'completed' : ''}>
    <td><div className="task-name"><span className={`source-icon ${task.source.toLowerCase()}`}>{task.source === 'CRM' ? 'C' : 'H'}</span><span><a href={task.url} target="_blank" rel="noreferrer">{task.title}</a><small>{task.customer} · {task.id}</small></span></div></td>
    <td><span className="source-label">{task.source}</span></td>
    <td><div className="assignee"><span className="mini-avatar">{task.employee.split(' ').map(n => n[0]).join('')}</span>{task.employee}</div></td>
    <td><div className={`due ${dueTone}`}><strong>{day}</strong><small>{date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</small></div></td>
    <td><span className={`priority ${task.urgency}`}>{task.urgency}</span></td>
    <td><span className={`status ${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span></td>
    <td><a className="open-link" href={task.url} target="_blank" rel="noreferrer" aria-label={`Open ${task.title}`}>↗</a></td>
  </tr>;
}

function Metric({ label, value, note, icon, tone }) { return <article className="metric"><span className={`metric-icon ${tone}`}><Icon name={icon} /></span><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div></article>; }
function Select({ label, value, onChange, options }) { return <label className="select"><span className="sr-only">{label}</span><select value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o}>{o}</option>)}</select></label>; }
function Icon({ name }) { const icons = { grid: '▦', people: '♙', chart: '⌁', gear: '⚙', check: '✓', clock: '◷', bolt: 'ϟ' }; return <span className="icon">{icons[name]}</span>; }

createRoot(document.getElementById('root')).render(<App />);

import { useEffect, useState } from 'react';

const session = () => JSON.parse(localStorage.getItem('session') || 'null');
async function api(path, method = 'GET', body) {
  const res = await fetch('http://localhost:5000/api' + path, {
    method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session()?.token}` }
  });
  const data = await res.json();
  if (res.status === 401 && path !== '/login') { localStorage.clear(); location.reload(); }
  if (!res.ok) throw new Error(data.message);
  return data;
}
const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const day = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Load a list, run an action, reload
function useList(path) {
  const [list, setList] = useState([]);
  const [error, setError] = useState('');
  const load = () => api(path).then(setList).catch(e => setError(e.message));
  useEffect(() => { load(); }, [path]);
  const run = async action => {
    try { setError(''); await action(); await load(); return true; }
    catch (e) { setError(e.message); return false; }
  };
  return [list, run, error && <p className="error" role="alert">{error}</p>];
}

function Login({ onLogin }) {
  const [error, setError] = useState('');
  const submit = async e => {
    try { onLogin(await api('/login', 'POST', values(e))); }
    catch (err) { setError(err.message); }
  };
  return (
    <form className="login" onSubmit={submit}>
      <h1>Leave desk</h1>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required /></label>
      {error && <p className="error">{error}</p>}
      <button>Log in</button>
    </form>
  );
}

function LeaveTable({ leaves, decide }) {
  if (!leaves.length) return <p>No leave requests yet.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr>{decide && <th>Name</th>}<th>Type</th><th>Dates</th><th>Reason</th><th>Status</th></tr></thead>
      <tbody>{leaves.map(l => (
        <tr key={l._id}>
          {decide && <td>{l.employee.name}</td>}
          <td>{l.type}</td><td>{day(l.from)} to {day(l.to)}</td><td>{l.reason}</td>
          <td><span className={l.status}>{l.status}</span>
            {decide && l.status === 'Pending' && <div>
              <button onClick={() => decide(l._id, 'Approved')}>Approve</button>
              <button className="plain" onClick={() => decide(l._id, 'Rejected')}>Reject</button>
            </div>}
          </td>
        </tr>))}</tbody>
    </table></div>
  );
}

function MyLeaves() {
  const [leaves, run, error] = useList('/leaves/mine');
  const submit = async e => {
    const data = values(e), form = e.target;
    if (await run(() => api('/leaves', 'POST', data))) form.reset();
  };
  return <section>
    <h2>Apply for leave</h2>
    <form className="row" onSubmit={submit}>
      <label>Type<select name="type"><option>Casual</option><option>Sick</option><option>Earned</option></select></label>
      <label>From<input name="from" type="date" required /></label>
      <label>To<input name="to" type="date" required /></label>
      <label>Reason<input name="reason" maxLength="300" required /></label>
      <button>Apply</button>
    </form>
    {error}
    <h2>My requests</h2>
    <LeaveTable leaves={leaves} />
  </section>;
}

function TeamLeaves() {
  const [leaves, run, error] = useList('/leaves/team');
  return <section><h2>Requests to review</h2>{error}
    <LeaveTable leaves={leaves} decide={(id, status) => run(() => api('/leaves/' + id, 'PATCH', { status }))} />
  </section>;
}

function Users() {
  const [users, run, error] = useList('/users');
  const managers = users.filter(u => u.role === 'manager' && u.active);
  const roles = ['employee', 'manager', 'admin'].map(r => <option key={r}>{r}</option>);
  const options = <><option value="">No manager</option>{managers.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}</>;
  const update = (id, body) => run(() => api('/users/' + id, 'PATCH', body));
  const add = async e => {
    const data = values(e), form = e.target;
    if (await run(() => api('/users', 'POST', data))) form.reset();
  };
  return <section>
    <h2>Add user</h2>
    <form className="row" onSubmit={add}>
      <label>Name<input name="name" required /></label>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" minLength="8" required /></label>
      <label>Role<select name="role">{roles}</select></label>
      <label>Manager<select name="manager">{options}</select></label>
      <button>Add user</button>
    </form>
    {error}
    <h2>Users</h2>
    <div className="scroll"><table>
      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Manager</th><th>Access</th></tr></thead>
      <tbody>{users.map(u => <tr key={u._id}>
        <td>{u.name}</td><td>{u.email}</td>
        <td><select aria-label="Role" value={u.role} onChange={e => update(u._id, { role: e.target.value })}>{roles}</select></td>
        <td><select aria-label="Manager" value={u.manager || ''} onChange={e => update(u._id, { manager: e.target.value })}>{options}</select></td>
        <td><button className="plain" onClick={() => update(u._id, { active: !u.active })}>{u.active ? 'Deactivate' : 'Activate'}</button></td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}

const pages = {
  employee: { 'My leave': MyLeaves },
  manager: { 'Team requests': TeamLeaves, 'My leave': MyLeaves },
  admin: { Users, 'Requests': TeamLeaves }
};

export default function App() {
  const [auth, setAuth] = useState(session);
  const [tab, setTab] = useState('');
  if (!auth) return <Login onLogin={s => { localStorage.setItem('session', JSON.stringify(s)); setAuth(s); }} />;
  const tabs = pages[auth.user.role];
  const current = tabs[tab] ? tab : Object.keys(tabs)[0];
  const Page = tabs[current];
  return <main>
    <header>
      <h1>Leave desk</h1>
      <span>{auth.user.name}, {auth.user.role}</span>
      <button className="plain" onClick={() => { localStorage.clear(); setAuth(null); setTab(''); }}>Log out</button>
    </header>
    <nav>{Object.keys(tabs).map(t => <button key={t} className={t === current ? '' : 'plain'} onClick={() => setTab(t)}>{t}</button>)}</nav>
    <Page />
  </main>;
}

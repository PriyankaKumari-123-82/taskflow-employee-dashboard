import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const app = express();
const port = process.env.PORT || 3000;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.use(express.json());

const passwordSalt = 'taskflow-demo-salt';
const demoUser = {
  id: 'usr_1',
  name: 'Alex Morgan',
  email: 'alex@taskflow.dev',
  role: 'Customer Success',
  passwordHash: scryptSync('Taskflow123!', passwordSalt, 64),
};
const sessions = new Map();

function cookieValue(req, name) {
  return req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(`${name}=`))?.slice(name.length + 1);
}

function requireAuth(req, res, next) {
  const token = cookieValue(req, 'taskflow_session');
  const session = token && sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ message: 'Authentication required' });
  }
  req.user = demoUser;
  next();
}

const publicUser = ({ passwordHash, ...user }) => user;

app.post('/api/auth/login', (req, res) => {
  const { email = '', password = '' } = req.body || {};
  const suppliedHash = scryptSync(password, passwordSalt, 64);
  const validPassword = timingSafeEqual(suppliedHash, demoUser.passwordHash);
  if (email.toLowerCase() !== demoUser.email || !validPassword) return res.status(401).json({ message: 'Invalid email or password' });
  const token = randomBytes(32).toString('hex');
  sessions.set(token, { userId: demoUser.id, expiresAt: Date.now() + 8 * 60 * 60 * 1000 });
  res.setHeader('Set-Cookie', `taskflow_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  res.json({ user: publicUser(demoUser) });
});

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
app.post('/api/auth/logout', requireAuth, (req, res) => {
  sessions.delete(cookieValue(req, 'taskflow_session'));
  res.setHeader('Set-Cookie', 'taskflow_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  res.status(204).end();
});

const crmTasks = [
  { id: 'CRM-1842', title: 'Prepare renewal proposal', customer: 'Northstar Labs', employee: 'Maya Chen', status: 'In progress', urgency: 'high', deadline: '2026-11-27T18:00:00+05:30', url: 'https://example.com/crm/deals/1842' },
  { id: 'CRM-1819', title: 'Follow up on enterprise demo', customer: 'Acme Systems', employee: 'Alex Morgan', status: 'Open', urgency: 'medium', deadline: '2026-11-28T16:00:00+05:30', url: 'https://example.com/crm/deals/1819' },
  { id: 'CRM-1776', title: 'Update opportunity forecast', customer: 'Brightline Co.', employee: 'Maya Chen', status: 'Open', urgency: 'low', deadline: '2026-12-02T12:00:00+05:30', url: 'https://example.com/crm/deals/1776' },
  { id: 'CRM-1704', title: 'Send onboarding documents', customer: 'Vertex Health', employee: 'Priya Shah', status: 'Completed', urgency: 'medium', deadline: '2026-11-26T17:00:00+05:30', url: 'https://example.com/crm/deals/1704' },
];

const helpdeskTasks = [
  { id: 'HD-4921', title: 'Production login failures', customer: 'Orbit Finance', employee: 'Alex Morgan', status: 'Open', urgency: 'critical', deadline: '2026-11-27T13:30:00+05:30', url: 'https://example.com/helpdesk/tickets/4921' },
  { id: 'HD-4898', title: 'Data export timing out', customer: 'Northstar Labs', employee: 'Priya Shah', status: 'In progress', urgency: 'high', deadline: '2026-11-28T10:00:00+05:30', url: 'https://example.com/helpdesk/tickets/4898' },
  { id: 'HD-4873', title: 'Configure SSO permissions', customer: 'Brightline Co.', employee: 'Maya Chen', status: 'Waiting', urgency: 'medium', deadline: '2026-11-30T17:00:00+05:30', url: 'https://example.com/helpdesk/tickets/4873' },
  { id: 'HD-4811', title: 'Correct invoice contact', customer: 'Acme Systems', employee: 'Alex Morgan', status: 'Completed', urgency: 'low', deadline: '2026-11-25T15:00:00+05:30', url: 'https://example.com/helpdesk/tickets/4811' },
];

const respond = (source, tasks) => (req, res) => {
  if (req.query.fail === 'true') return res.status(503).json({ message: `${source} is temporarily unavailable` });
  setTimeout(() => res.json({ source, tasks }), 220);
};

app.get('/api/crm/tasks', requireAuth, respond('CRM', crmTasks));
app.get('/api/helpdesk/tasks', requireAuth, respond('Helpdesk', helpdeskTasks));

app.use(express.static(path.join(root, 'dist')));
app.get('*splat', (req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));

app.listen(port, () => console.log(`TaskFlow server running on http://localhost:${port}`));

import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Leave } from './models.js';

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');
const app = express();
app.use(cors({ origin: 'http://localhost:5173' }), express.json());
const fail = (res, code, message) => res.status(code).json({ message });

// Authentication: reload the user so role changes and deactivation apply at once
async function auth(req, res, next) {
  try {
    const { id } = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
    req.user = await User.findById(id);
  } catch { return fail(res, 401, 'Please log in again'); }
  if (!req.user?.active) return fail(res, 401, 'Account is not active');
  next();
}
// Authorization (RBAC)
const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : fail(res, 403, 'You do not have access');

app.post('/api/login', async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() }).select('+password');
  if (!user?.active || !await bcrypt.compare(String(req.body.password), user.password))
    return fail(res, 401, 'Wrong email or password');
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { name: user.name, role: user.role } });
});

app.get('/api/leaves/mine', auth, allow('employee', 'manager'), async (req, res) =>
  res.json(await Leave.find({ employee: req.user._id }).sort('-createdAt')));

app.post('/api/leaves', auth, allow('employee', 'manager'), async (req, res) => {
  const { type, from, to, reason } = req.body;
  if (!from || !to || new Date(to) < new Date(from)) return fail(res, 400, 'Check the dates');
  const clash = await Leave.exists({ employee: req.user._id, status: { $ne: 'Rejected' },
    from: { $lte: to }, to: { $gte: from } });
  if (clash) return fail(res, 400, 'You already have leave on these dates');
  res.status(201).json(await Leave.create({ employee: req.user._id, type, from, to, reason }));
});

// Managers handle their own team; admin handles people with no manager
const teamIds = user => User.find({
  manager: user.role === 'admin' ? null : user._id, _id: { $ne: user._id }
}).distinct('_id');

app.get('/api/leaves/team', auth, allow('manager', 'admin'), async (req, res) =>
  res.json(await Leave.find({ employee: { $in: await teamIds(req.user) } })
    .populate('employee', 'name').sort('-createdAt')));

app.patch('/api/leaves/:id', auth, allow('manager', 'admin'), async (req, res) => {
  const { status } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) return fail(res, 400, 'Invalid status');
  const leave = await Leave.findOneAndUpdate(
    { _id: req.params.id, status: 'Pending', employee: { $in: await teamIds(req.user) } },
    { status, decidedBy: req.user._id }, { new: true });
  leave ? res.json(leave) : fail(res, 404, 'No pending request found');
});

app.get('/api/users', auth, allow('admin'), async (req, res) =>
  res.json(await User.find().sort('name')));

app.post('/api/users', auth, allow('admin'), async (req, res) => {
  const { name, email, password, role, manager } = req.body;
  if (!password || password.length < 8) return fail(res, 400, 'Password needs 8+ characters');
  if (manager && !await User.exists({ _id: manager, role: 'manager', active: true }))
    return fail(res, 400, 'Invalid manager');
  await User.create({ name, email, role, manager: manager || null,
    password: await bcrypt.hash(password, 10) });
  res.status(201).json({ ok: true });
});

app.patch('/api/users/:id', auth, allow('admin'), async (req, res) => {
  if (req.params.id === req.user.id) return fail(res, 400, 'You cannot change your own account');
  const user = await User.findById(req.params.id);
  if (!user) return fail(res, 404, 'User not found');
  const { role, active, manager } = req.body;
  if (manager && (manager === user.id || !await User.exists({ _id: manager, role: 'manager', active: true })))
    return fail(res, 400, 'Invalid manager');
  if (role !== undefined) user.role = role;
  if (active !== undefined) user.active = active;
  if (manager !== undefined) user.manager = manager || null;
  await user.save();
  if (user.role !== 'manager' || !user.active)
    await User.updateMany({ manager: user._id }, { manager: null });
  res.json(user);
});

app.use((err, req, res, next) =>
  fail(res, 400, err.code === 11000 ? 'Email already exists' : 'Invalid request'));

await mongoose.connect(process.env.MONGO_URI);
app.listen(5000, () => console.log('API on http://localhost:5000'));

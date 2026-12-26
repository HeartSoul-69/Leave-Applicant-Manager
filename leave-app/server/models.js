import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['employee', 'manager', 'admin'], default: 'employee' },
  manager: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  active: { type: Boolean, default: true }
}));

export const Leave = model('Leave', new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['Casual', 'Sick', 'Earned'], required: true },
  from: { type: Date, required: true },
  to: { type: Date, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 300 },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  decidedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true }));

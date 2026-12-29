import mongoose from 'mongoose';

const adminAuthSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'primary' },
    username: { type: String, required: true, trim: true, minlength: 3, maxlength: 50 },
    passwordSalt: { type: String, required: true },
    passwordHash: { type: String, required: true },
    sessionSecret: { type: String, required: true },
    tokenVersion: { type: Number, required: true, default: 1 },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    versionKey: false,
    collection: 'adminauths',
  },
);

export const AdminAuth = mongoose.models.AdminAuth || mongoose.model('AdminAuth', adminAuthSchema);


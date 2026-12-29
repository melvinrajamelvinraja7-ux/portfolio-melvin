import mongoose from 'mongoose';

const portfolioContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'main' },
    profile: { type: mongoose.Schema.Types.Mixed, default: null },
    about: { type: mongoose.Schema.Types.Mixed, default: null },
    skills: { type: mongoose.Schema.Types.Mixed, default: null },
    projects: { type: mongoose.Schema.Types.Mixed, default: null },
    settings: { type: mongoose.Schema.Types.Mixed, default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    versionKey: false,
    collection: 'portfoliocontents',
  },
);

export const PortfolioContent = mongoose.models.PortfolioContent || mongoose.model('PortfolioContent', portfolioContentSchema);


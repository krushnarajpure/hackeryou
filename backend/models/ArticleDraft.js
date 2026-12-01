const mongoose = require('mongoose');

const articleDraftSchema = new mongoose.Schema({
  articleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Article', required: true, unique: true },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  version: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['draft', 'scheduled', 'publishing', 'published'], default: 'draft', index: true },
  scheduledAt: { type: Date, default: null },
  savedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  savedAt: { type: Date, default: Date.now },
  publishedAt: { type: Date, default: null }
}, { timestamps: true });

articleDraftSchema.index({ articleId: 1, version: -1 });
module.exports = mongoose.model('ArticleDraft', articleDraftSchema);

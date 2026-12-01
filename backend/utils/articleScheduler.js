const Article = require('../models/Article');
const ArticleDraft = require('../models/ArticleDraft');
const Revision = require('../models/Revision');
const AuditLog = require('../models/AuditLog');

async function publishDueArticles(now = new Date()) {
  const dueArticles = await Article.find({
    isPublished: false,
    archivedAt: null,
    scheduledAt: { $lte: now }
  }).select('_id title scheduledAt').limit(50).lean();

  for (const due of dueArticles) {
    const article = await Article.findOneAndUpdate({
      _id: due._id,
      isPublished: false,
      archivedAt: null,
      scheduledAt: { $lte: now }
    }, {
      $set: { isPublished: true, publicationDate: due.scheduledAt },
      $unset: { scheduledAt: '' }
    }, { new: true, runValidators: true });
    if (!article) continue;
    await Revision.create({
      entityType: 'article',
      entityId: article._id,
      action: 'scheduled-publish',
      summary: `Scheduled article "${article.title}" published`,
      oldValue: { isPublished: false, scheduledAt: due.scheduledAt },
      newValue: { isPublished: true, publicationDate: article.publicationDate }
    });
    await AuditLog.create({
      source: 'system',
      action: 'article.scheduled_publish',
      entityType: 'article',
      entityId: String(article._id),
      summary: `Scheduled article "${article.title}" published`
    });
  }

  const dueDrafts = await ArticleDraft.find({
    status: { $in: ['scheduled', 'publishing'] },
    scheduledAt: { $lte: now }
  }).limit(50);
  let publishedDrafts = 0;
  for (const draft of dueDrafts) {
    const claimed = draft.status === 'publishing'
      ? draft
      : await ArticleDraft.findOneAndUpdate(
        { _id: draft._id, status: 'scheduled', scheduledAt: { $lte: now } },
        { $set: { status: 'publishing' } },
        { new: true }
      );
    if (!claimed) continue;

    try {
      const data = { ...claimed.data, isPublished: true, scheduledAt: null, publicationDate: claimed.scheduledAt || now };
      const article = await Article.findOneAndUpdate(
        { _id: claimed.articleId, archivedAt: null },
        { $set: data },
        { new: true, runValidators: true }
      );
      if (!article) {
        await ArticleDraft.updateOne({ _id: claimed._id, status: 'publishing' }, { $set: { status: 'scheduled' } });
        continue;
      }
      const publishedDraft = await ArticleDraft.findOneAndUpdate(
        { _id: claimed._id, status: 'publishing' },
        {
          $set: { data, status: 'published', publishedAt: now, savedAt: now },
          $inc: { version: 1 }
        },
        { new: true }
      );
      if (!publishedDraft) continue;
      await Revision.create({
        entityType: 'article',
        entityId: article._id,
        action: 'scheduled-publish',
        summary: `Scheduled article "${article.title}" published`,
        versionNumber: publishedDraft.version,
        status: 'published',
        oldValue: claimed.data,
        newValue: data
      });
      await AuditLog.create({
        source: 'system',
        action: 'article.scheduled_publish',
        entityType: 'article',
        entityId: String(article._id),
        summary: `Scheduled article "${article.title}" published`
      });
      publishedDrafts += 1;
    } catch (error) {
      await ArticleDraft.updateOne({ _id: claimed._id, status: 'publishing' }, { $set: { status: 'scheduled' } });
      throw error;
    }
  }
  return dueArticles.length + publishedDrafts;
}

module.exports = { publishDueArticles };

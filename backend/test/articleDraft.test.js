const assert = require('node:assert/strict');
const { test } = require('node:test');
const Article = require('../models/Article');
const ArticleDraft = require('../models/ArticleDraft');
const ArticleAnalytics = require('../models/ArticleAnalytics');
const ArticleVisitor = require('../models/ArticleVisitor');
const Revision = require('../models/Revision');
const AuditLog = require('../models/AuditLog');
const { createArticleDraft, saveArticleDraft, publishArticleDraft, restoreArticleRevisionAsDraft } = require('../controllers/articleController');
const { publishDueArticles } = require('../utils/articleScheduler');

const makeArticle = (overrides = {}) => ({
  _id: '0123456789abcdef01234567',
  title: 'Published title',
  slug: 'published-title',
  content: '<p>Published content</p>',
  category: 'Entrepreneurship',
  isPublished: true,
  archivedAt: null,
  publicationDate: new Date('2025-01-01T00:00:00.000Z'),
  authorName: 'मराठी उद्योजक',
  toObject() {
    return { ...this };
  },
  ...overrides
});

function mockAnalytics() {
  const originals = {
    analyticsFind: ArticleAnalytics.find,
    visitorAggregate: ArticleVisitor.aggregate
  };
  ArticleAnalytics.find = () => ({ select() { return this; }, lean: async () => [] });
  ArticleVisitor.aggregate = async () => [];
  return () => {
    ArticleAnalytics.find = originals.analyticsFind;
    ArticleVisitor.aggregate = originals.visitorAggregate;
  };
}

test('creating a new article draft stores it unpublished until a later publish action', async () => {
  const originals = {
    articleExists: Article.exists,
    articleCreate: Article.create,
    draftFindOneAndUpdate: ArticleDraft.findOneAndUpdate,
    revisionCreate: Revision.create,
    revisionCountDocuments: Revision.countDocuments,
    auditCreate: AuditLog.create
  };
  const restoreAnalytics = mockAnalytics();
  let createdArticle;
  let savedDraft;
  Article.exists = async () => false;
  Article.create = async (data) => {
    createdArticle = makeArticle(data);
    return createdArticle;
  };
  ArticleDraft.findOneAndUpdate = async (_filter, update) => {
    savedDraft = { ...update.$set };
    return { ...savedDraft, version: update.$set.version };
  };
  Revision.create = async () => ({});
  Revision.countDocuments = async () => 0;
  AuditLog.create = async () => ({});
  const response = {
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; }
  };

  try {
    await createArticleDraft({
      body: { title: 'Private new article', content: '<p>Draft content</p>', category: 'Entrepreneurship' },
      user: { _id: 'admin-id' }
    }, response);
  } finally {
    Article.exists = originals.articleExists;
    Article.create = originals.articleCreate;
    ArticleDraft.findOneAndUpdate = originals.draftFindOneAndUpdate;
    Revision.create = originals.revisionCreate;
    Revision.countDocuments = originals.revisionCountDocuments;
    AuditLog.create = originals.auditCreate;
    restoreAnalytics();
  }

  assert.equal(response.statusCode, 201);
  assert.equal(createdArticle.isPublished, false);
  assert.equal(createdArticle.publicationDate, null);
  assert.equal(response.payload.article.content, '<p>Draft content</p>');
  assert.equal(response.payload.draft.status, 'draft');
  assert.equal(savedDraft.data.content, '<p>Draft content</p>');
});

test('saving an article draft never changes the currently published article', async () => {
  const originals = {
    articleFindById: Article.findById,
    articleFindByIdAndUpdate: Article.findByIdAndUpdate,
    articleExists: Article.exists,
    draftFindOne: ArticleDraft.findOne,
    draftFindOneAndUpdate: ArticleDraft.findOneAndUpdate,
    revisionCreate: Revision.create,
    revisionCountDocuments: Revision.countDocuments,
    auditCreate: AuditLog.create
  };
  const restoreAnalytics = mockAnalytics();
  const publishedArticle = makeArticle();
  const currentDraft = {
    _id: 'abcdefabcdefabcdefabcdef',
    articleId: publishedArticle._id,
    version: 4,
    status: 'draft',
    data: { title: 'Earlier draft', slug: publishedArticle.slug, content: '<p>Earlier draft content</p>', category: 'Entrepreneurship' }
  };
  let draftUpdate;
  let revision;
  Article.findById = async () => publishedArticle;
  Article.findByIdAndUpdate = async () => {
    throw new Error('Saving a draft must not write to the published Article');
  };
  Article.exists = async () => false;
  ArticleDraft.findOne = async () => currentDraft;
  ArticleDraft.findOneAndUpdate = async (filter, update) => {
    draftUpdate = { filter, update };
    return { ...currentDraft, ...update.$set };
  };
  Revision.create = async (entry) => { revision = entry; };
  Revision.countDocuments = async () => 8;
  AuditLog.create = async () => ({});
  const response = { json(payload) { this.payload = payload; } };

  try {
    await saveArticleDraft({
      params: { id: publishedArticle._id },
      body: { expectedVersion: 4, title: 'Unpublished edit', content: '<p>Private draft</p>' },
      user: { _id: 'admin-id' }
    }, response);
  } finally {
    Article.findById = originals.articleFindById;
    Article.findByIdAndUpdate = originals.articleFindByIdAndUpdate;
    Article.exists = originals.articleExists;
    ArticleDraft.findOne = originals.draftFindOne;
    ArticleDraft.findOneAndUpdate = originals.draftFindOneAndUpdate;
    Revision.create = originals.revisionCreate;
    Revision.countDocuments = originals.revisionCountDocuments;
    AuditLog.create = originals.auditCreate;
    restoreAnalytics();
  }

  assert.equal(publishedArticle.title, 'Published title');
  assert.equal(publishedArticle.content, '<p>Published content</p>');
  assert.equal(response.payload.article.content, '<p>Published content</p>');
  assert.equal(response.payload.draft.data.content, '<p>Private draft</p>');
  assert.equal(response.payload.draft.version, 5);
  assert.equal(draftUpdate.filter.version, 4);
  assert.equal(draftUpdate.update.$set.version, 5);
  assert.equal(revision.status, 'draft');
  assert.equal(revision.versionNumber, 9);
  assert.equal(revision.newValue.content, '<p>Private draft</p>');
});

test('publishing a saved draft atomically updates the public article and records a published revision', async () => {
  const originals = {
    articleFindById: Article.findById,
    articleFindByIdAndUpdate: Article.findByIdAndUpdate,
    articleExists: Article.exists,
    draftFindOne: ArticleDraft.findOne,
    draftFindOneAndUpdate: ArticleDraft.findOneAndUpdate,
    draftUpdateOne: ArticleDraft.updateOne,
    revisionCreate: Revision.create,
    revisionCountDocuments: Revision.countDocuments,
    auditCreate: AuditLog.create
  };
  const restoreAnalytics = mockAnalytics();
  const article = makeArticle();
  const draft = {
    _id: 'abcdefabcdefabcdefabcdef',
    articleId: article._id,
    version: 2,
    status: 'draft',
    data: {
      title: 'New published title',
      slug: article.slug,
      content: '<p>New published content</p>',
      category: 'Entrepreneurship',
      isPublished: true
    }
  };
  const updates = [];
  const revisions = [];
  let publishedArticle;
  Article.findById = async () => article;
  Article.findByIdAndUpdate = async (_id, update) => {
    updates.push(update);
    publishedArticle = makeArticle({ ...update.$set });
    return publishedArticle;
  };
  Article.exists = async () => false;
  ArticleDraft.findOne = async () => draft;
  ArticleDraft.findOneAndUpdate = async (_filter, update) => {
    if (update.$set.status === 'publishing') return { ...draft, status: 'publishing' };
    return { ...draft, ...update.$set };
  };
  ArticleDraft.updateOne = async () => ({ modifiedCount: 1 });
  Revision.create = async (entry) => { revisions.push(entry); };
  Revision.countDocuments = async () => 2;
  AuditLog.create = async () => ({});
  const response = { json(payload) { this.payload = payload; } };

  try {
    await publishArticleDraft({
      params: { id: article._id },
      body: { expectedVersion: 2 },
      user: { _id: 'admin-id' }
    }, response);
  } finally {
    Article.findById = originals.articleFindById;
    Article.findByIdAndUpdate = originals.articleFindByIdAndUpdate;
    Article.exists = originals.articleExists;
    ArticleDraft.findOne = originals.draftFindOne;
    ArticleDraft.findOneAndUpdate = originals.draftFindOneAndUpdate;
    ArticleDraft.updateOne = originals.draftUpdateOne;
    Revision.create = originals.revisionCreate;
    Revision.countDocuments = originals.revisionCountDocuments;
    AuditLog.create = originals.auditCreate;
    restoreAnalytics();
  }

  assert.equal(updates.length, 1);
  assert.equal(publishedArticle.title, 'New published title');
  assert.equal(publishedArticle.content, '<p>New published content</p>');
  assert.equal(publishedArticle.isPublished, true);
  assert.equal(response.payload.draft.status, 'published');
  assert.equal(response.payload.draft.version, 3);
  assert.equal(revisions.at(-1).status, 'published');
  assert.equal(revisions.at(-1).versionNumber, 3);
});

test('scheduled draft publication promotes its saved content and marks its revision published', async () => {
  const originals = {
    articleFind: Article.find,
    articleFindOneAndUpdate: Article.findOneAndUpdate,
    draftFind: ArticleDraft.find,
    draftFindOneAndUpdate: ArticleDraft.findOneAndUpdate,
    draftUpdateOne: ArticleDraft.updateOne,
    revisionCreate: Revision.create,
    revisionCountDocuments: Revision.countDocuments,
    auditCreate: AuditLog.create
  };
  const now = new Date('2026-03-10T12:00:00.000Z');
  const scheduledAt = new Date('2026-03-10T11:00:00.000Z');
  const scheduledDraft = {
    _id: 'abcdefabcdefabcdefabcdef',
    articleId: '0123456789abcdef01234567',
    version: 3,
    status: 'scheduled',
    scheduledAt,
    data: { title: 'Scheduled update', slug: 'scheduled-update', content: '<p>Draft content</p>' }
  };
  const draftWrites = [];
  const articleWrites = [];
  const revisions = [];
  Article.find = () => ({
    select() { return this; },
    limit() { return this; },
    lean: async () => []
  });
  Article.findOneAndUpdate = async (filter, update) => {
    articleWrites.push({ filter, update });
    return { _id: scheduledDraft.articleId, title: 'Scheduled update', publicationDate: scheduledAt };
  };
  ArticleDraft.find = () => ({ limit: async () => [scheduledDraft] });
  ArticleDraft.findOneAndUpdate = async (_filter, update) => {
    draftWrites.push(update);
    if (update.$set.status === 'publishing') return { ...scheduledDraft, status: 'publishing' };
    return { ...scheduledDraft, ...update.$set, version: 4 };
  };
  ArticleDraft.updateOne = async () => ({ modifiedCount: 1 });
  Revision.create = async (entry) => { revisions.push(entry); };
  Revision.countDocuments = async () => 3;
  AuditLog.create = async () => ({});

  try {
    const count = await publishDueArticles(now);
    assert.equal(count, 1);
  } finally {
    Article.find = originals.articleFind;
    Article.findOneAndUpdate = originals.articleFindOneAndUpdate;
    ArticleDraft.find = originals.draftFind;
    ArticleDraft.findOneAndUpdate = originals.draftFindOneAndUpdate;
    ArticleDraft.updateOne = originals.draftUpdateOne;
    Revision.create = originals.revisionCreate;
    Revision.countDocuments = originals.revisionCountDocuments;
    AuditLog.create = originals.auditCreate;
  }

  assert.equal(articleWrites.length, 1);
  assert.equal(articleWrites[0].update.$set.content, '<p>Draft content</p>');
  assert.equal(articleWrites[0].update.$set.isPublished, true);
  assert.equal(articleWrites[0].update.$set.scheduledAt, null);
  assert.equal(draftWrites.at(-1).$set.status, 'published');
  assert.equal(revisions[0].versionNumber, 4);
  assert.equal(revisions[0].status, 'published');
});

test('restoring an earlier revision creates a private draft without changing the live article', async () => {
  const originals = {
    articleFindById: Article.findById,
    articleFindByIdAndUpdate: Article.findByIdAndUpdate,
    articleExists: Article.exists,
    draftFindOne: ArticleDraft.findOne,
    draftFindOneAndUpdate: ArticleDraft.findOneAndUpdate,
    revisionFindOne: Revision.findOne,
    revisionCreate: Revision.create,
    revisionCountDocuments: Revision.countDocuments,
    auditCreate: AuditLog.create
  };
  const restoreAnalytics = mockAnalytics();
  const article = makeArticle();
  const currentDraft = {
    _id: 'abcdefabcdefabcdefabcdef',
    articleId: article._id,
    version: 5,
    status: 'draft',
    data: { title: 'Current draft', slug: article.slug, content: '<p>Current private draft</p>' }
  };
  const previous = {
    _id: 'fedcbafedcbafedcbafedcba',
    versionNumber: 2,
    newValue: { title: 'Restored title', slug: article.slug, content: '<p>Restored content</p>' }
  };
  let savedRevision;
  Article.findById = async () => article;
  Article.findByIdAndUpdate = async () => {
    throw new Error('Restoring a revision must not update the published Article');
  };
  Article.exists = async () => false;
  ArticleDraft.findOne = async () => currentDraft;
  ArticleDraft.findOneAndUpdate = async (_filter, update) => ({ ...currentDraft, ...update.$set });
  Revision.findOne = () => ({ lean: async () => previous });
  Revision.create = async (entry) => { savedRevision = entry; };
  Revision.countDocuments = async () => 5;
  AuditLog.create = async () => ({});
  const response = { json(payload) { this.payload = payload; } };

  try {
    await restoreArticleRevisionAsDraft({
      params: { id: article._id, revisionId: previous._id },
      user: { _id: 'admin-id' }
    }, response);
  } finally {
    Article.findById = originals.articleFindById;
    Article.findByIdAndUpdate = originals.articleFindByIdAndUpdate;
    Article.exists = originals.articleExists;
    ArticleDraft.findOne = originals.draftFindOne;
    ArticleDraft.findOneAndUpdate = originals.draftFindOneAndUpdate;
    Revision.findOne = originals.revisionFindOne;
    Revision.create = originals.revisionCreate;
    Revision.countDocuments = originals.revisionCountDocuments;
    AuditLog.create = originals.auditCreate;
    restoreAnalytics();
  }

  assert.equal(response.payload.article.content, '<p>Published content</p>');
  assert.equal(response.payload.draft.data.content, '<p>Restored content</p>');
  assert.equal(response.payload.draft.status, 'draft');
  assert.equal(response.payload.draft.data.scheduledAt, null);
  assert.equal(savedRevision.action, 'revision-restore');
});

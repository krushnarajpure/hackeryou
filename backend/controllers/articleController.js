const Article = require('../models/Article');
const ArticleDraft = require('../models/ArticleDraft');
const Revision = require('../models/Revision');
const ArticleAnalytics = require('../models/ArticleAnalytics');
const ArticleVisitor = require('../models/ArticleVisitor');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { validationResult } = require('express-validator');
const slugify = require('../utils/slugify');
const escapeRegex = require('../utils/escapeRegex');
const { withArticleAnalytics } = require('../utils/articleAnalytics');
const writeAuditLog = require('../utils/writeAuditLog');
const { hasPermission } = require('../middleware/permissionMiddleware');
const referencePopularSlugs = [
  '101-low-budget-business-ideas-by-marathi-udyojak',
  'agarbatti-manufacturing-business-by-marathi-udyojak',
  'aloe-vera-farming-details',
  'how-to-start-t-shirt-printing-business',
  'the-story-of-ikea-by-marathi-udyojak'
];

const withoutPrivateComments = (article) => {
  const result = article?.toObject ? article.toObject() : { ...article };
  delete result.comments;
  return result;
};

const editableArticleFields = [
  'title', 'slug', 'subtitle', 'content', 'excerpt', 'category', 'subcategory', 'additionalCategories', 'authorName', 'sourceUrl', 'image',
  'featuredImage', 'images', 'seoTitle', 'seoDescription', 'sourceUrl', 'canonicalUrl',
  'imageAlt', 'imageCaption', 'focusKeyword', 'secondaryKeywords', 'ogImage', 'ogTitle', 'ogDescription',
  'robotsIndex', 'robotsFollow', 'tags', 'keywords', 'publicationDate', 'isPublished', 'scheduledAt'
];
const articleSnapshotFields = [...new Set([...editableArticleFields, 'readingTime'])];

const articleSnapshot = (article) => {
  const source = article?.toObject ? article.toObject() : article || {};
  return Object.fromEntries(articleSnapshotFields
    .filter((field) => source[field] !== undefined)
    .map((field) => [field, source[field]]));
};

const saveDraftVersion = async ({ article, data, userId, status = 'draft', action = 'draft-save', oldValue = null, scheduledAt = null, expectedVersion = 0 }) => {
  let savedDraft;
  try {
    savedDraft = await ArticleDraft.findOneAndUpdate(
      { articleId: article._id, version: expectedVersion },
      {
        $set: {
          data: articleSnapshot(data),
          status,
          scheduledAt,
          savedBy: userId,
          savedAt: new Date(),
          publishedAt: status === 'published' ? new Date() : null,
          version: expectedVersion + 1
        }
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: false }
    );
  } catch (error) {
    if (error.code === 11000) {
      throw Object.assign(new Error('This draft has changed elsewhere. Reload the article before saving again.'), { statusCode: 409 });
    }
    throw error;
  }
  if (!savedDraft) throw Object.assign(new Error('This draft has changed elsewhere. Reload the article before saving again.'), { statusCode: 409 });
  const revisionVersion = await Revision.countDocuments({ entityType: 'article', entityId: article._id }) + 1;
  await Revision.create({
    entityType: 'article',
    entityId: article._id,
    action,
    summary: `Article "${data.title}" ${status === 'published' ? 'published' : status === 'scheduled' ? 'scheduled' : action === 'revision-restore' ? 'restored as a draft' : 'draft saved'}`,
    versionNumber: revisionVersion,
    status,
    oldValue,
    newValue: articleSnapshot(data),
    editor: userId
  });
  return savedDraft;
};

const mergeDraftInput = (base, input) => {
  const data = { ...articleSnapshot(base), ...input };
  if (typeof data.title === 'string') data.title = data.title.trim();
  if (!data.title || !data.content?.trim()) {
    throw Object.assign(new Error('Article title and content are required'), { statusCode: 400 });
  }
  data.slug = slugify(data.slug || data.title);
  if (!data.slug) throw Object.assign(new Error('Article URL slug is required'), { statusCode: 400 });
  data.authorName = 'मराठी उद्योजक';
  return data;
};

const validateDraftSlug = async (data, article) => {
  if (article?.isPublished && data.slug !== article.slug) {
    throw Object.assign(new Error('Published article slugs cannot be changed until redirect support is configured'), { statusCode: 409 });
  }
  if (await Article.exists({ slug: data.slug, ...(article ? { _id: { $ne: article._id } } : {}) })) {
    throw Object.assign(new Error('An article with this URL slug already exists'), { statusCode: 409 });
  }
};

const articleInput = (body) => {
  const input = {};
  editableArticleFields.forEach((field) => {
    if (body[field] !== undefined) input[field] = body[field];
  });
  if (typeof input.content === 'string') {
    const wordCount = input.content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    input.readingTime = Math.max(1, Math.ceil(wordCount / 200));
  }
  if (typeof input.isPublished === 'string') input.isPublished = input.isPublished === 'true';
  for (const field of ['scheduledAt', 'publicationDate']) {
    if (input[field] === '') input[field] = null;
  }
  for (const field of ['tags', 'keywords', 'images', 'additionalCategories', 'secondaryKeywords']) {
    if (typeof input[field] === 'string') input[field] = input[field].split(',').map((item) => item.trim()).filter(Boolean);
  }
  for (const field of ['robotsIndex', 'robotsFollow']) {
    if (typeof input[field] === 'string') input[field] = input[field] === 'true';
  }
  input.authorName = 'मराठी उद्योजक';
  return input;
};

const parseArticleBody = (body) => {
  if (typeof body.article !== 'string') return body;
  try {
    return JSON.parse(body.article);
  } catch {
    throw Object.assign(new Error('Article details must be valid JSON'), { statusCode: 400 });
  }
};

const applyPublishSchedule = (input, now = new Date()) => {
  const requestedDate = input.scheduledAt || input.publicationDate;
  const scheduledAt = requestedDate ? new Date(requestedDate) : null;
  if (scheduledAt && Number.isNaN(scheduledAt.getTime())) {
    throw Object.assign(new Error('Publication date is invalid'), { statusCode: 400 });
  }
  if (scheduledAt && scheduledAt > now) {
    input.isPublished = false;
    input.scheduledAt = scheduledAt;
    input.publicationDate = scheduledAt;
  } else if (input.isPublished === true) {
    input.isPublished = true;
    input.scheduledAt = null;
    input.publicationDate = scheduledAt || now;
  } else if (input.isPublished === false) {
    input.scheduledAt = null;
  }
};

exports.createArticle = async (req, res) => {
  const input = articleInput(parseArticleBody(req.body));
  if (!hasPermission(req.user.role, 'articles:publish')) {
    if (input.isPublished === true || input.scheduledAt || (input.publicationDate && new Date(input.publicationDate) > new Date())) {
      throw Object.assign(new Error('You do not have permission to publish or schedule articles'), { statusCode: 403 });
    }
    input.isPublished = false;
    input.scheduledAt = null;
    input.publicationDate = null;
  }
  if (!input.title?.trim() || !input.content?.trim()) {
    throw Object.assign(new Error('Article title and content are required'), { statusCode: 400 });
  }
  const image = req.file ? `/uploads/${req.file.filename}` : input.image;
  input.slug = slugify(input.slug || input.title) || `article-${new mongoose.Types.ObjectId()}`;
  if (await Article.exists({ slug: input.slug })) {
    throw Object.assign(new Error('An article with this URL slug already exists'), { statusCode: 409 });
  }
  if (image) {
    input.image = image;
    input.featuredImage = input.featuredImage || image;
    input.ogImage = input.ogImage || image;
  }
  applyPublishSchedule(input);
  const article = await Article.create({ ...input, author: req.user._id });
  const Revision = require('../models/Revision');
  await Revision.create({ entityType: 'article', entityId: article._id, action: 'create', summary: `Article "${article.title}" created`, newValue: article.toObject(), editor: req.user._id });
  await writeAuditLog(req, 'article.create', 'article', article._id, `Article "${article.title}" created`);
  res.status(201).json({ article: (await withArticleAnalytics([article]))[0] });
};

exports.updateArticle = async (req, res) => {
  const oldArticle = await Article.findById(req.params.id).lean();
  if (!oldArticle) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const input = articleInput(parseArticleBody(req.body));
  if (input.slug !== undefined) input.slug = slugify(input.slug);
  if (input.title !== undefined && !input.title.trim()) {
    throw Object.assign(new Error('Article title is required'), { statusCode: 400 });
  }
  if (input.content !== undefined && !input.content.trim()) {
    throw Object.assign(new Error('Article content is required'), { statusCode: 400 });
  }
  if (input.slug && await Article.exists({ slug: input.slug, _id: { $ne: oldArticle._id } })) {
    throw Object.assign(new Error('An article with this URL slug already exists'), { statusCode: 409 });
  }
  if (!hasPermission(req.user.role, 'articles:publish')) {
    const requestedScheduledAt = input.scheduledAt ? new Date(input.scheduledAt).getTime() : null;
    const currentScheduledAt = oldArticle.scheduledAt ? new Date(oldArticle.scheduledAt).getTime() : null;
    const requestedPublicationDate = input.publicationDate ? new Date(input.publicationDate).getTime() : null;
    const currentPublicationDate = oldArticle.publicationDate ? new Date(oldArticle.publicationDate).getTime() : null;
    if (
      (input.isPublished !== undefined && Boolean(input.isPublished) !== Boolean(oldArticle.isPublished))
      || (input.scheduledAt !== undefined && requestedScheduledAt !== currentScheduledAt)
      || (input.publicationDate !== undefined && requestedPublicationDate !== currentPublicationDate)
    ) {
      throw Object.assign(new Error('You do not have permission to publish or schedule articles'), { statusCode: 403 });
    }
  }
  if (req.file) {
    input.image = `/uploads/${req.file.filename}`;
    input.featuredImage = input.image;
    input.ogImage = input.ogImage || input.image;
  }
  if (oldArticle.isPublished && input.slug && input.slug !== oldArticle.slug) {
    throw Object.assign(new Error('Published article slugs cannot be changed until redirect support is configured'), { statusCode: 409 });
  }
  applyPublishSchedule(input);
  const article = await Article.findByIdAndUpdate(req.params.id, { $set: input }, { new: true, runValidators: true });
  const Revision = require('../models/Revision');
  await Revision.create({ entityType: 'article', entityId: article._id, action: 'update', summary: `Article "${article.title}" updated`, oldValue: oldArticle, newValue: article.toObject(), editor: req.user._id });
  await writeAuditLog(req, 'article.update', 'article', article._id, `Article "${article.title}" updated`);
  res.json({ article: (await withArticleAnalytics([article]))[0] });
};

exports.createArticleDraft = async (req, res) => {
  const input = articleInput(parseArticleBody(req.body));
  const data = mergeDraftInput({}, input);
  await validateDraftSlug(data);
  data.isPublished = false;
  data.scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
  if (data.scheduledAt && Number.isNaN(data.scheduledAt.getTime())) {
    throw Object.assign(new Error('Publication date is invalid'), { statusCode: 400 });
  }
  if (req.file) {
    data.image = `/uploads/${req.file.filename}`;
    data.featuredImage = data.featuredImage || data.image;
    data.ogImage = data.ogImage || data.image;
  }
  const article = await Article.create({
    ...data,
    author: req.user._id,
    isPublished: false,
    publicationDate: null,
    scheduledAt: null
  });
  const savedDraft = await saveDraftVersion({
    article,
    data,
    userId: req.user._id,
    oldValue: null,
    action: 'draft-create',
    expectedVersion: 0
  });
  await writeAuditLog(req, 'article.draft_create', 'article', article._id, `Draft article "${article.title}" created`);
  res.status(201).json({
    article: (await withArticleAnalytics([article]))[0],
    draft: savedDraft
  });
};

exports.saveArticleDraft = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const article = await Article.findById(req.params.id);
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const existingDraft = await ArticleDraft.findOne({ articleId: article._id });
  const expectedVersion = req.body?.expectedVersion;
  if (expectedVersion !== undefined && (!Number.isInteger(Number(expectedVersion)) || Number(expectedVersion) < 0)) {
    throw Object.assign(new Error('Draft version is invalid'), { statusCode: 400 });
  }
  if (existingDraft?.status === 'publishing') {
    throw Object.assign(new Error('This article is being published. Try saving again shortly.'), { statusCode: 409 });
  }
  if (expectedVersion !== undefined && Number(expectedVersion) !== (existingDraft?.version || 0)) {
    throw Object.assign(new Error('This draft has changed elsewhere. Reload the article before saving again.'), { statusCode: 409 });
  }
  const input = articleInput(parseArticleBody(req.body));
  const data = mergeDraftInput(existingDraft?.data || article, input);
  await validateDraftSlug(data, article);
  data.isPublished = Boolean(article.isPublished);
  data.scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
  if (data.scheduledAt && Number.isNaN(data.scheduledAt.getTime())) {
    throw Object.assign(new Error('Publication date is invalid'), { statusCode: 400 });
  }
  const savedDraft = await saveDraftVersion({
    article,
    data,
    userId: req.user._id,
    oldValue: existingDraft?.data || articleSnapshot(article),
    expectedVersion: existingDraft?.version || 0
  });
  await writeAuditLog(req, 'article.draft_save', 'article', article._id, `Draft for "${data.title}" saved`);
  res.json({ article: (await withArticleAnalytics([article]))[0], draft: savedDraft });
};

exports.publishArticleDraft = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const article = await Article.findById(req.params.id);
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  if (article.archivedAt) throw Object.assign(new Error('Restore this archived article before publishing'), { statusCode: 409 });
  const draft = await ArticleDraft.findOne({ articleId: article._id });
  if (!draft || !['draft', 'scheduled'].includes(draft.status)) {
    throw Object.assign(new Error('Save a draft before publishing'), { statusCode: 409 });
  }
  const expectedVersion = req.body?.expectedVersion;
  if (expectedVersion !== undefined && (!Number.isInteger(Number(expectedVersion)) || Number(expectedVersion) < 0)) {
    throw Object.assign(new Error('Draft version is invalid'), { statusCode: 400 });
  }
  if (expectedVersion !== undefined && Number(expectedVersion) !== draft.version) {
    throw Object.assign(new Error('This draft has changed elsewhere. Reload the article before publishing.'), { statusCode: 409 });
  }
  const data = articleSnapshot(draft.data);
  await validateDraftSlug(data, article);
  const requestedSchedule = data.scheduledAt ? new Date(data.scheduledAt) : null;
  if (requestedSchedule && Number.isNaN(requestedSchedule.getTime())) {
    throw Object.assign(new Error('Publication date is invalid'), { statusCode: 400 });
  }
  if (requestedSchedule && requestedSchedule > new Date()) {
    const savedDraft = await saveDraftVersion({
      article,
      data,
      userId: req.user._id,
      status: 'scheduled',
      scheduledAt: requestedSchedule,
      oldValue: draft.data,
      action: 'schedule',
      expectedVersion: draft.version
    });
    await writeAuditLog(req, 'article.draft_schedule', 'article', article._id, `Article "${data.title}" scheduled for publication`);
    res.json({
      message: 'Article scheduled for publishing',
      scheduled: true,
      article: (await withArticleAnalytics([article]))[0],
      draft: savedDraft
    });
    return;
  }
  const claimedDraft = await ArticleDraft.findOneAndUpdate(
    { _id: draft._id, version: draft.version, status: { $in: ['draft', 'scheduled'] } },
    { $set: { status: 'publishing', scheduledAt: null } },
    { new: true }
  );
  if (!claimedDraft) throw Object.assign(new Error('This draft has changed elsewhere. Reload before publishing.'), { statusCode: 409 });
  data.isPublished = true;
  data.scheduledAt = null;
  data.publicationDate = new Date();
  let publishedArticle;
  let savedDraft;
  try {
    publishedArticle = await Article.findByIdAndUpdate(
      article._id,
      { $set: { ...data, archivedAt: null } },
      { new: true, runValidators: true }
    );
    if (!publishedArticle) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
    savedDraft = await saveDraftVersion({
      article: publishedArticle,
      data,
      userId: req.user._id,
      status: 'published',
      oldValue: claimedDraft.data,
      action: 'publish',
      expectedVersion: claimedDraft.version
    });
  } catch (error) {
    await ArticleDraft.updateOne(
      { _id: claimedDraft._id, status: 'publishing' },
      { $set: { status: draft.status } }
    );
    throw error;
  }
  await writeAuditLog(req, 'article.publish', 'article', article._id, `Article "${data.title}" published`);
  res.json({ message: 'Article published', article: (await withArticleAnalytics([publishedArticle]))[0], draft: savedDraft });
};

exports.getArticleRevisions = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const article = await Article.findById(req.params.id).select('_id');
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const filter = { entityType: 'article', entityId: article._id };
  const [revisions, total] = await Promise.all([
    Revision.find(filter)
      .populate('editor', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Revision.countDocuments(filter)
  ]);
  revisions.forEach((revision, index) => {
    if (!revision.versionNumber) revision.versionNumber = Math.max(total - ((page - 1) * limit) - index, 1);
  });
  res.json({ revisions, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.restoreArticleRevisionAsDraft = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.revisionId)) {
    throw Object.assign(new Error('Article revision not found'), { statusCode: 404 });
  }
  const article = await Article.findById(req.params.id);
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const revision = await Revision.findOne({
    _id: req.params.revisionId,
    entityType: 'article',
    entityId: article._id
  }).lean();
  if (!revision) throw Object.assign(new Error('Article revision not found'), { statusCode: 404 });
  const restored = articleSnapshot(revision.newValue);
  if (!restored.title || !restored.content) {
    throw Object.assign(new Error('This revision cannot be restored as an article draft'), { statusCode: 409 });
  }
  restored.isPublished = Boolean(article.isPublished);
  restored.scheduledAt = null;
  restored.publicationDate = article.publicationDate || null;
  await validateDraftSlug(restored, article);
  const existingDraft = await ArticleDraft.findOne({ articleId: article._id });
  const savedDraft = await saveDraftVersion({
    article,
    data: restored,
    userId: req.user._id,
    oldValue: existingDraft?.data || articleSnapshot(article),
    action: 'revision-restore',
    expectedVersion: existingDraft?.version || 0
  });
  await writeAuditLog(req, 'article.revision_restore', 'article', article._id, `Revision ${revision.versionNumber || revision._id} restored as a draft`);
  res.json({ message: 'Revision restored as a draft', article: (await withArticleAnalytics([article]))[0], draft: savedDraft });
};

exports.deleteArticle = async (req, res) => {
  const article = await Article.findById(req.params.id);
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const before = article.toObject();
  article.isPublished = false;
  article.scheduledAt = null;
  article.archivedAt = new Date();
  await article.save();
  const Revision = require('../models/Revision');
  await Revision.create({ entityType: 'article', entityId: article._id, action: 'archive', summary: `Article "${article.title}" archived`, oldValue: before, newValue: article.toObject(), editor: req.user._id });
  await writeAuditLog(req, 'article.archive', 'article', article._id, `Article "${article.title}" archived`);
  res.json({ message: 'Article archived', article: (await withArticleAnalytics([article]))[0] });
};

exports.publishArticle = async (req, res) => {
  const before = await Article.findById(req.params.id);
  if (!before) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const article = await Article.findByIdAndUpdate(req.params.id, { $set: { isPublished: true, publicationDate: new Date(), scheduledAt: null, archivedAt: null } }, { new: true, runValidators: true });
  await require('../models/Revision').create({
    entityType: 'article',
    entityId: article._id,
    action: 'publish',
    summary: `Article "${article.title}" published`,
    oldValue: before.toObject(),
    newValue: article.toObject(),
    editor: req.user._id
  });
  await writeAuditLog(req, 'article.publish', 'article', article._id, `Article "${article.title}" published`);
  res.json({ article: (await withArticleAnalytics([article]))[0] });
};

exports.unpublishArticle = async (req, res) => {
  const before = await Article.findById(req.params.id);
  if (!before) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const article = await Article.findByIdAndUpdate(req.params.id, { $set: { isPublished: false, scheduledAt: null } }, { new: true, runValidators: true });
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  await require('../models/Revision').create({
    entityType: 'article',
    entityId: article._id,
    action: 'unpublish',
    summary: `Article "${article.title}" unpublished`,
    oldValue: before.toObject(),
    newValue: article.toObject(),
    editor: req.user._id
  });
  await writeAuditLog(req, 'article.unpublish', 'article', article._id, `Article "${article.title}" unpublished`);
  res.json({ article: (await withArticleAnalytics([article]))[0] });
};

exports.restoreArticle = async (req, res) => {
  const article = await Article.findByIdAndUpdate(req.params.id, { $set: { isPublished: false, scheduledAt: null, archivedAt: null } }, { new: true, runValidators: true });
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const Revision = require('../models/Revision');
  await Revision.create({ entityType: 'article', entityId: article._id, action: 'restore', summary: `Article "${article.title}" restored as a draft`, newValue: article.toObject(), editor: req.user._id });
  await writeAuditLog(req, 'article.restore', 'article', article._id, `Article "${article.title}" restored as a draft`);
  res.json({ article: (await withArticleAnalytics([article]))[0] });
};
exports.getArticles = async (req, res) => {
  const filter = req.query.all === 'true' && req.user?.role === 'admin' ? {} : { isPublished: true };
  let categoryName = req.query.category || '';
  if (req.query.category) {
    const Category = require('../models/Category');
    const category = await Category.findOne({ $or: [{ slug: req.query.category }, { name: req.query.category }] });
    categoryName = category?.name || req.query.category;
    filter.$or = [
      { category: categoryName },
      { additionalCategories: categoryName }
    ];
  }
  const search = String(req.query.search || '').trim().slice(0, 100);
  if (search) {
    const terms = search.split(/\s+/).filter(Boolean).slice(0, 8);
    const fields = ['title', 'content', 'excerpt', 'subtitle', 'seoDescription', 'category', 'tags', 'keywords'];
    filter.$and = terms.map((term) => ({
      $or: fields.map((field) => ({ [field]: new RegExp(escapeRegex(term), 'i') }))
    }));
  }
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 12, 50);
  const [articles, total] = await Promise.all([Article.find(filter).populate('author', 'name').sort({ publicationDate: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit), Article.countDocuments(filter)]);
  res.json({ articles: await withArticleAnalytics(articles), categoryName, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};
exports.getArticleSuggestions = async (req, res) => {
  const prefix = String(req.query.prefix || '').trim().slice(0, 100);
  if (!prefix) {
    res.json({ articles: [], matchMode: 'title-prefix', pagination: { page: 1, limit: 50, total: 0, pages: 0 } });
    return;
  }
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 50, 50);
  const loadPage = async (filter) => Promise.all([
    Article.find(filter)
      .select('slug title category featuredImage ogImage image publicationDate excerpt subtitle')
      .sort({ publicationDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Article.countDocuments(filter)
  ]);
  let matchMode = 'title-prefix';
  let filter = { isPublished: true, title: new RegExp(`^${escapeRegex(prefix)}`, 'i') };
  let [articles, total] = await loadPage(filter);
  if (!total) {
    const fields = ['title', 'content', 'excerpt', 'subtitle', 'seoDescription', 'category', 'tags', 'keywords'];
    const terms = prefix.split(/\s+/).filter(Boolean).slice(0, 8);
    filter = {
      isPublished: true,
      $and: terms.map((term) => ({
        $or: fields.map((field) => ({ [field]: new RegExp(escapeRegex(term), 'i') }))
      }))
    };
    [articles, total] = await loadPage(filter);
    matchMode = 'content';
  }
  res.json({ articles, matchMode, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};
exports.getArticleBySlug = async (req, res) => {
  const filter = mongoose.isValidObjectId(req.params.slug)
    ? { $or: [{ slug: req.params.slug }, { _id: req.params.slug }], isPublished: true }
    : { slug: req.params.slug, isPublished: true };
  const article = await Article.findOne(filter).populate('author', 'name');
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  res.json({ article: (await withArticleAnalytics([article]))[0] });
};

exports.trackArticleView = async (req, res) => {
  const privilegedRoles = ['admin', 'super_admin', 'content_editor', 'design_manager', 'viewer', 'analyst', 'store_manager'];
  const userAgent = req.get('user-agent') || '';
  if (privilegedRoles.includes(req.user?.role) || !userAgent || /bot|crawler|spider|slurp|headless|preview|facebookexternalhit|whatsapp|curl|wget|python-requests|scrapy|phantomjs/i.test(userAgent)) {
    res.json({ tracked: false });
    return;
  }

  const visitorId = String(req.body.visitorId || '').trim();
  if (!/^[a-zA-Z0-9._-]{16,128}$/.test(visitorId)) {
    throw Object.assign(new Error('Valid visitor identifier required'), { statusCode: 400 });
  }

  const article = await Article.findOne({ slug: req.params.slug, isPublished: true }).select('_id');
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });

  const visitorHash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(visitorId).digest('hex');
  try {
    await ArticleVisitor.updateOne(
      { article: article._id, visitorHash },
      { $setOnInsert: { article: article._id, visitorHash } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const analytics = await ArticleAnalytics.findOneAndUpdate(
    { article: article._id },
    { $inc: { totalViews: 1 }, $setOnInsert: { article: article._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const uniqueVisitors = await ArticleVisitor.countDocuments({ article: article._id });
  res.json({ tracked: true, totalViews: analytics.totalViews, uniqueVisitors });
};

exports.addArticleComment = async (req, res) => {
  const body = req.body || {};
  if (String(body.company || '').trim()) {
    res.status(201).json({ message: 'टिप्पणी प्राप्त झाली. Admin मंजुरीनंतर प्रकाशित होईल.' });
    return;
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw Object.assign(new Error(errors.array()[0].msg), { statusCode: 400 });
  const article = await Article.findOne({ slug: req.params.slug, isPublished: true });
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  article.comments.push({
    name: body.name,
    email: body.email,
    website: body.website || '',
    message: body.message,
    articleTitle: article.title,
    articleSlug: article.slug,
    status: 'pending',
    isApproved: false
  });
  await article.save();
  res.status(201).json({
    message: 'टिप्पणी प्राप्त झाली. Admin मंजुरीनंतर प्रकाशित होईल.',
    commentCount: article.comments.filter((comment) => comment.status === 'approved' || (!comment.status && comment.isApproved !== false)).length
  });
};

exports.getLatestArticles = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 12, 50);
  const articles = await Article.find({ isPublished: true, archivedAt: null })
    .select('title slug subtitle excerpt category featuredImage ogImage image imageAlt publicationDate authorName seoTitle seoDescription canonicalUrl robotsIndex robotsFollow updatedAt createdAt')
    .sort({ publicationDate: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  res.json({ articles });
};

exports.getPopularArticles = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 8, 30);
  const pinnedArticles = await Article.find({
    isPublished: true,
    slug: { $in: referencePopularSlugs }
  }).populate('author', 'name').lean();
  const articlesBySlug = new Map(pinnedArticles.map((article) => [article.slug, article]));
  const articles = referencePopularSlugs
    .map((slug) => articlesBySlug.get(slug))
    .filter(Boolean)
    .slice(0, limit);

  if (articles.length < limit) {
    const recentArticles = await Article.find({
      isPublished: true,
      slug: { $nin: referencePopularSlugs }
    }).populate('author', 'name').sort({ publicationDate: -1, createdAt: -1 }).limit(limit - articles.length);
    articles.push(...recentArticles);
  }

  res.json({ articles: articles.map(withoutPrivateComments) });
};

exports.getRelatedArticles = async (req, res) => {
  const article = await Article.findOne({ slug: req.params.slug, isPublished: true });
  if (!article) throw Object.assign(new Error('Article not found'), { statusCode: 404 });
  const limit = Math.min(Number(req.query.limit) || 6, 20);
  const categories = article.additionalCategories?.length
    ? article.additionalCategories
    : article.category && article.category !== 'General'
      ? [article.category]
      : [];
  const articles = categories.length
    ? await Article.find({
      isPublished: true,
      slug: { $ne: article.slug },
      $or: [
        { category: { $in: categories } },
        { additionalCategories: { $in: categories } }
      ]
    }).sort({ publicationDate: -1, createdAt: -1 }).limit(limit)
    : [];
  res.json({ articles: articles.map(withoutPrivateComments) });
};

exports.getHomepage = async (_req, res) => {
  const HomepageSection = require('../models/HomepageSection');
  const sections = await HomepageSection.find({ isActive: true }).sort({ order: 1 });
  const result = [];
  for (const section of sections) {
    let articles;
    if (section.articleIds?.length) {
      articles = await Article.find({ _id: { $in: section.articleIds }, isPublished: true });
      const order = new Map(section.articleIds.map((id, index) => [String(id), index]));
      articles.sort((a, b) => (order.get(String(a._id)) ?? 999) - (order.get(String(b._id)) ?? 999));
      articles = articles.slice(0, section.limit);
    } else {
    const filter = { isPublished: true };
    if (section.categorySlug) {
      const Category = require('../models/Category');
      const category = await Category.findOne({ slug: section.categorySlug });
      if (category) filter.category = category.name;
    }
      articles = await Article.find(filter).sort({ publicationDate: -1, createdAt: -1 }).limit(section.limit);
    }
    result.push({ key: section.key, title: section.title, subtitle: section.subtitle, categorySlug: section.categorySlug, limit: section.limit, articles: articles.map(withoutPrivateComments) });
  }
  res.json({ sections: result });
};

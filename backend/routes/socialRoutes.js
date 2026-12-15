const express = require('express');
const { createSocialFeedService } = require('../services/socialFeedService');

const router = express.Router();
const getSocialFeeds = createSocialFeedService();

router.get('/feeds', async (_req, res, next) => {
  try {
    const feeds = await getSocialFeeds();
    res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
    res.json(feeds);
  } catch (error) {
    next(error);
  }
});

module.exports = router;

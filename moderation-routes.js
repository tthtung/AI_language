// Moderation API Routes - Using LOCAL Content Moderation Engine

const express = require('express');
const router = express.Router();
const {
  checkContent,
  getModerationMessage,
  suggestFix,
  logViolation
} = require('./content-moderation');

// Endpoint kiểm tra content trước khi submit
router.post('/check', async (req, res) => {
  try {
    const { text, userId } = req.body;

    if (!text) {
      return res.status(400).json({
        error: 'Text is required'
      });
    }

    // Kiểm tra nội dung
    const result = await checkContent(text, userId);

    // Ghi log nếu có violation
    if (!result.approved) {
      logViolation(userId, text, result);
    }

    // Response
    res.json({
      success: true,
      approved: result.approved,
      risk_score: result.risk_score,
      message: getModerationMessage(result),
      violations: result.violations,
      suggestion: !result.approved ? await suggestFix(text, result.violations) : null
    });

  } catch (error) {
    console.error('Moderation error:', error);
    res.status(500).json({
      error: 'Lỗi kiểm tra nội dung',
      details: error.message
    });
  }
});

// Endpoint get moderation stats
router.get('/stats', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Gemini moderation service running',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;

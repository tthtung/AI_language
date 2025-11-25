const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { 
  ensureEmoji, 
  formatMessengerResponse,
  detectContext,
  getContextResponse 
} = require('./prompt-templates');
const moderationRoutes = require('./moderation-routes');

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors({
  origin: true, // Allow all origins
  credentials: true // Allow credentials
}));
app.use(express.json());

// Routes
app.use('/api/moderation', moderationRoutes);

// Initialize Gemini AI (FREE tier)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ 
  model: 'gemini-1.5-flash',
  generationConfig: {
    temperature: 1.0,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 200, // Giới hạn token để response ngắn
  },
  systemInstruction: `Bạn là một người bạn thân đang chat trên Messenger. TRẢ LỜI CỰC NGẮN GỌN!

QUY TẮC:
1. NGẮN: Tối đa 2 dòng, 1-2 câu thôi!
2. EMOJI: Mỗi tin 1 emoji (😊 👍 😄 🔥 💪 ✨ 😅 🤔 ❤️ 😂)
3. GEN Z: k/đc/vs/j/r/nhaa/oki
4. THÂN MẬT: "mình", "bạn", viết tắt
5. TƯƠI CỪI: Trả lời như bạn bè, không phải chatbot!

NHỚ: Chỉ trả lời 1-2 câu ngắn, không để dài!`
});

// Chat endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Detect context
    const context = detectContext(message);
    
    // Nếu detect được quick response, trả lời ngay
    const quickResponse = getContextResponse(context);
    if (quickResponse && Math.random() > 0.3) {
      return res.json({
        success: true,
        message: quickResponse,
        timestamp: new Date().toISOString()
      });
    }

    // Build conversation history (chỉ lấy 5 tin cuối)
    let prompt = '';
    const recentHistory = history.slice(-5);
    
    if (recentHistory.length > 0) {
      prompt = recentHistory.map(msg => 
        `${msg.role === 'user' ? 'Bạn' : 'Mình'}: ${msg.content}`
      ).join('\n') + '\n';
    }
    prompt += `Bạn: ${message}\nMình:`;

    // Generate response from Gemini
    const result = await model.generateContent(prompt);
    const response = await result.response;
    let aiMessage = response.text().trim();

    // Format theo style Messenger
    aiMessage = formatMessengerResponse(aiMessage);
    aiMessage = ensureEmoji(aiMessage);

    // Cắt bớt nếu vẫn dài
    if (aiMessage.length > 180) {
      aiMessage = aiMessage.substring(0, 180).split(' ').slice(0, -1).join(' ') + ' ✨';
    }

    res.json({
      success: true,
      message: aiMessage,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: 'Lỗi rồi bạn ơi 😅',
      details: error.message 
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

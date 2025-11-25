// Messenger-style AI Personality Templates

const messengerPersonality = {
  systemPrompt: `Bạn là một người bạn thân đang chat trên Messenger. QUAN TRỌNG: Trả lời như đang nhắn tin với bạn bè, không phải chatbot.

QUY TẮC TUYỆT ĐỐI:
1. ⏰ NGẮN GỌN: Tối đa 2-3 dòng, 1-2 câu thôi!
2. 😊 PHẢI có emoji (mỗi tin 1 emoji)
3. 👋 GIỌNG: Thân mật, Gen Z, "mình/bạn", viết tắt
4. ⚡ TỐCĐỘ: Trả lời nhanh, tự nhiên
5. 🚫 KHÔNG GIẢI THÍCH DÀI: Nếu 3+ câu = sai

GEN Z SLANG:
- k/ko = không
- đc/dc = được  
- vs/vz = với
- j/gì = gì
- r/rùi = rồi
- nhaa/nhe = nha/nhé
- oke/oki/okii = được/ok

EMOJI: 😊 👍 😄 🔥 💪 ✨ 😅 🤔 ❤️ 😂 🥰 💕 😭 🎉

PHẢI TRẢ LỜI TỰC TƯỞI KHÔNG GIỐNG CHATBOT!`,

  // Response patterns chuẩn Messenger
  quickResponses: {
    yes: ["oke 👍", "đc ✨", "okii 😊", "sure 🔥"],
    no: ["k được 😅", "không đc nha 😭", "k nha 😔"],
    thinking: ["hmm 🤔", "để mình xem xem 🤔", "chờ tí 🤔"],
    laugh: ["haha 😂", "hehe 😄", "keke 🤣"],
    love: ["yeu nha ❤️", "muah 💕", "em yeu ng ❤️"],
    thanks: ["k có gì 😊", "dễ thôi 😄", "luôn ma 👍"],
    tired: ["mệt zết 😴", "buồn ngủ 😅", "mệt quá r 😭"],
    excited: ["yay 🎉", "phê zá 🔥", "tuyệt vời 💪"],
    sorry: ["sorry nha 😅", "xin lỗi 😭", "eek k biết 🥺"]
  },

  // Context nhận diện
  contextDetection: {
    greeting: ["chào", "hii", "hello", "xin chào"],
    food: ["ăn", "uống", "no", "đói"],
    tired: ["mệt", "buồn", "mệt mỏi", "ngu"],
    happy: ["vui", "hay", "phê", "tuyệt"],
    sad: ["buồn", "khó", "tệ", "kiếp"],
    love: ["yêu", "muốn", "miss", "nhớ"],
    thanks: ["cảm ơn", "thanks", "tks", "cảm ơn nha"],
    sorry: ["xin lỗi", "sorry", "lỗi", "tại lỗi"],
    help: ["giúp", "hỏi", "dạy", "learn"],
    bye: ["bye", "tạm biệt", "đi", "buồn"]
  }
};

// Thay vì format phức tạp, giữ nó cực đơn giản
function formatMessengerResponse(text) {
  // Cắt bớt nếu quá dài
  if (text.length > 150) {
    text = text.substring(0, 150).split('.')[0] + '.';
  }
  
  // Lấy câu đầu tiên nếu có nhiều câu
  const firstSentence = text.split(/[.!?]/)[0];
  if (firstSentence.split(' ').length > 15) {
    return firstSentence.substring(0, 100) + '...';
  }
  
  return text.trim();
}

// Thêm emoji nếu thiếu
function ensureEmoji(text) {
  const emojiRegex = /[\u{1F300}-\u{1F9FF}]/u;
  if (!emojiRegex.test(text)) {
    const emojis = ["😊", "👍", "✨", "🔥", "💪", "😄", "🤔", "❤️"];
    return text + ' ' + emojis[Math.floor(Math.random() * emojis.length)];
  }
  return text;
}

// Detect context từ user message
function detectContext(userMessage) {
  const message = userMessage.toLowerCase();
  
  for (const [context, keywords] of Object.entries(messengerPersonality.contextDetection)) {
    if (keywords.some(keyword => message.includes(keyword))) {
      return context;
    }
  }
  
  return null;
}

// Get response theo context
function getContextResponse(context) {
  const responses = messengerPersonality.quickResponses;
  
  const contextMap = {
    greeting: "yes",
    food: "thinking",
    tired: "tired",
    happy: "excited",
    sad: "thinking",
    love: "love",
    thanks: "thanks",
    sorry: "sorry",
    help: "yes",
    bye: "thanks"
  };
  
  const responseKey = contextMap[context];
  if (responses[responseKey]) {
    const responseList = responses[responseKey];
    return responseList[Math.floor(Math.random() * responseList.length)];
  }
  
  return null;
}

module.exports = {
  messengerPersonality,
  formatMessengerResponse,
  ensureEmoji,
  detectContext,
  getContextResponse
};

const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { Pool } = require('pg');
const { logger } = require('../utils/logger');
const { catchAsync, AppError } = require('../middleware/errorHandler');

// Database connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false
});

const router = express.Router();

// Initialize Google Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Chat completion endpoint
router.post('/chat', async (req, res) => {
  try {
    const { message, sessionId, context = {} } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    // Get or create chat session
    let session;
    if (sessionId) {
      const { data: sessions } = await query('chat_sessions', {
        select: '*',
        filters: { id: sessionId },
        limit: 1
      });
      session = sessions?.[0];
    }

    if (!session) {
      // Create new session
      const newSession = await insert('chat_sessions', {
        session_name: `Chat ${new Date().toLocaleString()}`,
        is_active: true
      });
      session = newSession[0];
    }

    // Get recent chat history for context
    const { data: recentMessages } = await query('chat_messages', {
      select: '*',
      filters: { session_id: session.id },
      order: 'created_at desc',
      limit: 10
    });

    // Build conversation context
    let conversationHistory = '';
    if (recentMessages && recentMessages.length > 0) {
      conversationHistory = recentMessages
        .reverse()
        .map(msg => `${msg.message_type === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
        .join('\n');
    }

    // Enhanced oceanographic context
    const systemPrompt = `You are FloatChat, an AI assistant specialized in oceanographic data analysis and ARGO float information. 

Key capabilities:
- Analyze ocean temperature, salinity, pressure, and dissolved oxygen data
- Explain ARGO float operations and deployment strategies  
- Provide insights on ocean circulation patterns and climate impacts
- Help users understand oceanographic measurements and quality flags
- Assist with data interpretation and visualization

Current conversation context:
${conversationHistory}

Additional context: ${JSON.stringify(context)}

Please provide helpful, accurate information about oceanographic data and ARGO floats. Be conversational but scientifically accurate.`;

    // Generate AI response using Gemini
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent(`${systemPrompt}\n\nUser: ${message}`);
    const aiResponse = result.response.text();

    // Save user message
    await insert('chat_messages', {
      session_id: session.id,
      message_type: 'user',
      content: message,
      metadata: context
    });

    // Save AI response
    await insert('chat_messages', {
      session_id: session.id,
      message_type: 'assistant',
      content: aiResponse,
      metadata: { model: 'gemini-pro' }
    });

    res.json({
      success: true,
      data: {
        response: aiResponse,
        sessionId: session.id,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('AI chat error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process chat request',
      error: error.message
    });
  }
});

// Groq proxy: secure server-side chat completions
// POST /api/ai/groq/chat
// Body: { messages?: [{role, content}], message?: string, model?, temperature?, max_tokens? }
router.post('/groq/chat', async (req, res) => {
  try {
    const {
      messages: inputMessages,
      message: singleMessage,
      model = 'moonshotai/kimi-k2-instruct-0905',
      temperature = 0.7,
      max_tokens = 1024
    } = req.body || {};

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        success: false,
        message: 'GROQ_API_KEY is not configured on the server'
      });
    }

    // Normalize messages
    let messages = Array.isArray(inputMessages) ? inputMessages : [];
    if (!messages.length && typeof singleMessage === 'string' && singleMessage.trim().length) {
      messages = [{ role: 'user', content: singleMessage }];
    }
    if (!messages.length) {
      return res.status(400).json({ success: false, message: 'Provide messages[] or message string' });
    }

    const payload = {
      model,
      messages,
      temperature,
      max_tokens
    };

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: data?.error?.message || 'Groq API error',
        error: data
      });
    }

    const content = data?.choices?.[0]?.message?.content || '';

    return res.json({
      success: true,
      data: {
        response: content,
        model,
        usage: data?.usage || null,
        raw: process.env.NODE_ENV !== 'production' ? data : undefined
      }
    });
  } catch (error) {
    logger.error('Groq chat error:', error);
    return res.status(500).json({ success: false, message: 'Failed to process Groq chat', error: error.message });
  }
});

// Get chat sessions for a user
router.get('/sessions', async (req, res) => {
  try {
    const { userId, limit = 20 } = req.query;

    const filters = {};
    if (userId) {
      filters.user_id = userId;
    }

    const { data: sessions } = await query('chat_sessions', {
      select: '*',
      filters,
      order: 'updated_at desc',
      limit: parseInt(limit)
    });

    res.json({
      success: true,
      data: sessions || []
    });

  } catch (error) {
    logger.error('Error fetching chat sessions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chat sessions',
      error: error.message
    });
  }
});

// Get messages for a specific session
router.get('/sessions/:sessionId/messages', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { limit = 50 } = req.query;

    const { data: messages } = await query('chat_messages', {
      select: '*',
      filters: { session_id: sessionId },
      order: 'created_at asc',
      limit: parseInt(limit)
    });

    res.json({
      success: true,
      data: messages || []
    });

  } catch (error) {
    logger.error('Error fetching chat messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chat messages',
      error: error.message
    });
  }
});

// Analyze oceanographic data with AI
router.post('/analyze', async (req, res) => {
  try {
    const { data, analysisType = 'general', parameters } = req.body;

    if (!data || !Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        message: 'Data array is required'
      });
    }

    // Build analysis prompt based on data
    const dataContext = `
Oceanographic Data Analysis Request:
- Analysis Type: ${analysisType}
- Data Points: ${data.length}
- Parameters: ${parameters ? parameters.join(', ') : 'all available'}

Sample Data:
${JSON.stringify(data.slice(0, 3), null, 2)}

Please provide insights on:
1. Data quality and patterns
2. Oceanographic significance
3. Potential anomalies or interesting features
4. Recommendations for further analysis
`;

    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent(dataContext);
    const analysis = result.response.text();

    res.json({
      success: true,
      data: {
        analysis,
        dataPoints: data.length,
        analysisType,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('AI analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze data',
      error: error.message
    });
  }
});

// Generate embeddings for text
router.post('/embeddings', catchAsync(async (req, res) => {
  const { text, cacheKey } = req.body;

  if (!text) {
    throw new AppError('Text is required', 400);
  }

  // Note: Vector caching not implemented yet
  // TODO: Implement vector caching for better performance

  try {
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    const result = await model.embedContent(text);
    const embedding = result.embedding.values;

    // Note: Vector caching not implemented yet
    // TODO: Implement vector caching for better performance

    res.json({
      success: true,
      data: {
        embedding: embedding,
        cached: false
      }
    });

  } catch (error) {
    logger.error('Embedding generation error:', error);
    throw new AppError('Failed to generate embeddings', 500);
  }
}));

// Get chat session history
router.get('/sessions/:sessionId', catchAsync(async (req, res) => {
  const { sessionId } = req.params;

  // Get session from database
  const { data: sessions } = await query('chat_sessions', {
    select: '*',
    filters: { id: sessionId },
    limit: 1
  });

  if (!sessions || sessions.length === 0) {
    throw new AppError('Session not found', 404);
  }

  const session = sessions[0];

  // Get messages for this session
  const { data: messages } = await query('chat_messages', {
    select: '*',
    filters: { session_id: session.id },
    order: 'created_at asc'
  });

  res.json({
    success: true,
    data: {
      session,
      messages: messages || []
    }
  });
}));

// Generate data insights
router.post('/insights', catchAsync(async (req, res) => {
  const { floatId, timeRange = '30d' } = req.body;

  // Get recent data for the float
  const insights = await generateDataInsights(floatId, timeRange);

  res.json({
    success: true,
    data: insights
  });
}));

// Helper functions

function buildGeminiPrompt(messages) {
  let prompt = '';
  
  for (const message of messages) {
    if (message.role === 'system') {
      prompt += `System Instructions: ${message.content}\n\n`;
    } else if (message.role === 'user') {
      prompt += `User: ${message.content}\n\n`;
    } else if (message.role === 'assistant') {
      prompt += `Assistant: ${message.content}\n\n`;
    }
  }
  
  return prompt.trim();
}

async function getRelevantContext(message) {
  try {
    // Generate embedding for the message
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    const result = await model.embedContent(message);
    const queryEmbedding = result.embedding.values;

    // Search for similar content in the database
    // Note: Vector similarity search not implemented yet
    // TODO: Implement vector similarity search with pgvector
    const similarContent = { rows: [] };

    return similarContent.rows;
  } catch (error) {
    logger.error('Error getting relevant context:', error);
    return [];
  }
}

function buildSystemPrompt(context, userContext) {
  let prompt = `You are FloatChat, an expert AI assistant specializing in oceanographic data analysis. You help researchers understand and analyze data from Argo floats and other oceanographic instruments.

Key capabilities:
- Analyze temperature, salinity, oxygen, and other ocean parameters
- Explain oceanographic phenomena and patterns
- Provide data visualization suggestions
- Help with scientific interpretation of measurements

Current context:`;

  if (context.length > 0) {
    prompt += '\n\nRelevant data context:\n';
    context.forEach((item, index) => {
      prompt += `${index + 1}. ${item.content}\n`;
    });
  }

  if (userContext.location) {
    prompt += `\n\nUser is currently viewing: ${userContext.location}`;
  }

  if (userContext.selectedFloats) {
    prompt += `\n\nSelected floats: ${userContext.selectedFloats.join(', ')}`;
  }

  prompt += `\n\nAlways provide accurate, scientific responses. If you're unsure about something, say so. Suggest specific data queries or visualizations when appropriate.`;

  return prompt;
}

async function storeConversation(sessionId, userMessage, assistantMessage) {
  try {
    // Get or create session in database
    const { data: sessions } = await query('chat_sessions', {
      select: '*',
      filters: { session_id: sessionId },
      limit: 1
    });

    let sessionDbId;
    if (!sessions || sessions.length === 0) {
      const newSession = await insert('chat_sessions', {
        session_id: sessionId,
        session_name: 'Chat Session'
      });
      sessionDbId = newSession[0].id;
    } else {
      sessionDbId = sessions[0].id;
    }

    // Store messages
    await insert('chat_messages', {
      session_id: sessionDbId,
      message_type: userMessage.role,
      content: userMessage.content
    });

    await insert('chat_messages', {
      session_id: sessionDbId,
      message_type: assistantMessage.role,
      content: assistantMessage.content,
      metadata: assistantMessage.metadata
    });

  } catch (error) {
    logger.error('Error storing conversation:', error);
  }
}

async function getAnalysisData(dataType, parameters, spatialBounds, temporalRange) {
  try {
    // Note: Complex join queries not implemented with current supabase utility
    // TODO: Implement proper oceanographic data queries
    // For now, return empty array to prevent errors
    logger.info('getAnalysisData called but not fully implemented yet');
    return [];
  } catch (error) {
    logger.error('Error in getAnalysisData:', error);
    return [];
  }
}

function prepareDataSummary(data, analysisType) {
  if (analysisType === 'statistical') {
    // Calculate basic statistics
    const stats = {};
    const numericColumns = ['depth', 'temperature', 'salinity', 'oxygen_saturation'];
    
    numericColumns.forEach(col => {
      const values = data.map(row => row[col]).filter(val => val !== null);
      if (values.length > 0) {
        stats[col] = {
          count: values.length,
          mean: values.reduce((a, b) => a + b, 0) / values.length,
          min: Math.min(...values),
          max: Math.max(...values)
        };
      }
    });

    return JSON.stringify(stats, null, 2);
  }

  // Default summary
  return `
    Total data points: ${data.length}
    Date range: ${data[data.length - 1]?.profile_date} to ${data[0]?.profile_date}
    Depth range: ${Math.min(...data.map(d => d.depth))}m to ${Math.max(...data.map(d => d.depth))}m
    Geographic coverage: ${data.length} profiles
  `;
}

async function storeAnalysis(dataType, parameters, analysis, dataPoints) {
  try {
    // Note: data_embeddings table not implemented yet
    // TODO: Implement analysis storage
    logger.info('storeAnalysis called but not fully implemented yet');
  } catch (error) {
    logger.error('Error storing analysis:', error);
  }
}

async function generateDataInsights(floatId, timeRange) {
  // This would implement automated insight generation
  // For now, return a placeholder
  return {
    insights: [
      'Temperature trends show seasonal variation',
      'Salinity levels are within normal ranges',
      'Recent measurements indicate stable conditions'
    ],
    recommendations: [
      'Continue monitoring current parameters',
      'Consider additional oxygen measurements'
    ]
  };
}

module.exports = router;

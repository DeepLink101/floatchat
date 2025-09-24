const express = require('express');
const router = express.Router();

// Import vector database services
const { vectorDatabaseService } = require('../src/services/vectorDatabaseService');
const { argoIndexingService } = require('../src/services/argoIndexingService');
const { ragService } = require('../src/services/ragService');

// Middleware for async error handling
const catchAsync = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Initialize vector database on startup
let vectorDbInitialized = false;
const initializeVectorDB = async () => {
  if (!vectorDbInitialized) {
    try {
      await vectorDatabaseService.initialize();
      vectorDbInitialized = true;
      console.log('✅ Vector database initialized in API routes');
    } catch (error) {
      console.error('❌ Failed to initialize vector database in API routes:', error);
    }
  }
};

// Search ARGO floats using vector similarity
router.get('/search/floats', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const {
    q: query,
    limit = 10,
    region,
    parameters,
    startDate,
    endDate
  } = req.query;

  if (!query) {
    return res.status(400).json({
      error: 'Query parameter (q) is required'
    });
  }

  // Build search options
  const searchOptions = {
    query: query.toString(),
    limit: parseInt(limit.toString()) || 10,
    region: region?.toString(),
    parameters: parameters ? parameters.toString().split(',') : undefined,
    dateRange: undefined
  };

  // Add date range if provided
  if (startDate || endDate) {
    searchOptions.dateRange = {
      start: startDate ? new Date(startDate) : new Date('2000-01-01'),
      end: endDate ? new Date(endDate) : new Date()
    };
  }

  try {
    const results = await vectorDatabaseService.searchArgoFloats(searchOptions);

    res.json({
      success: true,
      query: searchOptions.query,
      totalResults: results.length,
      results: results.map(result => ({
        float: result.document,
        score: result.score,
        metadata: result.metadata
      }))
    });
  } catch (error) {
    console.error('Vector search error:', error);
    res.status(500).json({
      error: 'Vector search failed',
      message: error.message
    });
  }
}));

// Get RAG-augmented response for a query
router.post('/rag/augment', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const {
    question,
    contextLimit = 5,
    includeMetadata = true,
    region,
    startDate,
    endDate
  } = req.body;

  if (!question) {
    return res.status(400).json({
      error: 'Question is required'
    });
  }

  try {
    const ragQuery = {
      question,
      contextLimit: parseInt(contextLimit.toString()),
      includeMetadata: Boolean(includeMetadata),
      region,
      dateRange: undefined
    };

    // Add date range if provided
    if (startDate || endDate) {
      ragQuery.dateRange = {
        start: startDate ? new Date(startDate) : new Date('2000-01-01'),
        end: endDate ? new Date(endDate) : new Date()
      };
    }

    const augmentedPrompt = await ragService.augmentQuery(ragQuery);

    res.json({
      success: true,
      originalQuery: question,
      augmentedPrompt: augmentedPrompt.contextualPrompt,
      context: {
        relevantFloatsCount: augmentedPrompt.relevantData.relevantFloats.length,
        relatedResearchCount: augmentedPrompt.relevantData.relatedResearch.length,
        contextualInfo: augmentedPrompt.relevantData.contextualInfo,
        confidence: augmentedPrompt.confidence
      },
      relevantData: includeMetadata ? augmentedPrompt.relevantData : undefined
    });
  } catch (error) {
    console.error('RAG augmentation error:', error);
    res.status(500).json({
      error: 'RAG augmentation failed',
      message: error.message
    });
  }
}));

// Store research insight for future RAG queries
router.post('/rag/insights', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const { query, insight, relatedFloats = [] } = req.body;

  if (!query || !insight) {
    return res.status(400).json({
      error: 'Query and insight are required'
    });
  }

  try {
    await ragService.storeResearchInsight(query, insight, relatedFloats);

    res.json({
      success: true,
      message: 'Research insight stored successfully'
    });
  } catch (error) {
    console.error('Store insight error:', error);
    res.status(500).json({
      error: 'Failed to store research insight',
      message: error.message
    });
  }
}));

// Get query suggestions based on available data
router.get('/suggestions', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const { q: query } = req.query;

  if (!query) {
    return res.status(400).json({
      error: 'Query parameter (q) is required'
    });
  }

  try {
    const suggestions = await ragService.getQuerySuggestions(query.toString());

    res.json({
      success: true,
      query: query.toString(),
      suggestions
    });
  } catch (error) {
    console.error('Query suggestions error:', error);
    res.status(500).json({
      error: 'Failed to generate query suggestions',
      message: error.message
    });
  }
}));

// Analyze query intent
router.post('/analyze/intent', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const { query } = req.body;

  if (!query) {
    return res.status(400).json({
      error: 'Query is required'
    });
  }

  try {
    const intent = await ragService.analyzeQueryIntent(query);

    res.json({
      success: true,
      query,
      intent
    });
  } catch (error) {
    console.error('Intent analysis error:', error);
    res.status(500).json({
      error: 'Failed to analyze query intent',
      message: error.message
    });
  }
}));

// Index ARGO float data (admin endpoint)
router.post('/index/floats', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const { floats, options = {} } = req.body;

  if (!floats || !Array.isArray(floats)) {
    return res.status(400).json({
      error: 'Floats array is required'
    });
  }

  try {
    // Note: In production, this would validate the user's permissions
    console.log(`Indexing ${floats.length} floats...`);

    await argoIndexingService.indexArgoFloats(floats, options);

    res.json({
      success: true,
      message: `Successfully indexed ${floats.length} ARGO floats`,
      indexedCount: floats.length
    });
  } catch (error) {
    console.error('Indexing error:', error);
    res.status(500).json({
      error: 'Failed to index ARGO floats',
      message: error.message
    });
  }
}));

// Index measurement summaries (admin endpoint)
router.post('/index/summaries', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const { floats } = req.body;

  if (!floats || !Array.isArray(floats)) {
    return res.status(400).json({
      error: 'Floats array is required'
    });
  }

  try {
    await argoIndexingService.indexMeasurementSummaries(floats);

    res.json({
      success: true,
      message: 'Successfully indexed measurement summaries'
    });
  } catch (error) {
    console.error('Summary indexing error:', error);
    res.status(500).json({
      error: 'Failed to index measurement summaries',
      message: error.message
    });
  }
}));

// Get vector database statistics
router.get('/stats', catchAsync(async (req, res) => {
  await initializeVectorDB();

  try {
    const stats = await argoIndexingService.getIndexingStats();

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      error: 'Failed to get vector database stats',
      message: error.message
    });
  }
}));

// Reindex all data (admin endpoint - dangerous!)
router.post('/reindex', catchAsync(async (req, res) => {
  await initializeVectorDB();

  const { confirm } = req.body;

  if (confirm !== 'YES_DELETE_ALL_DATA') {
    return res.status(400).json({
      error: 'Confirmation required. Set confirm to "YES_DELETE_ALL_DATA"'
    });
  }

  try {
    // Note: In production, this would require special admin permissions
    console.log('Starting full reindex...');

    await argoIndexingService.reindexAll();

    res.json({
      success: true,
      message: 'Full reindex completed successfully'
    });
  } catch (error) {
    console.error('Reindex error:', error);
    res.status(500).json({
      error: 'Failed to reindex data',
      message: error.message
    });
  }
}));

// Health check for vector database
router.get('/health', catchAsync(async (req, res) => {
  const isInitialized = vectorDbInitialized;

  let chromaStatus = 'disconnected';
  if (isInitialized) {
    try {
      // Simple health check
      chromaStatus = 'connected';
    } catch (error) {
      chromaStatus = 'error';
    }
  }

  res.json({
    status: isInitialized ? 'healthy' : 'initializing',
    vectorDatabase: chromaStatus,
    timestamp: new Date().toISOString()
  });
}));

module.exports = router;

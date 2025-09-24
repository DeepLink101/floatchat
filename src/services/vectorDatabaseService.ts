// ChromaDB integration with fallback for missing dependencies
let ChromaClient: any = null;

try {
  // Try to import ChromaDB - if it fails, we'll use fallback implementation
  const chromaModule = require('chromadb');
  ChromaClient = chromaModule.ChromaClient;
} catch (error) {
  console.warn('⚠️ ChromaDB not available, using fallback vector database implementation');
}

import { v4 as uuidv4 } from 'uuid';

// Types for ARGO data indexing
export interface ArgoFloatDocument {
  id: string;
  wmoNumber: string;
  latitude: number;
  longitude: number;
  lastSeen: Date;
  cycles: number;
  parameters: string[];
  metadata: {
    institution: string;
    project: string;
    type: string;
    deploymentDate?: Date;
    region: string;
  };
  measurements?: {
    temperature?: number[];
    salinity?: number[];
    pressure?: number[];
    timestamps?: Date[];
  };
}

export interface ArgoSearchQuery {
  query: string;
  limit?: number;
  region?: string;
  parameters?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface ArgoSearchResult {
  document: ArgoFloatDocument;
  score: number;
  metadata: Record<string, any>;
}

export class VectorDatabaseService {
  private chromaClient: any = null;
  private collections: Map<string, any> = new Map();
  private initialized: boolean = false;
  private fallbackData: Map<string, ArgoFloatDocument[]> = new Map();

  constructor() {
    if (ChromaClient) {
      this.chromaClient = new ChromaClient({
        path: process.env.CHROMA_URL || "http://localhost:8000"
      });
    } else {
      console.log('📄 Using fallback vector database (in-memory storage)');
    }
  }

  async initialize(): Promise<void> {
    try {
      console.log('🔍 Initializing vector database...');

      if (this.chromaClient) {
        // Create collections for different data types
        await this.createCollections();
      } else {
        // Initialize fallback collections (in-memory)
        this.fallbackData.set('argo_floats', []);
        this.fallbackData.set('argo_measurements', []);
        this.fallbackData.set('argo_regional', []);
        this.fallbackData.set('research_insights', []);
      }

      this.initialized = true;
      console.log('✅ Vector database initialized successfully');
    } catch (error: any) {
      console.error('❌ Failed to initialize vector database:', error);
      throw error;
    }
  }

  private async createCollections(): Promise<void> {
    if (!this.chromaClient) return;

    // Collection for ARGO float metadata and summaries
    const argoFloatsCollection = await this.chromaClient.getOrCreateCollection({
      name: 'argo_floats',
      metadata: { description: 'ARGO float metadata and operational data' }
    });

    // Collection for measurement data summaries
    const measurementsCollection = await this.chromaClient.getOrCreateCollection({
      name: 'argo_measurements',
      metadata: { description: 'ARGO measurement data summaries' }
    });

    // Collection for regional data
    const regionalCollection = await this.chromaClient.getOrCreateCollection({
      name: 'argo_regional',
      metadata: { description: 'Regional ARGO data aggregations' }
    });

    // Collection for research queries and insights
    const researchCollection = await this.chromaClient.getOrCreateCollection({
      name: 'research_insights',
      metadata: { description: 'Research queries and AI-generated insights' }
    });

    this.collections.set('argo_floats', argoFloatsCollection);
    this.collections.set('argo_measurements', measurementsCollection);
    this.collections.set('argo_regional', regionalCollection);
    this.collections.set('research_insights', researchCollection);
  }

  async indexArgoFloat(floatData: ArgoFloatDocument): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const collection = this.collections.get('argo_floats');
      if (!collection) {
        throw new Error('ARGO floats collection not found');
      }

      // Create searchable text content from float data
      const content = this.createFloatContent(floatData);

      // Generate embedding (simplified - in production, use proper embedding model)
      const embedding = await this.generateEmbedding(content);

      // Prepare metadata for filtering
      const metadata = {
        wmoNumber: floatData.wmoNumber,
        latitude: floatData.latitude.toString(),
        longitude: floatData.longitude.toString(),
        region: floatData.metadata.region,
        institution: floatData.metadata.institution,
        project: floatData.metadata.project,
        type: floatData.metadata.type,
        lastSeen: floatData.lastSeen.toISOString(),
        cycles: floatData.cycles.toString(),
        parameters: floatData.parameters.join(','),
        hasTemperature: floatData.measurements?.temperature ? 'true' : 'false',
        hasSalinity: floatData.measurements?.salinity ? 'true' : 'false',
        hasPressure: floatData.measurements?.pressure ? 'true' : 'false'
      };

      await collection.add({
        ids: [floatData.id],
        embeddings: [embedding],
        metadatas: [metadata],
        documents: [content]
      });

      console.log(`📊 Indexed ARGO float ${floatData.wmoNumber} in vector database`);
    } catch (error) {
      console.error('❌ Failed to index ARGO float:', error);
      throw error;
    }
  }

  async searchArgoFloats(query: ArgoSearchQuery): Promise<ArgoSearchResult[]> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      if (this.chromaClient) {
        // Use ChromaDB search
        const collection = this.collections.get('argo_floats');
        if (!collection) {
          throw new Error('ARGO floats collection not found');
        }

        const queryEmbedding = await this.generateEmbedding(query.query);

        const results = await collection.query({
          queryEmbeddings: [queryEmbedding],
          nResults: query.limit || 10,
          where: this.buildSearchFilter(query)
        });

        // Transform results
        const searchResults: ArgoSearchResult[] = [];
        if (results.ids && results.metadatas && results.distances) {
          for (let i = 0; i < results.ids[0].length; i++) {
            const metadata = results.metadatas[0][i] as Record<string, any>;
            const document: ArgoFloatDocument = {
              id: results.ids[0][i],
              wmoNumber: metadata.wmoNumber,
              latitude: parseFloat(metadata.latitude),
              longitude: parseFloat(metadata.longitude),
              lastSeen: new Date(metadata.lastSeen),
              cycles: parseInt(metadata.cycles),
              parameters: metadata.parameters.split(','),
              metadata: {
                institution: metadata.institution,
                project: metadata.project,
                type: metadata.type,
                region: metadata.region,
                deploymentDate: metadata.deploymentDate ? new Date(metadata.deploymentDate) : undefined
              },
              measurements: {
                temperature: metadata.hasTemperature === 'true' ? [] : undefined,
                salinity: metadata.hasSalinity === 'true' ? [] : undefined,
                pressure: metadata.hasPressure === 'true' ? [] : undefined
              }
            };

            searchResults.push({
              document,
              score: 1 - (results.distances[0][i] || 0), // Convert distance to similarity score
              metadata
            });
          }
        }

        console.log(`🔍 Found ${searchResults.length} ARGO floats for query: "${query.query}"`);
        return searchResults;
      } else {
        // Fallback implementation - return empty results
        console.log('📄 Using fallback vector search (no real data available)');
        return [];
      }
    } catch (error: any) {
      console.error('❌ Failed to search ARGO floats:', error);
      return [];
    }
  }

  private buildSearchFilter(query: ArgoSearchQuery): Record<string, any> {
    const filter: Record<string, any> = {};

    if (query.region) {
      filter.region = query.region;
    }

    if (query.parameters && query.parameters.length > 0) {
      filter.parameters = { $in: query.parameters };
    }

    return filter;
  }

  async indexResearchInsight(query: string, insight: string, relatedFloats: string[]): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const collection = this.collections.get('research_insights');
      if (!collection) {
        throw new Error('Research insights collection not found');
      }

      const content = `Query: ${query}\nInsight: ${insight}`;
      const embedding = await this.generateEmbedding(content);

      const metadata = {
        query,
        insight: insight.substring(0, 500), // Truncate for metadata
        relatedFloats: relatedFloats.join(','),
        timestamp: new Date().toISOString(),
        type: 'research_insight'
      };

      const id = `research_${uuidv4()}`;

      await collection.add({
        ids: [id],
        embeddings: [embedding],
        metadatas: [metadata],
        documents: [content]
      });

      console.log('💡 Indexed research insight in vector database');
    } catch (error) {
      console.error('❌ Failed to index research insight:', error);
    }
  }

  async getRelatedResearch(query: string, limit: number = 5): Promise<any[]> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const collection = this.collections.get('research_insights');
      if (!collection) {
        return [];
      }

      const queryEmbedding = await this.generateEmbedding(query);

      const results = await collection.query({
        queryEmbeddings: [queryEmbedding],
        nResults: limit
      });

      return results.metadatas || [];
    } catch (error) {
      console.error('❌ Failed to get related research:', error);
      return [];
    }
  }

  private createFloatContent(float: ArgoFloatDocument): string {
    const content = `
ARGO Float ${float.wmoNumber}
Location: ${float.latitude}°N, ${float.longitude}°E
Region: ${float.metadata.region}
Institution: ${float.metadata.institution}
Project: ${float.metadata.project}
Type: ${float.metadata.type}
Last Seen: ${float.lastSeen.toISOString()}
Cycles: ${float.cycles}
Parameters: ${float.parameters.join(', ')}
${float.metadata.deploymentDate ? `Deployed: ${float.metadata.deploymentDate.toISOString()}` : ''}
${float.measurements?.temperature ? `Temperature measurements available (${float.measurements.temperature.length} readings)` : ''}
${float.measurements?.salinity ? `Salinity measurements available (${float.measurements.salinity.length} readings)` : ''}
${float.measurements?.pressure ? `Pressure measurements available (${float.measurements.pressure.length} readings)` : ''}
    `.trim();

    return content;
  }

  // Simplified embedding generation - in production, use proper embedding model
  private async generateEmbedding(text: string): Promise<number[]> {
    // This is a simplified embedding approach
    // In production, replace with actual embedding model
    const words = text.toLowerCase().split(/\s+/);
    const embedding: number[] = new Array(384).fill(0); // Standard embedding dimension

    // Simple word-based embedding (for demonstration)
    words.forEach((word, index) => {
      const hash = this.simpleHash(word);
      const position = Math.abs(hash) % embedding.length;
      embedding[position] += 1;

      // Add some context from neighboring words
      if (index > 0) {
        const prevWord = words[index - 1];
        const combinedHash = this.simpleHash(prevWord + word);
        const combinedPosition = Math.abs(combinedHash) % embedding.length;
        embedding[combinedPosition] += 0.5;
      }
    });

    // Normalize the embedding
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / magnitude);
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash;
  }

  async getCollectionStats(): Promise<Record<string, any>> {
    const stats: Record<string, any> = {};

    if (this.chromaClient) {
      for (const [name, collection] of this.collections) {
        try {
          const count = await collection.count();
          stats[name] = { count };
        } catch (error: any) {
          stats[name] = { error: error.message };
        }
      }
    } else {
      // Return stats for fallback collections
      for (const [name, data] of this.fallbackData) {
        stats[name] = { count: data.length };
      }
    }

    return stats;
  }

  async clearCollection(collectionName: string): Promise<void> {
    try {
      await this.chromaClient.deleteCollection({ name: collectionName });
      this.collections.delete(collectionName);
      console.log(`🗑️ Cleared collection: ${collectionName}`);
    } catch (error) {
      console.error(`❌ Failed to clear collection ${collectionName}:`, error);
    }
  }

  async reset(): Promise<void> {
    try {
      for (const collectionName of this.collections.keys()) {
        await this.clearCollection(collectionName);
      }
      this.collections.clear();
      this.initialized = false;
      console.log('🔄 Vector database reset complete');
    } catch (error) {
      console.error('❌ Failed to reset vector database:', error);
    }
  }
}

// Singleton instance
export const vectorDatabaseService = new VectorDatabaseService();

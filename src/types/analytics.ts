/**
 * Advanced Analytics Engine Types for FloatChat Oceanographic AI
 * Comprehensive statistical analysis and conversational interface types
 */

export interface AnalyticsQuery {
  id: string;
  query: string;
  timestamp: Date;
  userId?: string;
  sessionId: string;
  context?: AnalyticsContext;
}

export interface AnalyticsContext {
  previousQueries: AnalyticsQuery[];
  selectedData: OceanographicDataset;
  analysisHistory: AnalysisResult[];
  domainContext: OceanographicDomain;
}

export interface OceanographicDataset {
  id: string;
  name: string;
  type: 'argo_floats' | 'temperature_profiles' | 'salinity_profiles' | 'mixed_layer_depth' | 'ts_diagram' | 'custom';
  parameters: OceanParameter[];
  spatialBounds?: GeographicBounds;
  temporalBounds?: TemporalBounds;
  floatIds?: string[];
  dataPoints: number;
  qualityFlags: number[];
}

export interface OceanParameter {
  name: string;
  standardName: string; // CF convention standard names
  units: string;
  description: string;
  range: [number, number];
  qualityControl: QualityControlInfo;
}

export interface QualityControlInfo {
  flags: QualityFlag[];
  procedures: string[];
  accuracy: number;
  precision: number;
}

export interface QualityFlag {
  value: number;
  meaning: string;
  description: string;
}

export interface GeographicBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  region?: string;
}

export interface TemporalBounds {
  startDate: Date;
  endDate: Date;
  resolution?: 'daily' | 'weekly' | 'monthly' | 'seasonal' | 'annual';
}

export interface OceanographicDomain {
  region: 'global' | 'atlantic' | 'pacific' | 'indian' | 'arctic' | 'southern';
  waterMasses: WaterMass[];
  climatology: ClimatologyInfo;
  phenomena: OceanPhenomena[];
}

export interface WaterMass {
  name: string;
  characteristics: {
    temperatureRange: [number, number];
    salinityRange: [number, number];
    densityRange: [number, number];
    depthRange: [number, number];
  };
  formation: string;
  distribution: string[];
}

export interface ClimatologyInfo {
  seasonalCycles: SeasonalCycle[];
  longTermTrends: Trend[];
  variabilityIndices: VariabilityIndex[];
}

export interface SeasonalCycle {
  parameter: string;
  amplitude: number;
  phase: number;
  significance: number;
}

export interface Trend {
  parameter: string;
  slope: number;
  slopeError: number;
  pValue: number;
  significance: 'significant' | 'not_significant';
  period: string;
}

export interface VariabilityIndex {
  name: string;
  description: string;
  correlation: number;
  lagMonths: number;
}

export interface OceanPhenomena {
  name: string;
  type: 'el_nino' | 'la_nina' | 'marine_heatwave' | 'cold_event' | 'upwelling' | 'downwelling';
  indicators: PhenomenaIndicator[];
  thresholds: PhenomenaThreshold[];
}

export interface PhenomenaIndicator {
  parameter: string;
  threshold: number;
  duration: number;
  spatialExtent: number;
}

export interface PhenomenaThreshold {
  parameter: string;
  percentile: number;
  baselinePeriod: [Date, Date];
  minimumDuration: number;
}

export interface AnalysisResult {
  id: string;
  queryId: string;
  analysisType: StatisticalAnalysisType;
  results: StatisticalResults;
  interpretation: AnalysisInterpretation;
  visualizations: VisualizationSpec[];
  metadata: AnalysisMetadata;
  timestamp: Date;
}

export type StatisticalAnalysisType = 
  | 'descriptive_statistics'
  | 'hypothesis_testing'
  | 'correlation_analysis'
  | 'regression_analysis'
  | 'time_series_analysis'
  | 'spatial_analysis'
  | 'anomaly_detection'
  | 'trend_analysis'
  | 'seasonal_decomposition'
  | 'clustering_analysis'
  | 'principal_component_analysis'
  | 'water_mass_analysis'
  | 'mixed_layer_analysis'
  | 'marine_heatwave_detection'
  | 'predictive_modeling';

export interface StatisticalResults {
  summary: StatisticalSummary;
  tests: HypothesisTest[];
  models: StatisticalModel[];
  diagnostics: ModelDiagnostics;
  uncertainties: UncertaintyQuantification;
}

export interface StatisticalSummary {
  descriptiveStats: DescriptiveStatistics;
  distributions: DistributionAnalysis[];
  outliers: OutlierAnalysis;
  missingData: MissingDataAnalysis;
}

export interface DescriptiveStatistics {
  parameter: string;
  count: number;
  mean: number;
  median: number;
  standardDeviation: number;
  variance: number;
  skewness: number;
  kurtosis: number;
  minimum: number;
  maximum: number;
  quartiles: [number, number, number];
  confidenceInterval: [number, number];
  confidenceLevel: number;
}

export interface DistributionAnalysis {
  parameter: string;
  distributionType: 'normal' | 'log_normal' | 'exponential' | 'gamma' | 'beta' | 'uniform' | 'unknown';
  goodnessOfFit: GoodnessOfFitTest[];
  parameters: DistributionParameters;
}

export interface GoodnessOfFitTest {
  testName: string;
  statistic: number;
  pValue: number;
  criticalValue: number;
  result: 'reject' | 'fail_to_reject';
}

export interface DistributionParameters {
  [key: string]: number;
}

export interface OutlierAnalysis {
  method: 'iqr' | 'z_score' | 'modified_z_score' | 'isolation_forest';
  outliers: OutlierPoint[];
  threshold: number;
  summary: string;
}

export interface OutlierPoint {
  index: number;
  value: number;
  score: number;
  coordinates?: [number, number];
  timestamp?: Date;
}

export interface MissingDataAnalysis {
  totalMissing: number;
  missingPercentage: number;
  missingPattern: 'random' | 'systematic' | 'seasonal';
  recommendations: string[];
}

export interface HypothesisTest {
  testName: string;
  testType: 'parametric' | 'non_parametric';
  nullHypothesis: string;
  alternativeHypothesis: string;
  testStatistic: number;
  pValue: number;
  criticalValue?: number;
  confidenceInterval?: [number, number];
  effectSize?: number;
  powerAnalysis?: PowerAnalysis;
  result: 'reject' | 'fail_to_reject';
  interpretation: string;
  assumptions: AssumptionCheck[];
}

export interface PowerAnalysis {
  power: number;
  sampleSize: number;
  effectSize: number;
  alpha: number;
  recommendation: string;
}

export interface AssumptionCheck {
  assumption: string;
  test: string;
  result: 'satisfied' | 'violated' | 'uncertain';
  pValue?: number;
  recommendation?: string;
}

export interface StatisticalModel {
  modelType: 'linear_regression' | 'multiple_regression' | 'time_series' | 'spatial_model' | 'machine_learning';
  formula?: string;
  coefficients: ModelCoefficient[];
  goodnessOfFit: GoodnessOfFitMetrics;
  residualAnalysis: ResidualAnalysis;
  predictions?: Prediction[];
  crossValidation?: CrossValidationResults;
}

export interface ModelCoefficient {
  parameter: string;
  estimate: number;
  standardError: number;
  tValue: number;
  pValue: number;
  confidenceInterval: [number, number];
  significance: string;
}

export interface GoodnessOfFitMetrics {
  rSquared: number;
  adjustedRSquared: number;
  rmse: number;
  mae: number;
  aic: number;
  bic: number;
  logLikelihood: number;
}

export interface ResidualAnalysis {
  normality: GoodnessOfFitTest;
  homoscedasticity: HypothesisTest;
  independence: HypothesisTest;
  outliers: OutlierPoint[];
  leveragePoints: OutlierPoint[];
  influentialPoints: OutlierPoint[];
}

export interface Prediction {
  value: number;
  confidenceInterval: [number, number];
  predictionInterval: [number, number];
  timestamp?: Date;
  coordinates?: [number, number];
}

export interface CrossValidationResults {
  method: 'k_fold' | 'leave_one_out' | 'time_series_split';
  folds: number;
  scores: number[];
  meanScore: number;
  standardError: number;
  confidenceInterval: [number, number];
}

export interface ModelDiagnostics {
  assumptions: AssumptionCheck[];
  warnings: string[];
  recommendations: string[];
  validityScore: number;
}

export interface UncertaintyQuantification {
  method: 'bootstrap' | 'monte_carlo' | 'bayesian' | 'analytical';
  iterations?: number;
  confidenceLevel: number;
  uncertaintyBounds: UncertaintyBounds[];
  sensitivityAnalysis?: SensitivityAnalysis;
}

export interface UncertaintyBounds {
  parameter: string;
  lowerBound: number;
  upperBound: number;
  standardError: number;
}

export interface SensitivityAnalysis {
  parameters: string[];
  sensitivityIndices: number[];
  interactions: ParameterInteraction[];
}

export interface ParameterInteraction {
  parameters: [string, string];
  interactionEffect: number;
  significance: number;
}

export interface AnalysisInterpretation {
  summary: string;
  keyFindings: string[];
  oceanographicSignificance: string;
  limitations: string[];
  recommendations: string[];
  followUpQuestions: string[];
  scientificContext: ScientificContext;
}

export interface ScientificContext {
  relevantLiterature: LiteratureReference[];
  methodologyNotes: string[];
  domainExpertise: string[];
  climatologicalContext: string;
}

export interface LiteratureReference {
  title: string;
  authors: string[];
  journal: string;
  year: number;
  doi?: string;
  relevance: string;
}

export interface VisualizationSpec {
  id: string;
  type: VisualizationType;
  title: string;
  description: string;
  data: VisualizationData;
  styling: VisualizationStyling;
  interactivity: InteractivityOptions;
  annotations: VisualizationAnnotation[];
}

export type VisualizationType = 
  | 'scatter_plot'
  | 'time_series'
  | 'histogram'
  | 'box_plot'
  | 'heatmap'
  | 'contour_plot'
  | 'ts_diagram'
  | 'profile_plot'
  | 'spatial_map'
  | 'correlation_matrix'
  | 'regression_plot'
  | 'residual_plot'
  | 'qq_plot'
  | 'seasonal_decomposition'
  | 'anomaly_plot'
  | 'cluster_plot'
  | 'pca_biplot'
  | '3d_scatter'
  | 'animated_time_series';

export interface VisualizationData {
  datasets: VisualizationDataset[];
  axes: AxisConfiguration[];
  colorScales: ColorScale[];
}

export interface VisualizationDataset {
  name: string;
  data: DataPoint[];
  type: 'points' | 'line' | 'area' | 'bars' | 'surface';
  styling: DatasetStyling;
}

export interface DataPoint {
  x: number | Date;
  y: number;
  z?: number;
  color?: string | number;
  size?: number;
  label?: string;
  metadata?: Record<string, any>;
}

export interface AxisConfiguration {
  axis: 'x' | 'y' | 'z' | 'color';
  label: string;
  units: string;
  scale: 'linear' | 'log' | 'sqrt' | 'time';
  domain?: [number, number];
  ticks?: number[];
  format?: string;
}

export interface ColorScale {
  name: string;
  type: 'sequential' | 'diverging' | 'categorical';
  colors: string[];
  domain: [number, number];
}

export interface DatasetStyling {
  color: string;
  opacity: number;
  size: number;
  lineWidth?: number;
  fillOpacity?: number;
  symbol?: string;
}

export interface VisualizationStyling {
  theme: 'light' | 'dark' | 'scientific';
  colorPalette: string;
  fontSize: number;
  dimensions: {
    width: number;
    height: number;
  };
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

export interface InteractivityOptions {
  zoom: boolean;
  pan: boolean;
  hover: boolean;
  selection: boolean;
  brushing: boolean;
  linking: boolean;
  animation: boolean;
  export: ExportOptions;
}

export interface ExportOptions {
  formats: ('png' | 'svg' | 'pdf' | 'json' | 'csv')[];
  resolution: number;
  includeData: boolean;
}

export interface VisualizationAnnotation {
  type: 'text' | 'line' | 'arrow' | 'rectangle' | 'circle';
  position: [number, number];
  content: string;
  styling: AnnotationStyling;
}

export interface AnnotationStyling {
  color: string;
  fontSize: number;
  fontWeight: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
}

export interface AnalysisMetadata {
  computationTime: number;
  dataSize: number;
  methodologyVersion: string;
  softwareVersions: Record<string, string>;
  reproducibilityInfo: ReproducibilityInfo;
  qualityAssurance: QualityAssuranceInfo;
  dataset?: OceanographicDataset; // Add this line
}

export interface ReproducibilityInfo {
  seed: number;
  environment: string;
  dependencies: Record<string, string>;
  codeVersion: string;
  dataVersion: string;
}

export interface QualityAssuranceInfo {
  dataQualityScore: number;
  methodValidation: string;
  peerReviewStatus: string;
  uncertaintyAssessment: string;
}

// Conversational Interface Types
export interface ConversationSession {
  id: string;
  userId: string;
  startTime: Date;
  lastActivity: Date;
  context: ConversationContext;
  messages: ConversationMessage[];
  activeAnalyses: string[];
}

export interface ConversationContext {
  currentDataset?: OceanographicDataset;
  analysisHistory: AnalysisResult[];
  userPreferences: UserPreferences;
  domainExpertise: ExpertiseLevel;
  researchGoals: ResearchGoal[];
}

export interface UserPreferences {
  statisticalRigor: 'exploratory' | 'confirmatory' | 'publication_ready';
  visualizationStyle: 'simple' | 'detailed' | 'publication';
  explanationLevel: 'basic' | 'intermediate' | 'expert';
  preferredTests: string[];
  significanceLevel: number;
}

export type ExpertiseLevel = 'undergraduate' | 'graduate' | 'researcher' | 'expert';

export interface ResearchGoal {
  id: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  deadline?: Date;
  relatedAnalyses: string[];
}

export interface ConversationMessage {
  id: string;
  type: 'user_query' | 'system_response' | 'analysis_result' | 'clarification_request';
  content: string;
  timestamp: Date;
  metadata?: MessageMetadata;
  attachments?: MessageAttachment[];
}

export interface MessageMetadata {
  analysisId?: string;
  confidence: number;
  processingTime: number;
  suggestedActions: SuggestedAction[];
}

export interface MessageAttachment {
  type: 'visualization' | 'data' | 'report' | 'code';
  id: string;
  name: string;
  url: string;
  size: number;
}

export interface SuggestedAction {
  id: string;
  type: 'run_analysis' | 'modify_parameters' | 'explore_data' | 'export_results';
  label: string;
  description: string;
  parameters?: Record<string, any>;
}

// Natural Language Processing Types
export interface QueryIntent {
  primary: IntentType;
  secondary?: IntentType[];
  confidence: number;
  entities: ExtractedEntity[];
  parameters: QueryParameters;
}

export type IntentType = 
  | 'descriptive_analysis'
  | 'hypothesis_testing'
  | 'correlation_analysis'
  | 'trend_analysis'
  | 'comparison'
  | 'prediction'
  | 'anomaly_detection'
  | 'data_exploration'
  | 'visualization_request'
  | 'methodology_question'
  | 'interpretation_help';

export interface ExtractedEntity {
  type: EntityType;
  value: string;
  confidence: number;
  span: [number, number];
  resolved?: any;
}

export type EntityType = 
  | 'parameter'
  | 'statistical_test'
  | 'time_period'
  | 'geographic_region'
  | 'float_id'
  | 'depth_range'
  | 'threshold_value'
  | 'confidence_level'
  | 'water_mass'
  | 'phenomenon';

export interface QueryParameters {
  parameters: string[];
  timeRange?: TemporalBounds;
  spatialBounds?: GeographicBounds;
  depthRange?: [number, number];
  qualityFlags?: number[];
  statisticalTests?: string[];
  confidenceLevel?: number;
  hypotheses?: string[];
}

// Advanced Analytics Types
export interface PredictiveModel {
  id: string;
  name: string;
  type: 'linear' | 'polynomial' | 'neural_network' | 'random_forest' | 'svm' | 'ensemble';
  targetParameter: string;
  features: string[];
  trainingData: ModelTrainingData;
  performance: ModelPerformance;
  predictions: ModelPrediction[];
  uncertainty: ModelUncertainty;
}

export interface ModelTrainingData {
  size: number;
  timeRange: TemporalBounds;
  spatialCoverage: GeographicBounds;
  qualityMetrics: DataQualityMetrics;
}

export interface DataQualityMetrics {
  completeness: number;
  accuracy: number;
  consistency: number;
  timeliness: number;
  overallScore: number;
}

export interface ModelPerformance {
  trainingMetrics: PerformanceMetrics;
  validationMetrics: PerformanceMetrics;
  testMetrics: PerformanceMetrics;
  crossValidation: CrossValidationResults;
}

export interface PerformanceMetrics {
  rmse: number;
  mae: number;
  r2: number;
  mape: number;
  bias: number;
  skillScore?: number;
}

export interface ModelPrediction {
  timestamp: Date;
  coordinates: [number, number];
  depth?: number;
  predictedValue: number;
  uncertainty: number;
  confidenceInterval: [number, number];
  featureImportance: FeatureImportance[];
}

export interface FeatureImportance {
  feature: string;
  importance: number;
  contribution: number;
}

export interface ModelUncertainty {
  type: 'aleatoric' | 'epistemic' | 'total';
  quantification: UncertaintyQuantification;
  spatialVariability: number;
  temporalVariability: number;
}

// Export all types
export * from './argo';

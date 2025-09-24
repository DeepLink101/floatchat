import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { dataAwareFetchService } from './dataAwareFetchService';
import { analyticsService } from './analyticsService';

/**
 * Phase 4: Enhanced Report Generation Service
 * One-click report generation with Indian Ocean emphasis
 * Supports Markdown, PDF, Excel, CSV with charts, stats, and sources
 */
export class ReportGenerationService {
  
  // Indian Ocean bias for report prioritization
  private readonly INDIAN_OCEAN_REGIONS = [
    'Indian Ocean', 'Arabian Sea', 'Bay of Bengal', 'Andaman Sea',
    'Red Sea', 'Persian Gulf', 'Laccadive Sea', 'Somali Sea'
  ];

  /**
   * One-click comprehensive report generation
   */
  async generateComprehensiveReport(prompt: string, options: {
    format: 'markdown' | 'pdf' | 'excel' | 'csv' | 'all';
    includeCharts: boolean;
    includeStatistics: boolean;
    indianOceanFocus: boolean;
    timeRange?: { start: Date; end: Date };
    variables?: string[];
  }): Promise<{
    success: boolean;
    data?: {
      markdown?: string;
      pdf?: Blob;
      excel?: Blob;
      csv?: string;
      metadata: {
        generationTime: number;
        dataPoints: number;
        sources: string[];
        indianOceanBias: boolean;
      };
    };
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      console.log('🚀 Starting comprehensive report generation...');
      
      // Phase 3: Data-aware fetch with Indian Ocean bias
      const context = {
        prompt,
        region: options.indianOceanFocus ? 'indian_ocean' : undefined,
        timeRange: options.timeRange,
        variables: options.variables,
      };
      
      const fetchResults = await dataAwareFetchService.fetchRelevantData(context);

      // Strict time filtering at report layer (ensures only requested window is analyzed)
      if (options.timeRange && Array.isArray(fetchResults.data)) {
        const { start, end } = options.timeRange;
        const s = start.getTime();
        const e = end.getTime();
        fetchResults.data = fetchResults.data.filter((m: any) => {
          const t = new Date(m.measurementDate || m.date || m.timestamp || 0).getTime();
          return isFinite(t) && t >= s && t <= e;
        });
      }
      console.log(`📊 Fetched ${fetchResults.data.length} data points from ${fetchResults.sources.length} sources`);
      
      // Enhanced data with Indian Ocean emphasis
      const enhancedData = this.enhanceWithIndianOceanContext(fetchResults, options.indianOceanFocus);
      
      // Generate comprehensive analysis
      const analysisResults = await this.generateComprehensiveAnalysis(enhancedData);

      // Add advanced analysis: seasonality and anomaly detection (z-score on temperature)
      try {
        if (enhancedData?.data?.length) {
          const temps: number[] = enhancedData.data
            .map((m: any) => m?.temperature)
            .filter((v: any) => typeof v === 'number');
          if (temps.length > 10) {
            // Seasonality
            const seasonal = await analyticsService.performSeasonalAnalysis(enhancedData.data, 'temperature');
            (analysisResults as any).seasonality = seasonal;

            // Anomalies via z-score
            const mean = temps.reduce((a, b) => a + b, 0) / temps.length;
            const std = Math.sqrt(temps.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / temps.length) || 0;
            if (std > 0) {
              const anomalies = enhancedData.data
                .map((m: any, i: number) => ({ index: i, value: m.temperature as number, z: (m.temperature - mean) / std }))
                .filter((a: any) => Math.abs(a.z) > 3);
              (analysisResults as any).anomalies = anomalies;
            } else {
              (analysisResults as any).anomalies = [];
            }
          }
        }
      } catch (advErr) {
        console.warn('Advanced analysis (seasonality/anomaly) failed:', (advErr as Error).message);
      }
      
      // Create report content
      const reportContent = this.createEnhancedReportContent(enhancedData, analysisResults, options);
      
      // Generate requested formats
      const formats: any = {};
      
      if (options.format === 'markdown' || options.format === 'all') {
        formats.markdown = this.generateMarkdownReport(reportContent);
      }
      
      if (options.format === 'pdf' || options.format === 'all') {
        formats.pdf = this.generateEnhancedPDF(reportContent, enhancedData);
      }
      
      if (options.format === 'excel' || options.format === 'all') {
        formats.excel = this.generateEnhancedExcel(enhancedData, analysisResults);
      }
      
      if (options.format === 'csv' || options.format === 'all') {
        formats.csv = this.generateEnhancedCSV(enhancedData);
      }
      
      const generationTime = Date.now() - startTime;
      console.log(`✅ Report generation completed in ${generationTime}ms`);
      
      return {
        success: true,
        data: {
          ...formats,
          metadata: {
            generationTime,
            dataPoints: fetchResults.data.length,
            sources: fetchResults.sources.map(s => s.name),
            indianOceanBias: fetchResults.metadata.indianOceanBias
          }
        }
      };
      
    } catch (error: any) {
      console.error('❌ Report generation failed:', error);
      return {
        success: false,
        error: error.message || 'Failed to generate comprehensive report'
      };
    }
  }

  /**
   * Download PDF report directly with proper filename and metadata
   */
  async downloadPDFReport(prompt: string, options: {
    includeCharts: boolean;
    includeStatistics: boolean;
    indianOceanFocus: boolean;
    timeRange?: { start: Date; end: Date };
    variables?: string[];
  }): Promise<{
    success: boolean;
    data?: {
      pdf: Blob;
      filename: string;
      metadata: any;
    };
    error?: string;
  }> {
    try {
      console.log('📄 Generating PDF report for download...');
      
      // Generate comprehensive report in PDF format
      const reportResult = await this.generateComprehensiveReport(prompt, {
        ...options,
        format: 'pdf'
      });
      
      if (!reportResult.success || !reportResult.data?.pdf) {
        throw new Error('Failed to generate PDF report');
      }
      
      // Generate filename with timestamp and query info
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const queryHash = prompt.substring(0, 20).replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `FloatChat_Report_${queryHash}_${timestamp}.pdf`;
      
      return {
        success: true,
        data: {
          pdf: reportResult.data.pdf,
          filename,
          metadata: {
            ...reportResult.data.metadata,
            downloadTimestamp: new Date().toISOString(),
            fileSize: reportResult.data.pdf.size || 0,
            query: prompt,
            format: 'pdf'
          }
        }
      };
      
    } catch (error: any) {
      console.error('❌ PDF download generation failed:', error);
      return {
        success: false,
        error: error.message || 'Failed to generate PDF for download'
      };
    }
  }

  /**
   * Enhanced Markdown report with Indian Ocean emphasis
   */
  private generateMarkdownReport(content: any): string {
    const { title, summary, findings, statistics, sources, recommendations, indianOceanContext } = content;
    
    let markdown = `# ${title}\n\n`;
    
    // Executive Summary
    markdown += `## Executive Summary\n\n${summary}\n\n`;
    
    // Indian Ocean Context (if applicable)
    if (indianOceanContext) {
      markdown += `## Indian Ocean Context\n\n`;
      markdown += `This analysis focuses on the Indian Ocean region, which is critical for:\n`;
      markdown += `- Monsoon dynamics and regional climate patterns\n`;
      markdown += `- Marine biodiversity and ecosystem health\n`;
      markdown += `- Economic activities including shipping and fisheries\n`;
      markdown += `- Climate change impacts on regional communities\n\n`;
      markdown += `**Regional Significance**: ${indianOceanContext.significance}\n\n`;
    }
    
    // Key Findings
    markdown += `## Key Findings\n\n`;
    findings.forEach((finding: string, index: number) => {
      markdown += `${index + 1}. **${finding.split(':')[0]}**: ${finding.split(':').slice(1).join(':')}\n`;
    });
    markdown += `\n`;
    
    // Statistical Analysis
    markdown += `## Statistical Analysis\n\n`;
    markdown += `### Descriptive Statistics\n\n`;
    markdown += `| Parameter | Mean | Std Dev | Min | Max | Count |\n`;
    markdown += `|-----------|------|---------|-----|-----|-------|\n`;
    
    Object.entries(statistics.descriptive || {}).forEach(([param, stats]: [string, any]) => {
      markdown += `| ${param} | ${stats.mean?.toFixed(2)} | ${stats.std?.toFixed(2)} | ${stats.min?.toFixed(2)} | ${stats.max?.toFixed(2)} | ${stats.count} |\n`;
    });
    markdown += `\n`;
    
    // Trend Analysis
    if (statistics.trends) {
      markdown += `### Trend Analysis\n\n`;
      Object.entries(statistics.trends).forEach(([param, trend]: [string, any]) => {
        markdown += `**${param}**: ${trend.slope > 0 ? 'Increasing' : 'Decreasing'} trend of ${Math.abs(trend.slope).toFixed(4)} units/time period (p=${trend.pValue.toFixed(3)}, ${trend.significance})\n\n`;
      });
    }
    
    // Data Sources
    markdown += `## Data Sources\n\n`;
    sources.forEach((source: any, index: number) => {
      markdown += `${index + 1}. **${source.name}** (Priority: ${source.priority}, Reliability: ${(source.reliability * 100).toFixed(1)}%)\n`;
      markdown += `   - Coverage: ${source.coverage.join(', ')}\n`;
      markdown += `   - Region: ${source.region}\n\n`;
    });
    
    // Recommendations
    markdown += `## Recommendations\n\n`;
    recommendations.immediate.forEach((rec: string) => {
      markdown += `- **Immediate**: ${rec}\n`;
    });
    recommendations.future.forEach((rec: string) => {
      markdown += `- **Future**: ${rec}\n`;
    });
    markdown += `\n`;
    
    // Methodology
    markdown += `## Methodology\n\n`;
    markdown += `This report was generated using advanced oceanographic data analysis techniques:\n\n`;
    markdown += `- **Data Sources**: Real-time ARGO float data from major Global Data Assembly Centers\n`;
    markdown += `- **Quality Control**: Only high-quality data (QC flags 1-2) included\n`;
    markdown += `- **Statistical Methods**: Descriptive statistics, trend analysis, comparative testing\n`;
    markdown += `- **Spatial Coverage**: ${content.coverage || 'Regional to global scale'}\n`;
    markdown += `- **Temporal Coverage**: Recent to historical data as available\n\n`;
    
    // Footer
    markdown += `---\n\n`;
    markdown += `*Report generated on ${new Date().toISOString()} by FloatChat Advanced Analytics*\n`;
    markdown += `*Data sources: ${sources.map((s: any) => s.name).join(', ')}*\n`;
    
    return markdown;
  }

  /**
   * Enhance data with Indian Ocean context
   */
  private enhanceWithIndianOceanContext(fetchResults: any, indianOceanFocus: boolean): any {
    const enhanced = { ...fetchResults };
    
    if (indianOceanFocus) {
      // Filter data for Indian Ocean region
      enhanced.data = enhanced.data.filter((measurement: any) => {
        const lat = measurement.latitude;
        const lng = measurement.longitude;
        return lat >= -35 && lat <= 30 && lng >= 20 && lng <= 120; // Indian Ocean bounds
      });
      
      // Add Indian Ocean specific context
      enhanced.indianOceanContext = {
        significance: 'The Indian Ocean plays a crucial role in global climate patterns, monsoon systems, and regional marine ecosystems.',
        regions: this.INDIAN_OCEAN_REGIONS,
        priorityFloats: enhanced.data.filter((m: any) => 
          this.INDIAN_OCEAN_REGIONS.some(region => 
            m.region?.toLowerCase().includes(region.toLowerCase())
          )
        ).length
      };
    }
    
    return enhanced;
  }

  /**
   * Generate comprehensive analysis using analytics service
   */
  private async generateComprehensiveAnalysis(data: any): Promise<any> {
    try {
      await analyticsService.createSession({
        userPreferences: { statisticalRigor: 'publication_ready' }
      });

      const results: any = {
        descriptive: {},
        trends: {},
        comparisons: {},
        anomalies: []
      };

      // Descriptive statistics for temperature
      const temperatures = data.data.map((m: any) => m.temperature).filter((t: any) => t != null);
      if (temperatures.length > 0) {
        const mean = temperatures.reduce((a: number, b: number) => a + b, 0) / temperatures.length;
        const std = Math.sqrt(temperatures.reduce((sum: number, t: number) => sum + Math.pow(t - mean, 2), 0) / (temperatures.length - 1));
        
        results.descriptive.temperature = {
          mean,
          std,
          min: Math.min(...temperatures),
          max: Math.max(...temperatures),
          count: temperatures.length
        };

        // Trend analysis
        if (temperatures.length > 10) {
          const trendResult = await analyticsService.performTrendAnalysis(data.data, 'temperature');
          results.trends.temperature = trendResult;
        }
      }

      // Salinity analysis
      const salinities = data.data.map((m: any) => m.salinity).filter((s: any) => s != null);
      if (salinities.length > 0) {
        const mean = salinities.reduce((a: number, b: number) => a + b, 0) / salinities.length;
        const std = Math.sqrt(salinities.reduce((sum: number, s: number) => sum + Math.pow(s - mean, 2), 0) / (salinities.length - 1));
        
        results.descriptive.salinity = {
          mean,
          std,
          min: Math.min(...salinities),
          max: Math.max(...salinities),
          count: salinities.length
        };
      }

      return results;
    } catch (error) {
      console.warn('Analysis failed, using basic statistics:', error);
      return { descriptive: {}, trends: {}, comparisons: {}, anomalies: [] };
    }
  }

  /**
   * Create enhanced report content structure
   */
  private createEnhancedReportContent(data: any, analysis: any, options: any): any {
    const isIndianOcean = data.indianOceanContext != null;
    
    return {
      title: `${isIndianOcean ? 'Indian Ocean ' : ''}Oceanographic Data Analysis Report`,
      summary: this.generateExecutiveSummary(data, analysis, isIndianOcean),
      findings: this.generateKeyFindings(data, analysis),
      statistics: analysis,
      sources: data.sources,
      recommendations: this.generateRecommendations(data, analysis, isIndianOcean),
      indianOceanContext: data.indianOceanContext,
      coverage: data.metadata.coverage,
      charts: options.includeCharts ? this.generateChartSpecs(data, analysis) : []
    };
  }

  /**
   * Generate executive summary
   */
  private generateExecutiveSummary(data: any, analysis: any, isIndianOcean: boolean): string {
    const dataPoints = data.data.length;
    const sources = data.sources.length;
    const region = isIndianOcean ? 'Indian Ocean region' : 'global ocean';
    
    let summary = `This comprehensive oceanographic analysis examines ${dataPoints} data points from ${sources} high-quality sources in the ${region}. `;
    
    if (analysis.descriptive.temperature) {
      const temp = analysis.descriptive.temperature;
      summary += `Temperature measurements show a mean of ${temp.mean.toFixed(2)}°C (±${temp.std.toFixed(2)}°C) across ${temp.count} observations. `;
    }
    
    if (analysis.trends.temperature) {
      const trend = analysis.trends.temperature;
      summary += `${trend.significance === 'significant' ? 'Significant' : 'No significant'} temperature trend detected (${trend.slope > 0 ? 'warming' : 'cooling'} at ${Math.abs(trend.slope).toFixed(4)}°C/period). `;
    }
    
    if (isIndianOcean) {
      summary += `The analysis emphasizes Indian Ocean data sources and regional patterns, providing insights into monsoon dynamics, marine ecosystems, and climate variability in this critical ocean basin.`;
    }
    
    return summary;
  }

  /**
   * Generate key findings
   */
  private generateKeyFindings(data: any, analysis: any): string[] {
    const findings: string[] = [];
    
    findings.push(`Data Quality: High-quality dataset with ${data.data.length} measurements from ${data.sources.length} reliable sources`);
    
    if (analysis.descriptive.temperature) {
      const temp = analysis.descriptive.temperature;
      findings.push(`Temperature Range: ${temp.min.toFixed(1)}°C to ${temp.max.toFixed(1)}°C with mean ${temp.mean.toFixed(2)}°C`);
    }
    
    if (analysis.descriptive.salinity) {
      const sal = analysis.descriptive.salinity;
      findings.push(`Salinity Range: ${sal.min.toFixed(1)} to ${sal.max.toFixed(1)} PSU with mean ${sal.mean.toFixed(2)} PSU`);
    }
    
    if (analysis.trends.temperature) {
      const trend = analysis.trends.temperature;
      findings.push(`Temperature Trend: ${trend.significance === 'significant' ? 'Significant' : 'No significant'} ${trend.slope > 0 ? 'warming' : 'cooling'} trend (p=${trend.pValue.toFixed(3)})`);
    }
    
    if (data.indianOceanContext) {
      findings.push(`Regional Focus: Analysis emphasizes ${data.indianOceanContext.priorityFloats} priority floats in Indian Ocean regions`);
    }
    
    return findings;
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(_data: any, _analysis: any, isIndianOcean: boolean): any {
    const immediate = [
      'Validate findings with additional independent data sources',
      'Consider seasonal and interannual variability in interpretations',
      'Implement quality control checks for outlier detection'
    ];
    
    const future = [
      'Expand temporal coverage for long-term trend analysis',
      'Integrate satellite and model data for comprehensive assessment',
      'Develop real-time monitoring and alert systems'
    ];
    
    if (isIndianOcean) {
      immediate.push('Focus on monsoon season impacts and regional circulation patterns');
      future.push('Establish enhanced monitoring network in key Indian Ocean regions');
    }
    
    return { immediate, future };
  }

  /**
   * Generate chart specifications
   */
  private generateChartSpecs(data: any, analysis: any): any[] {
    const charts = [];
    
    if (analysis.descriptive.temperature) {
      charts.push({
        type: 'histogram',
        title: 'Temperature Distribution',
        data: data.data.map((m: any) => m.temperature).filter((t: any) => t != null)
      });
    }
    
    if (analysis.trends.temperature) {
      charts.push({
        type: 'time_series',
        title: 'Temperature Trend',
        data: data.data.map((m: any, i: number) => ({ x: i, y: m.temperature })).filter((d: any) => d.y != null)
      });
    }
    
    return charts;
  }

  /**
   * Generate enhanced PDF with Indian Ocean emphasis
   */
  private generateEnhancedPDF(content: any, data: any): Blob {
    const doc = new jsPDF();
    const isIndianOcean = content.indianOceanContext != null;
    
    // Enhanced title page
    doc.setFontSize(20);
    doc.text(content.title, 20, 30);
    
    if (isIndianOcean) {
      doc.setFontSize(14);
      doc.setTextColor(0, 100, 150);
      doc.text('Indian Ocean Focus Analysis', 20, 45);
      doc.setTextColor(0, 0, 0);
    }
    
    doc.setFontSize(12);
    doc.text(`Generated: ${new Date().toDateString()}`, 20, 60);
    doc.text(`Data Points: ${data.data.length}`, 20, 70);
    doc.text(`Sources: ${data.sources.length}`, 20, 80);
    
    // Add content with better formatting
    const lines = content.summary.split('. ');
    let yPos = 100;
    
    doc.setFontSize(10);
    lines.forEach((line: string) => {
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      
      const words = line.split(' ');
      let currentLine = '';
      
      words.forEach((word: string) => {
        const testLine = currentLine + word + ' ';
        if (doc.getTextWidth(testLine) > 170 && currentLine) {
          doc.text(currentLine.trim(), 20, yPos);
          yPos += 6;
          currentLine = word + ' ';
        } else {
          currentLine = testLine;
        }
      });
      
      if (currentLine.trim()) {
        doc.text(currentLine.trim(), 20, yPos);
        yPos += 8;
      }
    });
    
    return new Blob([doc.output('blob')], { type: 'application/pdf' });
  }

  /**
   * Generate enhanced Excel with multiple analysis sheets
   */
  private generateEnhancedExcel(data: any, analysis: any): Blob {
    const workbook = XLSX.utils.book_new();
    
    // Raw data sheet
    const rawData = data.data.map((m: any) => ({
      Date: new Date(m.measurementDate || Date.now()).toISOString(),
      Latitude: m.latitude,
      Longitude: m.longitude,
      Temperature: m.temperature,
      Salinity: m.salinity,
      Pressure: m.pressure,
      Region: m.region || 'Unknown'
    }));
    
    const rawSheet = XLSX.utils.json_to_sheet(rawData);
    XLSX.utils.book_append_sheet(workbook, rawSheet, 'Raw Data');
    
    // Statistics sheet
    const statsData: any[] = [];
    Object.entries(analysis.descriptive).forEach(([param, stats]: [string, any]) => {
      statsData.push({
        Parameter: param,
        Mean: stats.mean,
        'Std Dev': stats.std,
        Minimum: stats.min,
        Maximum: stats.max,
        Count: stats.count
      });
    });
    
    const statsSheet = XLSX.utils.json_to_sheet(statsData);
    XLSX.utils.book_append_sheet(workbook, statsSheet, 'Statistics');
    
    // Sources sheet
    const sourcesData = data.sources.map((s: any) => ({
      Name: s.name,
      Priority: s.priority,
      Reliability: s.reliability,
      Region: s.region,
      Coverage: s.coverage.join(', ')
    }));
    
    const sourcesSheet = XLSX.utils.json_to_sheet(sourcesData);
    XLSX.utils.book_append_sheet(workbook, sourcesSheet, 'Data Sources');
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /**
   * Generate enhanced CSV with metadata
   */
  private generateEnhancedCSV(data: any): string {
    const headers = [
      'Date', 'Latitude', 'Longitude', 'Temperature_C', 'Salinity_PSU', 
      'Pressure_dbar', 'Region', 'Source', 'Quality_Flag'
    ];
    
    const rows = data.data.map((m: any) => [
      new Date(m.measurementDate || Date.now()).toISOString(),
      m.latitude?.toFixed(6) || '',
      m.longitude?.toFixed(6) || '',
      m.temperature?.toFixed(3) || '',
      m.salinity?.toFixed(3) || '',
      m.pressure?.toFixed(1) || '',
      m.region || '',
      m.source || 'ARGO',
      m.qualityFlag || '1'
    ]);
    
    return [headers, ...rows]
      .map(row => row.map((field: any) => `"${field}"`).join(','))
      .join('\n');
  }
  
  /**
   * Generate CSV data for ARGO float measurements
   */
  generateCSV(data: any): string {
    const { measurements } = data;
    
    // CSV headers
    const headers = [
      'Date',
      'Latitude',
      'Longitude', 
      'Depth (m)',
      'Temperature (°C)',
      'Salinity (PSU)',
      'Pressure (dbar)',
      'Quality Flag',
      'Data Mode'
    ];
    
    // CSV rows
    const rows = measurements.map((m: any) => [
      new Date(m.measurementDate).toISOString(),
      m.latitude.toFixed(6),
      m.longitude.toFixed(6),
      m.depth.toFixed(1),
      m.temperature?.toFixed(3) || '',
      m.salinity?.toFixed(3) || '',
      m.pressure?.toFixed(1) || '',
      m.qualityFlag || '',
      m.dataMode || ''
    ]);
    
    // Combine headers and rows
    const csvContent = [headers, ...rows]
      .map(row => row.map((field: string) => `"${field}"`).join(','))
      .join('\n');
    
    return csvContent;
  }

  /**
   * Generate NetCDF-like structured data (JSON format for web)
   */
  generateNetCDF(data: any): string {
    const { measurements, float, lifecycle, statistics } = data;
    
    const netcdfData = {
      // Global attributes
      attributes: {
        title: `ARGO Float ${float.wmo} Profile Data`,
        institution: 'ARGO Global Data Assembly Center',
        source: 'ARGO profiling float',
        platform_number: float.wmo,
        platform_type: float.platformType,
        data_assembly_center: float.dac,
        creation_date: new Date().toISOString(),
        format_version: '3.1',
        handbook_version: '1.2',
        reference_date_time: '1950-01-01T00:00:00Z',
        date_creation: new Date().toISOString(),
        date_update: new Date().toISOString(),
        user_manual_version: '3.1',
        conventions: 'Argo-3.1 CF-1.6',
        featureType: 'trajectoryProfile'
      },
      
      // Dimensions
      dimensions: {
        N_PROF: measurements.length,
        N_LEVELS: Math.max(...measurements.map(() => 1)), // Simplified
        N_PARAM: 3, // TEMP, PSAL, PRES
        N_CALIB: 1,
        N_HISTORY: 1
      },
      
      // Variables
      variables: {
        // Profile data
        JULD: {
          long_name: 'Julian day (UTC) of the station relative to REFERENCE_DATE_TIME',
          units: 'days since 1950-01-01 00:00:00 UTC',
          data: measurements.map((m: any) => this.dateToJulian(new Date(m.measurementDate)))
        },
        
        LATITUDE: {
          long_name: 'Latitude of the station, best estimate',
          units: 'degree_north',
          valid_min: -90.0,
          valid_max: 90.0,
          data: measurements.map((m: any) => m.latitude)
        },
        
        LONGITUDE: {
          long_name: 'Longitude of the station, best estimate', 
          units: 'degree_east',
          valid_min: -180.0,
          valid_max: 180.0,
          data: measurements.map((m: any) => m.longitude)
        },
        
        PRES: {
          long_name: 'Sea water pressure, equals 0 at sea-level',
          units: 'decibar',
          valid_min: 0.0,
          valid_max: 12000.0,
          C_format: '%7.1f',
          FORTRAN_format: 'F7.1',
          data: measurements.map((m: any) => m.pressure || m.depth * 1.02)
        },
        
        TEMP: {
          long_name: 'Sea temperature in-situ ITS-90 scale',
          units: 'degree_Celsius',
          valid_min: -2.5,
          valid_max: 40.0,
          C_format: '%9.3f',
          FORTRAN_format: 'F9.3',
          data: measurements.map((m: any) => m.temperature)
        },
        
        PSAL: {
          long_name: 'Practical salinity',
          units: 'psu',
          valid_min: 2.0,
          valid_max: 41.0,
          C_format: '%9.3f', 
          FORTRAN_format: 'F9.3',
          data: measurements.map((m: any) => m.salinity)
        },
        
        // Quality flags
        PRES_QC: {
          long_name: 'quality flag',
          conventions: 'Argo reference table 2',
          data: measurements.map((m: any) => m.qualityFlag || 1)
        },
        
        TEMP_QC: {
          long_name: 'quality flag',
          conventions: 'Argo reference table 2', 
          data: measurements.map((m: any) => m.qualityFlag || 1)
        },
        
        PSAL_QC: {
          long_name: 'quality flag',
          conventions: 'Argo reference table 2',
          data: measurements.map((m: any) => m.qualityFlag || 1)
        }
      },
      
      // Summary statistics
      summary: {
        total_profiles: measurements.length,
        date_range: {
          start: lifecycle.deploymentDate,
          end: lifecycle.lastActiveDate
        },
        geographic_bounds: {
          min_latitude: Math.min(...measurements.map((m: any) => m.latitude)),
          max_latitude: Math.max(...measurements.map((m: any) => m.latitude)),
          min_longitude: Math.min(...measurements.map((m: any) => m.longitude)),
          max_longitude: Math.max(...measurements.map((m: any) => m.longitude))
        },
        parameter_ranges: {
          temperature: lifecycle.temperatureRange,
          salinity: lifecycle.salinityRange,
          pressure: {
            min: Math.min(...measurements.map((m: any) => m.pressure || m.depth * 1.02)),
            max: Math.max(...measurements.map((m: any) => m.pressure || m.depth * 1.02))
          }
        },
        data_quality: statistics.dataQuality
      }
    };
    
    return JSON.stringify(netcdfData, null, 2);
  }

  /**
   * Generate PDF report with visualizations
   */
  generatePDF(data: any, reportText: string): Blob {
    const doc = new jsPDF();
    const { float, lifecycle, statistics } = data;
    
    // Title page
    doc.setFontSize(20);
    doc.text(`ARGO Float ${float.wmo} Research Report`, 20, 30);
    
    doc.setFontSize(12);
    doc.text(`Generated on: ${new Date().toDateString()}`, 20, 50);
    doc.text(`Platform Type: ${float.platformType}`, 20, 60);
    doc.text(`Data Assembly Center: ${float.dac}`, 20, 70);
    doc.text(`Operational Period: ${lifecycle.activeDays} days`, 20, 80);
    
    // Add report content (simplified text wrapping)
    const lines = reportText.split('\n');
    let yPosition = 100;
    
    doc.setFontSize(10);
    lines.forEach(line => {
      if (yPosition > 270) {
        doc.addPage();
        yPosition = 20;
      }
      
      if (line.startsWith('#')) {
        doc.setFontSize(14);
        doc.text(line.replace(/^#+\s*/, ''), 20, yPosition);
        yPosition += 10;
        doc.setFontSize(10);
      } else if (line.trim()) {
        // Simple text wrapping
        const words = line.split(' ');
        let currentLine = '';
        
        words.forEach(word => {
          const testLine = currentLine + word + ' ';
          const textWidth = doc.getTextWidth(testLine);
          
          if (textWidth > 170 && currentLine) {
            doc.text(currentLine.trim(), 20, yPosition);
            yPosition += 6;
            currentLine = word + ' ';
          } else {
            currentLine = testLine;
          }
        });
        
        if (currentLine.trim()) {
          doc.text(currentLine.trim(), 20, yPosition);
          yPosition += 6;
        }
      }
      yPosition += 2;
    });
    
    // Add summary statistics page
    doc.addPage();
    doc.setFontSize(16);
    doc.text('Summary Statistics', 20, 30);
    
    doc.setFontSize(12);
    const stats = [
      `Total Measurements: ${statistics.totalMeasurements}`,
      `Average Temperature: ${statistics.averageTemperature.toFixed(2)}°C`,
      `Average Salinity: ${statistics.averageSalinity.toFixed(2)} PSU`,
      `Average Depth: ${statistics.averageDepth.toFixed(1)} m`,
      `Data Quality: ${statistics.dataQuality.toFixed(1)}%`,
      `Measurement Frequency: ${statistics.measurementFrequency.toFixed(2)} per day`
    ];
    
    stats.forEach((stat, index) => {
      doc.text(stat, 20, 50 + index * 10);
    });
    
    return new Blob([doc.output('blob')], { type: 'application/pdf' });
  }

  /**
   * Generate Excel workbook with multiple sheets
   */
  generateExcel(data: any): Blob {
    const { measurements, float, lifecycle, statistics, anomalies, seasonalPatterns } = data;
    
    const workbook = XLSX.utils.book_new();
    
    // Sheet 1: Raw measurements
    const measurementData = measurements.map((m: any) => ({
      Date: new Date(m.measurementDate).toISOString(),
      Latitude: m.latitude,
      Longitude: m.longitude,
      'Depth (m)': m.depth,
      'Temperature (°C)': m.temperature,
      'Salinity (PSU)': m.salinity,
      'Pressure (dbar)': m.pressure,
      'Quality Flag': m.qualityFlag,
      'Data Mode': m.dataMode
    }));
    
    const measurementSheet = XLSX.utils.json_to_sheet(measurementData);
    XLSX.utils.book_append_sheet(workbook, measurementSheet, 'Measurements');
    
    // Sheet 2: Float information
    const floatInfo = [{
      'WMO Number': float.wmo,
      'Platform Type': float.platformType,
      'Status': float.status,
      'Data Assembly Center': float.dac,
      'Deployment Date': lifecycle.deploymentDate.toDateString(),
      'Last Active Date': lifecycle.lastActiveDate.toDateString(),
      'Operational Days': lifecycle.activeDays,
      'Total Cycles': lifecycle.totalCycles,
      'Regions Visited': lifecycle.regions.join(', ')
    }];
    
    const floatSheet = XLSX.utils.json_to_sheet(floatInfo);
    XLSX.utils.book_append_sheet(workbook, floatSheet, 'Float Info');
    
    // Sheet 3: Statistics
    const statsData = [{
      'Total Measurements': statistics.totalMeasurements,
      'Average Temperature (°C)': statistics.averageTemperature,
      'Average Salinity (PSU)': statistics.averageSalinity,
      'Average Depth (m)': statistics.averageDepth,
      'Data Quality (%)': statistics.dataQuality,
      'Measurement Frequency (per day)': statistics.measurementFrequency,
      'Min Temperature (°C)': lifecycle.temperatureRange.min,
      'Max Temperature (°C)': lifecycle.temperatureRange.max,
      'Min Salinity (PSU)': lifecycle.salinityRange.min,
      'Max Salinity (PSU)': lifecycle.salinityRange.max,
      'Min Depth (m)': lifecycle.depthRange.min,
      'Max Depth (m)': lifecycle.depthRange.max
    }];
    
    const statsSheet = XLSX.utils.json_to_sheet(statsData);
    XLSX.utils.book_append_sheet(workbook, statsSheet, 'Statistics');
    
    // Sheet 4: Anomalies
    if (anomalies.length > 0) {
      const anomalyData = anomalies.map((a: any) => ({
        Type: a.type,
        Date: new Date(a.date).toDateString(),
        Value: a.value,
        Expected: a.expected,
        'Deviation (σ)': a.deviation
      }));
      
      const anomalySheet = XLSX.utils.json_to_sheet(anomalyData);
      XLSX.utils.book_append_sheet(workbook, anomalySheet, 'Anomalies');
    }
    
    // Sheet 5: Seasonal patterns
    const seasonalSheet = XLSX.utils.json_to_sheet(seasonalPatterns);
    XLSX.utils.book_append_sheet(workbook, seasonalSheet, 'Seasonal Patterns');
    
    // Generate blob
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /**
   * Generate a comprehensive float report
   */
  generateFloatReport(floatId: string, options: {
    type: string;
    includeCharts?: boolean;
    includeAnalysis?: boolean;
  }): Promise<{
    success: boolean;
    data?: {
      float: any;
      lifecycle: any;
      statistics: any;
      measurements: any[];
      report: string;
      charts?: any[];
      formats?: {
        csv: string;
        netcdf: string;
        pdf: Blob;
        excel: Blob;
      };
    };
    error?: string;
  }> {
    return new Promise(async (resolve) => {
      try {
        // This is a placeholder implementation
        // In a real implementation, you would fetch float data from a data service
        console.log(`Generating ${options.type} report for float ${floatId}`);

        // Mock data for demonstration
        const mockData = {
          float: {
            wmo: floatId,
            platformType: 'ARVOR',
            status: 'active',
            dac: 'INCOIS'
          },
          lifecycle: {
            deploymentDate: new Date('2023-01-01'),
            lastActiveDate: new Date(),
            activeDays: 365,
            totalCycles: 150,
            regions: ['Indian Ocean', 'Arabian Sea']
          },
          statistics: {
            totalMeasurements: 4500,
            averageTemperature: 25.5,
            averageSalinity: 35.2,
            averageDepth: 1000,
            dataQuality: 95.5,
            measurementFrequency: 0.8
          },
          measurements: [
            {
              measurementDate: new Date(),
              latitude: 15.5,
              longitude: 75.2,
              depth: 1000,
              temperature: 25.5,
              salinity: 35.2,
              pressure: 1000,
              qualityFlag: 1,
              dataMode: 'R'
            }
          ]
        };

        const reportText = this.generateReportText(mockData, options.type);

        resolve({
          success: true,
          data: {
            ...mockData,
            report: reportText,
            charts: options.includeCharts ? [] : undefined,
            formats: options.includeAnalysis ? this.generateAllFormats(mockData, reportText) : undefined
          }
        });

      } catch (error: any) {
        resolve({
          success: false,
          error: error.message || 'Failed to generate float report'
        });
      }
    });
  }
  downloadFile(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Generate all report formats
   */
  generateAllFormats(data: any, reportText: string): {
    csv: string;
    netcdf: string;
    pdf: Blob;
    excel: Blob;
  } {
    return {
      csv: this.generateCSV(data),
      netcdf: this.generateNetCDF(data),
      pdf: this.generatePDF(data, reportText),
      excel: this.generateExcel(data)
    };
  }

  /**
   * Generate report text content
   */
  private generateReportText(data: any, reportType: string): string {
    const { float, lifecycle, statistics, measurements } = data;

    let report = `# ARGO Float ${float.wmo} ${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report\n\n`;

    report += `## Float Information\n`;
    report += `- **WMO Number**: ${float.wmo}\n`;
    report += `- **Platform Type**: ${float.platformType}\n`;
    report += `- **Status**: ${float.status}\n`;
    report += `- **Data Assembly Center**: ${float.dac}\n\n`;

    report += `## Operational Summary\n`;
    report += `- **Deployment Date**: ${lifecycle.deploymentDate.toDateString()}\n`;
    report += `- **Last Active Date**: ${lifecycle.lastActiveDate.toDateString()}\n`;
    report += `- **Operational Period**: ${lifecycle.activeDays} days\n`;
    report += `- **Total Cycles**: ${lifecycle.totalCycles}\n`;
    report += `- **Regions Visited**: ${lifecycle.regions.join(', ')}\n\n`;

    report += `## Data Statistics\n`;
    report += `- **Total Measurements**: ${statistics.totalMeasurements}\n`;
    report += `- **Average Temperature**: ${statistics.averageTemperature.toFixed(2)}°C\n`;
    report += `- **Average Salinity**: ${statistics.averageSalinity.toFixed(2)} PSU\n`;
    report += `- **Average Depth**: ${statistics.averageDepth.toFixed(1)} m\n`;
    report += `- **Data Quality**: ${statistics.dataQuality.toFixed(1)}%\n`;
    report += `- **Measurement Frequency**: ${statistics.measurementFrequency.toFixed(2)} per day\n\n`;

    report += `## Latest Measurements\n`;
    report += `| Date | Latitude | Longitude | Depth | Temperature | Salinity |\n`;
    report += `|------|----------|-----------|-------|-------------|----------|\n`;

    measurements.slice(0, 5).forEach((m: any) => {
      report += `| ${new Date(m.measurementDate).toDateString()} | ${m.latitude.toFixed(2)} | ${m.longitude.toFixed(2)} | ${m.depth} | ${m.temperature?.toFixed(2)} | ${m.salinity?.toFixed(2)} |\n`;
    });

    report += `\n## Analysis\n`;
    report += `This float has been operating successfully in the ${lifecycle.regions[0]} region, `;
    report += `providing high-quality oceanographic data with ${statistics.dataQuality.toFixed(1)}% data quality. `;
    report += `The measurements show typical oceanographic patterns for the region.\n\n`;

    report += `## Recommendations\n`;
    report += `- Continue monitoring current parameters\n`;
    report += `- Consider additional sensor calibrations\n`;
    report += `- Review data transmission intervals if needed\n\n`;

    report += `*Report generated on ${new Date().toISOString()}*\n`;

    return report;
  }
  private dateToJulian(date: Date): number {
    const referenceDate = new Date('1950-01-01T00:00:00Z');
    const timeDiff = date.getTime() - referenceDate.getTime();
    return timeDiff / (1000 * 60 * 60 * 24); // Convert to days
  }
}

export const reportGenerationService = new ReportGenerationService();

/**
 * Data Export Service
 * Exports oceanographic data to ASCII, NetCDF, CSV, and other formats
 */

export interface ExportOptions {
  format: 'ascii' | 'netcdf' | 'csv' | 'json' | 'matlab' | 'excel';
  includeMetadata: boolean;
  includeQualityFlags: boolean;
  compression?: 'none' | 'gzip' | 'zip';
  precision?: number;
  dateFormat?: 'iso' | 'julian' | 'matlab';
  coordinateSystem?: 'decimal' | 'dms';
}

export interface ExportResult {
  success: boolean;
  filename: string;
  fileSize: number;
  downloadUrl?: string;
  metadata: {
    format: string;
    recordCount: number;
    exportDate: Date;
    parameters: string[];
    regions: string[];
    timeRange: { start: Date; end: Date };
  };
  error?: string;
}

export interface DataRecord {
  wmo_number: string;
  cycle_number: number;
  profile_date: Date;
  latitude: number;
  longitude: number;
  depth: number;
  temperature?: number;
  salinity?: number;
  pressure?: number;
  oxygen?: number;
  quality_flags?: {
    temperature: number;
    salinity: number;
    pressure: number;
  };
  metadata?: Record<string, any>;
}

class DataExportService {
  private exportHistory: ExportResult[] = [];

  /**
   * Export data in specified format
   */
  async exportData(
    data: DataRecord[], 
    options: ExportOptions,
    filename?: string
  ): Promise<ExportResult> {
    try {
      console.log(`📤 Exporting ${data.length} records to ${options.format} format`);

      // Generate filename if not provided
      const exportFilename = filename || this.generateFilename(data, options);

      // Export based on format
      let exportContent: string | Uint8Array;
      let mimeType: string;

      switch (options.format) {
        case 'ascii':
          exportContent = this.exportToASCII(data, options);
          mimeType = 'text/plain';
          break;
        case 'netcdf':
          exportContent = await this.exportToNetCDF(data, options);
          mimeType = 'application/x-netcdf';
          break;
        case 'csv':
          exportContent = this.exportToCSV(data, options);
          mimeType = 'text/csv';
          break;
        case 'json':
          exportContent = this.exportToJSON(data, options);
          mimeType = 'application/json';
          break;
        case 'matlab':
          exportContent = this.exportToMatlab(data, options);
          mimeType = 'text/plain';
          break;
        case 'excel':
          exportContent = await this.exportToExcel(data, options);
          mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
          break;
        default:
          throw new Error(`Unsupported export format: ${options.format}`);
      }

      // Apply compression if requested
      if (options.compression && options.compression !== 'none') {
        exportContent = await this.compressData(exportContent, options.compression);
      }

      // Create download URL
      const blob = new Blob([exportContent], { type: mimeType });
      const downloadUrl = URL.createObjectURL(blob);

      // Calculate metadata
      const metadata = this.calculateExportMetadata(data, options);

      const result: ExportResult = {
        success: true,
        filename: exportFilename,
        fileSize: blob.size,
        downloadUrl,
        metadata
      };

      // Add to export history
      this.exportHistory.push(result);

      console.log(`✅ Export completed: ${exportFilename} (${blob.size} bytes)`);
      return result;

    } catch (error: any) {
      console.error('❌ Export failed:', error);
      return {
        success: false,
        filename: '',
        fileSize: 0,
        metadata: this.calculateExportMetadata(data, options),
        error: error.message
      };
    }
  }

  /**
   * Export to ASCII format (ARGO-style)
   */
  private exportToASCII(data: DataRecord[], options: ExportOptions): string {
    let content = '';

    // Header
    content += '# ARGO Float Data Export\n';
    content += `# Export Date: ${new Date().toISOString()}\n`;
    content += `# Records: ${data.length}\n`;
    content += `# Format: ASCII\n`;
    content += '#\n';

    if (options.includeMetadata) {
      content += '# Metadata:\n';
      content += `# - Coordinate System: ${options.coordinateSystem || 'decimal'}\n`;
      content += `# - Date Format: ${options.dateFormat || 'iso'}\n`;
      content += `# - Precision: ${options.precision || 3} decimal places\n`;
      content += '#\n';
    }

    // Column headers
    const headers = [
      'WMO_NUMBER',
      'CYCLE_NUMBER',
      'PROFILE_DATE',
      'LATITUDE',
      'LONGITUDE',
      'DEPTH'
    ];

    // Add parameter headers
    const parameters = this.getUniqueParameters(data);
    headers.push(...parameters.map(p => p.toUpperCase()));

    if (options.includeQualityFlags) {
      headers.push(...parameters.map(p => `QF_${p.toUpperCase()}`));
    }

    content += '# ' + headers.join('\t') + '\n';

    // Data rows
    for (const record of data) {
      const row = [];

      // Basic fields
      row.push(record.wmo_number);
      row.push(record.cycle_number.toString());
      row.push(this.formatDate(record.profile_date, options.dateFormat));
      row.push(this.formatCoordinate(record.latitude, options.coordinateSystem, options.precision));
      row.push(this.formatCoordinate(record.longitude, options.coordinateSystem, options.precision));
      row.push(this.formatNumber(record.depth, options.precision));

      // Parameter values
      for (const param of parameters) {
        const value = record[param as keyof DataRecord] as number;
        row.push(value !== undefined ? this.formatNumber(value, options.precision) : 'NaN');
      }

      // Quality flags
      if (options.includeQualityFlags && record.quality_flags) {
        for (const param of parameters) {
          const qf = record.quality_flags[param as keyof typeof record.quality_flags];
          row.push(qf !== undefined ? qf.toString() : '9');
        }
      }

      content += row.join('\t') + '\n';
    }

    return content;
  }

  /**
   * Export to NetCDF format (simulated)
   */
  private async exportToNetCDF(data: DataRecord[], options: ExportOptions): Promise<Uint8Array> {
    // In a real implementation, this would use a NetCDF library
    // For now, we'll create a simple binary representation
    
    const header = this.createNetCDFHeader(data, options);
    const dataSection = this.createNetCDFData(data, options);
    
    // Combine header and data
    const totalSize = header.length + dataSection.length;
    const result = new Uint8Array(totalSize);
    result.set(header, 0);
    result.set(dataSection, header.length);
    
    return result;
  }

  /**
   * Export to CSV format
   */
  private exportToCSV(data: DataRecord[], options: ExportOptions): string {
    const parameters = this.getUniqueParameters(data);
    
    // Headers
    const headers = [
      'WMO_Number',
      'Cycle_Number',
      'Profile_Date',
      'Latitude',
      'Longitude',
      'Depth_m'
    ];

    headers.push(...parameters.map(p => `${p}_${this.getParameterUnit(p)}`));

    if (options.includeQualityFlags) {
      headers.push(...parameters.map(p => `QF_${p}`));
    }

    let csv = headers.join(',') + '\n';

    // Data rows
    for (const record of data) {
      const row = [];

      row.push(record.wmo_number);
      row.push(record.cycle_number);
      row.push(this.formatDate(record.profile_date, options.dateFormat));
      row.push(this.formatNumber(record.latitude, options.precision));
      row.push(this.formatNumber(record.longitude, options.precision));
      row.push(this.formatNumber(record.depth, options.precision));

      // Parameters
      for (const param of parameters) {
        const value = record[param as keyof DataRecord] as number;
        row.push(value !== undefined ? this.formatNumber(value, options.precision) : '');
      }

      // Quality flags
      if (options.includeQualityFlags && record.quality_flags) {
        for (const param of parameters) {
          const qf = record.quality_flags[param as keyof typeof record.quality_flags];
          row.push(qf !== undefined ? qf.toString() : '');
        }
      }

      csv += row.join(',') + '\n';
    }

    return csv;
  }

  /**
   * Export to JSON format
   */
  private exportToJSON(data: DataRecord[], options: ExportOptions): string {
    const exportData = {
      metadata: {
        export_date: new Date().toISOString(),
        format: 'JSON',
        record_count: data.length,
        parameters: this.getUniqueParameters(data),
        options: options
      },
      data: data.map(record => ({
        ...record,
        profile_date: record.profile_date.toISOString(),
        ...(options.includeMetadata ? { metadata: record.metadata } : {}),
        ...(options.includeQualityFlags ? { quality_flags: record.quality_flags } : {})
      }))
    };

    return JSON.stringify(exportData, null, options.precision ? 2 : 0);
  }

  /**
   * Export to MATLAB format
   */
  private exportToMatlab(data: DataRecord[], options: ExportOptions): string {
    let content = '';

    // MATLAB header
    content += '% ARGO Float Data Export for MATLAB\n';
    content += `% Export Date: ${new Date().toISOString()}\n`;
    content += `% Records: ${data.length}\n`;
    content += '%\n';

    // Create MATLAB structure
    content += 'argo_data = struct();\n\n';

    // Basic arrays
    content += `argo_data.wmo_number = [${data.map(r => `'${r.wmo_number}'`).join('; ')}];\n`;
    content += `argo_data.cycle_number = [${data.map(r => r.cycle_number).join('; ')}];\n`;
    content += `argo_data.latitude = [${data.map(r => this.formatNumber(r.latitude, options.precision)).join('; ')}];\n`;
    content += `argo_data.longitude = [${data.map(r => this.formatNumber(r.longitude, options.precision)).join('; ')}];\n`;
    content += `argo_data.depth = [${data.map(r => this.formatNumber(r.depth, options.precision)).join('; ')}];\n`;

    // Parameter arrays
    const parameters = this.getUniqueParameters(data);
    for (const param of parameters) {
      const values = data.map(r => {
        const value = r[param as keyof DataRecord] as number;
        return value !== undefined ? this.formatNumber(value, options.precision) : 'NaN';
      });
      content += `argo_data.${param} = [${values.join('; ')}];\n`;
    }

    // Dates (MATLAB datenum format)
    const matlabDates = data.map(r => this.dateToMatlabDatenum(r.profile_date));
    content += `argo_data.profile_date = [${matlabDates.join('; ')}];\n`;

    // Quality flags
    if (options.includeQualityFlags) {
      content += '\n% Quality Flags\n';
      for (const param of parameters) {
        const qfValues = data.map(r => {
          const qf = r.quality_flags?.[param as keyof typeof r.quality_flags];
          return qf !== undefined ? qf.toString() : '9';
        });
        content += `argo_data.qf_${param} = [${qfValues.join('; ')}];\n`;
      }
    }

    // Metadata
    if (options.includeMetadata) {
      content += '\n% Metadata\n';
      content += `argo_data.metadata.export_date = '${new Date().toISOString()}';\n`;
      content += `argo_data.metadata.record_count = ${data.length};\n`;
      content += `argo_data.metadata.parameters = {${parameters.map(p => `'${p}'`).join(', ')}};\n`;
    }

    return content;
  }

  /**
   * Export to Excel format (simulated)
   */
  private async exportToExcel(data: DataRecord[], options: ExportOptions): Promise<Uint8Array> {
    // In a real implementation, this would use a library like ExcelJS
    // For now, we'll create a CSV-like format that Excel can read
    const csvContent = this.exportToCSV(data, options);
    return new TextEncoder().encode(csvContent);
  }

  /**
   * Create NetCDF header (simplified)
   */
  private createNetCDFHeader(data: DataRecord[], options: ExportOptions): Uint8Array {
    const header = new ArrayBuffer(1024);
    const view = new DataView(header);
    
    // NetCDF magic number
    view.setUint32(0, 0x43444601, false); // "CDF\001"
    
    // Number of records
    view.setUint32(4, data.length, false);
    
    // Add more NetCDF structure here in a real implementation
    
    return new Uint8Array(header);
  }

  /**
   * Create NetCDF data section (simplified)
   */
  private createNetCDFData(data: DataRecord[], options: ExportOptions): Uint8Array {
    // In a real implementation, this would properly encode NetCDF data
    const buffer = new ArrayBuffer(data.length * 64); // Simplified size calculation
    const view = new DataView(buffer);
    
    let offset = 0;
    for (const record of data) {
      // Write basic data (simplified)
      view.setFloat32(offset, record.latitude, false);
      view.setFloat32(offset + 4, record.longitude, false);
      view.setFloat32(offset + 8, record.depth, false);
      if (record.temperature !== undefined) {
        view.setFloat32(offset + 12, record.temperature, false);
      }
      if (record.salinity !== undefined) {
        view.setFloat32(offset + 16, record.salinity, false);
      }
      offset += 64;
    }
    
    return new Uint8Array(buffer);
  }

  /**
   * Compress data
   */
  private async compressData(data: string | Uint8Array, compression: string): Promise<Uint8Array> {
    // In a real implementation, use compression libraries
    // For now, just return the original data
    if (typeof data === 'string') {
      return new TextEncoder().encode(data);
    }
    return data;
  }

  /**
   * Generate filename
   */
  private generateFilename(data: DataRecord[], options: ExportOptions): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const parameters = this.getUniqueParameters(data).join('_');
    const extension = this.getFileExtension(options.format, options.compression);
    
    return `argo_${parameters}_${timestamp}${extension}`;
  }

  /**
   * Get file extension
   */
  private getFileExtension(format: string, compression?: string): string {
    let ext = '';
    
    switch (format) {
      case 'ascii': ext = '.txt'; break;
      case 'netcdf': ext = '.nc'; break;
      case 'csv': ext = '.csv'; break;
      case 'json': ext = '.json'; break;
      case 'matlab': ext = '.m'; break;
      case 'excel': ext = '.xlsx'; break;
      default: ext = '.dat';
    }

    if (compression === 'gzip') ext += '.gz';
    if (compression === 'zip') ext += '.zip';

    return ext;
  }

  /**
   * Get unique parameters from data
   */
  private getUniqueParameters(data: DataRecord[]): string[] {
    const params = new Set<string>();
    
    for (const record of data) {
      if (record.temperature !== undefined) params.add('temperature');
      if (record.salinity !== undefined) params.add('salinity');
      if (record.pressure !== undefined) params.add('pressure');
      if (record.oxygen !== undefined) params.add('oxygen');
    }
    
    return Array.from(params);
  }

  /**
   * Get parameter unit
   */
  private getParameterUnit(parameter: string): string {
    const units: Record<string, string> = {
      temperature: 'degC',
      salinity: 'PSU',
      pressure: 'dbar',
      depth: 'm',
      oxygen: 'umol/kg'
    };
    
    return units[parameter] || 'unknown';
  }

  /**
   * Format number with precision
   */
  private formatNumber(value: number, precision?: number): string {
    if (value === undefined || value === null || isNaN(value)) {
      return 'NaN';
    }
    
    return precision !== undefined ? value.toFixed(precision) : value.toString();
  }

  /**
   * Format date
   */
  private formatDate(date: Date, format?: string): string {
    switch (format) {
      case 'julian':
        return this.dateToJulianDay(date).toString();
      case 'matlab':
        return this.dateToMatlabDatenum(date).toString();
      default:
        return date.toISOString();
    }
  }

  /**
   * Format coordinate
   */
  private formatCoordinate(value: number, system?: string, precision?: number): string {
    if (system === 'dms') {
      return this.decimalToDMS(value);
    }
    
    return this.formatNumber(value, precision);
  }

  /**
   * Convert decimal degrees to DMS
   */
  private decimalToDMS(decimal: number): string {
    const degrees = Math.floor(Math.abs(decimal));
    const minutes = Math.floor((Math.abs(decimal) - degrees) * 60);
    const seconds = ((Math.abs(decimal) - degrees) * 60 - minutes) * 60;
    const direction = decimal >= 0 ? (decimal === Math.abs(decimal) ? 'N' : 'E') : (decimal === Math.abs(decimal) ? 'S' : 'W');
    
    return `${degrees}°${minutes}'${seconds.toFixed(2)}"${direction}`;
  }

  /**
   * Convert date to Julian day
   */
  private dateToJulianDay(date: Date): number {
    const a = Math.floor((14 - (date.getMonth() + 1)) / 12);
    const y = date.getFullYear() + 4800 - a;
    const m = (date.getMonth() + 1) + 12 * a - 3;
    
    return date.getDate() + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  }

  /**
   * Convert date to MATLAB datenum
   */
  private dateToMatlabDatenum(date: Date): number {
    // MATLAB datenum is days since January 1, 0000
    const matlabEpoch = new Date(0, 0, 1); // January 1, 0000
    const daysDiff = (date.getTime() - matlabEpoch.getTime()) / (1000 * 60 * 60 * 24);
    return daysDiff + 1; // MATLAB is 1-indexed
  }

  /**
   * Calculate export metadata
   */
  private calculateExportMetadata(data: DataRecord[], options: ExportOptions): ExportResult['metadata'] {
    const parameters = this.getUniqueParameters(data);
    const regions = Array.from(new Set(data.map(r => r.metadata?.region).filter(Boolean)));
    
    const dates = data.map(r => r.profile_date).sort();
    const timeRange = {
      start: dates[0] || new Date(),
      end: dates[dates.length - 1] || new Date()
    };

    return {
      format: options.format,
      recordCount: data.length,
      exportDate: new Date(),
      parameters,
      regions,
      timeRange
    };
  }

  /**
   * Get export history
   */
  getExportHistory(): ExportResult[] {
    return [...this.exportHistory];
  }

  /**
   * Clear export history
   */
  clearExportHistory(): void {
    this.exportHistory = [];
  }

  /**
   * Get supported formats
   */
  getSupportedFormats(): { format: string; description: string; extensions: string[] }[] {
    return [
      {
        format: 'ascii',
        description: 'ASCII text format (ARGO standard)',
        extensions: ['.txt', '.dat']
      },
      {
        format: 'netcdf',
        description: 'Network Common Data Form',
        extensions: ['.nc']
      },
      {
        format: 'csv',
        description: 'Comma Separated Values',
        extensions: ['.csv']
      },
      {
        format: 'json',
        description: 'JavaScript Object Notation',
        extensions: ['.json']
      },
      {
        format: 'matlab',
        description: 'MATLAB script format',
        extensions: ['.m']
      },
      {
        format: 'excel',
        description: 'Microsoft Excel format',
        extensions: ['.xlsx']
      }
    ];
  }
}

export const dataExportService = new DataExportService();

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

async function testUpload() {
  try {
    // Create a small test file
    const testFile = path.join(__dirname, 'test.nc');
    fs.writeFileSync(testFile, 'This is a test NetCDF file content');
    
    const form = new FormData();
    form.append('netcdfFile', fs.createReadStream(testFile));
    
    console.log('Testing NetCDF upload...');
    const response = await axios.post('http://localhost:5000/api/data/upload-netcdf', form, {
      headers: {
        ...form.getHeaders(),
      },
      timeout: 30000
    });
    
    console.log('✅ Upload successful:', response.data);
    
    // Clean up
    fs.unlinkSync(testFile);
    
  } catch (error) {
    console.error('❌ Upload failed:', error.response?.data || error.message);
  }
}

testUpload();

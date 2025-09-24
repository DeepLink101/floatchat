-- FloatChat Database Schema
-- This script initializes the database with necessary extensions and tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable PostGIS with error handling
DO $$
BEGIN
    -- Check if PostGIS is available
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'postgis') THEN
        -- Create PostGIS extension if not exists
        IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
            CREATE EXTENSION IF NOT EXISTS postgis;
            RAISE NOTICE 'PostGIS extension created successfully';
        ELSE
            RAISE NOTICE 'PostGIS extension already exists';
        END IF;
    ELSE
        RAISE WARNING 'PostGIS extension is not available. Some geographic features may not work.';
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error initializing PostGIS: %', SQLERRM;
END;
$$;

-- Create ARGO floats table
CREATE TABLE IF NOT EXISTS argo_floats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wmo VARCHAR(20) UNIQUE NOT NULL,
    platform_type VARCHAR(50),
    latitude DECIMAL(10, 6),
    longitude DECIMAL(11, 6),
    status VARCHAR(20) DEFAULT 'active',
    deployment_date TIMESTAMP WITH TIME ZONE,
    last_update TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    cycle_number INTEGER,
    project_name VARCHAR(100),
    pi_name VARCHAR(100),
    data_center VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create ocean measurements table
CREATE TABLE IF NOT EXISTS ocean_measurements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    float_id UUID REFERENCES argo_floats(id) ON DELETE CASCADE,
    wmo VARCHAR(20) NOT NULL,
    cycle_number INTEGER,
    measurement_date TIMESTAMP WITH TIME ZONE,
    latitude DECIMAL(10, 6),
    longitude DECIMAL(11, 6),
    depth DECIMAL(8, 2),
    pressure DECIMAL(8, 2),
    temperature DECIMAL(6, 3),
    salinity DECIMAL(6, 3),
    dissolved_oxygen DECIMAL(6, 3),
    ph DECIMAL(4, 2),
    nitrate DECIMAL(6, 3),
    chlorophyll DECIMAL(8, 4),
    quality_flag INTEGER DEFAULT 1,
    data_mode CHAR(1) DEFAULT 'R',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create ocean profiles table
CREATE TABLE IF NOT EXISTS ocean_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    float_id UUID REFERENCES argo_floats(id) ON DELETE CASCADE,
    wmo VARCHAR(20) NOT NULL,
    cycle_number INTEGER,
    profile_date TIMESTAMP WITH TIME ZONE,
    latitude DECIMAL(10, 6),
    longitude DECIMAL(11, 6),
    profile_type VARCHAR(20) DEFAULT 'primary',
    data_mode CHAR(1) DEFAULT 'R',
    measurement_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create users table for authentication
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    name VARCHAR(100),
    role VARCHAR(20) DEFAULT 'user',
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create chat sessions table
CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_name VARCHAR(200),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES chat_sessions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    message_type VARCHAR(20) DEFAULT 'user', -- 'user', 'assistant', 'system'
    content TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create data exports table
CREATE TABLE IF NOT EXISTS data_exports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    export_type VARCHAR(50),
    file_format VARCHAR(10),
    file_path VARCHAR(500),
    file_size BIGINT,
    parameters JSONB,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_argo_floats_wmo ON argo_floats(wmo);
CREATE INDEX IF NOT EXISTS idx_argo_floats_status ON argo_floats(status);
CREATE INDEX IF NOT EXISTS idx_argo_floats_location ON argo_floats(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_argo_floats_last_update ON argo_floats(last_update);

CREATE INDEX IF NOT EXISTS idx_ocean_measurements_float_id ON ocean_measurements(float_id);
CREATE INDEX IF NOT EXISTS idx_ocean_measurements_wmo ON ocean_measurements(wmo);
CREATE INDEX IF NOT EXISTS idx_ocean_measurements_date ON ocean_measurements(measurement_date);
CREATE INDEX IF NOT EXISTS idx_ocean_measurements_location ON ocean_measurements(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_ocean_measurements_depth ON ocean_measurements(depth);
CREATE INDEX IF NOT EXISTS idx_ocean_measurements_quality ON ocean_measurements(quality_flag);

CREATE INDEX IF NOT EXISTS idx_ocean_profiles_float_id ON ocean_profiles(float_id);
CREATE INDEX IF NOT EXISTS idx_ocean_profiles_wmo ON ocean_profiles(wmo);
CREATE INDEX IF NOT EXISTS idx_ocean_profiles_date ON ocean_profiles(profile_date);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON chat_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id ON chat_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_data_exports_user_id ON data_exports(user_id);

-- Create spatial indexes for geographic queries
CREATE INDEX IF NOT EXISTS idx_argo_floats_geom ON argo_floats USING GIST(ST_Point(longitude, latitude));
CREATE INDEX IF NOT EXISTS idx_ocean_measurements_geom ON ocean_measurements USING GIST(ST_Point(longitude, latitude));

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_argo_floats_updated_at BEFORE UPDATE ON argo_floats FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_chat_sessions_updated_at BEFORE UPDATE ON chat_sessions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample ARGO float data
INSERT INTO argo_floats (wmo, platform_type, latitude, longitude, status, deployment_date, cycle_number, project_name, data_center) VALUES
('7900123', 'APEX', 20.5, -45.2, 'active', '2023-01-15', 145, 'ARGO_GLOBAL', 'IFREMER'),
('7900124', 'SOLO', 15.3, -35.8, 'active', '2023-02-20', 98, 'ARGO_GLOBAL', 'NOAA'),
('7900125', 'PROVOR', 12.8, 80.2, 'active', '2023-03-10', 203, 'ARGO_INDIA', 'INCOIS'),
('7900126', 'APEX', -10.2, 65.5, 'active', '2023-04-05', 156, 'ARGO_INDIA', 'CSIRO'),
('7900127', 'NOVA', 25.7, -30.1, 'active', '2023-05-12', 89, 'ARGO_ATLANTIC', 'BODC')
ON CONFLICT (wmo) DO NOTHING;

-- Insert sample ocean measurements
INSERT INTO ocean_measurements (float_id, wmo, cycle_number, measurement_date, latitude, longitude, depth, pressure, temperature, salinity, dissolved_oxygen, ph, quality_flag) 
SELECT 
    af.id,
    af.wmo,
    af.cycle_number,
    NOW() - (random() * interval '30 days'),
    af.latitude + (random() - 0.5) * 2,
    af.longitude + (random() - 0.5) * 2,
    (random() * 2000)::DECIMAL(8,2),
    (random() * 200 + 1)::DECIMAL(8,2),
    (random() * 30 + 5)::DECIMAL(6,3),
    (random() * 5 + 33)::DECIMAL(6,3),
    (random() * 8 + 2)::DECIMAL(6,3),
    (random() * 2 + 7)::DECIMAL(4,2),
    CASE WHEN random() > 0.1 THEN 1 ELSE 2 END
FROM argo_floats af
CROSS JOIN generate_series(1, 50);

-- Create Row Level Security (RLS) policies
ALTER TABLE argo_floats ENABLE ROW LEVEL SECURITY;
ALTER TABLE ocean_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ocean_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_exports ENABLE ROW LEVEL SECURITY;

-- Allow public read access to oceanographic data
CREATE POLICY "Public read access for argo_floats" ON argo_floats FOR SELECT USING (true);
CREATE POLICY "Public read access for ocean_measurements" ON ocean_measurements FOR SELECT USING (true);
CREATE POLICY "Public read access for ocean_profiles" ON ocean_profiles FOR SELECT USING (true);

-- Users can only access their own data
CREATE POLICY "Users can view own profile" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can view own chat sessions" ON chat_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own chat sessions" ON chat_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own chat sessions" ON chat_sessions FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view own chat messages" ON chat_messages FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own chat messages" ON chat_messages FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own data exports" ON data_exports FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own data exports" ON data_exports FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON argo_floats, ocean_measurements, ocean_profiles TO anon, authenticated;
GRANT ALL ON users, chat_sessions, chat_messages, data_exports TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

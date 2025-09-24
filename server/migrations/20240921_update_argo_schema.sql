-- Increase WMO field size and add constraints
ALTER TABLE argo_floats 
  ALTER COLUMN wmo TYPE VARCHAR(30),
  ADD CONSTRAINT wmo_format_check CHECK (wmo ~ '^\d+$'),
  ADD COLUMN IF NOT EXISTS source_gdac VARCHAR(100);

-- Add index on wmo for faster lookups
CREATE INDEX IF NOT EXISTS idx_argo_floats_wmo ON argo_floats(wmo);

-- Update existing data if needed
UPDATE argo_floats 
SET wmo = regexp_replace(wmo, '\D', '', 'g')
WHERE wmo ~ '\D';

-- Add comments for documentation
COMMENT ON TABLE argo_floats IS 'Stores ARGO float metadata and current status';
COMMENT ON COLUMN argo_floats.wmo IS 'World Meteorological Organization number, numeric only, up to 30 digits';
COMMENT ON COLUMN argo_floats.source_gdac IS 'Source GDAC server that provided this data';

-- Add function to update timestamps
CREATE OR REPLACE FUNCTION update_timestamps()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  IF TG_OP = 'INSERT' THEN
    NEW.created_at = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to argo_floats
CREATE TRIGGER update_argo_floats_timestamps
BEFORE INSERT OR UPDATE ON argo_floats
FOR EACH ROW EXECUTE FUNCTION update_timestamps();

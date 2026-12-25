-- Marca manual de cuenta vencida
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS cuenta_vencida BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN accounts.cuenta_vencida IS 'Marcada manualmente como vencida por el operador';

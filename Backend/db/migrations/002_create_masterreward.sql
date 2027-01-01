-- Master reward values for Rekap/Reward reports (PostgreSQL).
-- Roda 2: 25,000
-- Roda 4: 50,000

CREATE TABLE IF NOT EXISTS masterreward (
    idreward INTEGER PRIMARY KEY,
    reward NUMERIC(18, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by VARCHAR(50),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(50)
);

INSERT INTO masterreward (idreward, reward)
VALUES
    (2, 25000.00),
    (4, 50000.00)
ON CONFLICT (idreward) DO UPDATE
SET reward = EXCLUDED.reward,
    updated_at = NOW();

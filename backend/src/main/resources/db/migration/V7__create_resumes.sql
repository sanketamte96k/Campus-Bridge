-- ============================================================================
-- Migration V7: Create resumes table
-- Description: Stores metadata for student PDF resumes. File bytes are stored
--              outside public static directories via server-generated storage keys.
-- ============================================================================

CREATE TABLE IF NOT EXISTS resumes (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    uploaded_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_resumes PRIMARY KEY (id),

    -- Each student has at most one active resume metadata record (replace updates row)
    CONSTRAINT uq_resumes_user_id UNIQUE (user_id),

    -- Server-generated UUID storage filename must be unique
    CONSTRAINT uq_resumes_storage_key UNIQUE (storage_key),

    -- Clean up metadata if the owning user is removed
    CONSTRAINT fk_resumes_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,

    -- Strictly enforce non-empty PDF size up to 5 MB (5,242,880 bytes)
    CONSTRAINT ck_resumes_file_size CHECK (file_size > 0 AND file_size <= 5242880)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

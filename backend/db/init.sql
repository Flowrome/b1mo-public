CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE message_history (
    id SERIAL PRIMARY KEY,
    message TEXT NOT NULL,
    answer TEXT NOT NULL,
    sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
    answered_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE images (
    id SERIAL PRIMARY KEY,
    message_id INTEGER NOT NULL REFERENCES message_history(id) ON DELETE CASCADE,
    image TEXT
);

CREATE TABLE answer_embeddings (
    id SERIAL PRIMARY KEY,
    message_id INTEGER NOT NULL REFERENCES message_history(id) ON DELETE CASCADE,
    embedding VECTOR NOT NULL
);

CREATE TABLE answer_tools (
    id SERIAL PRIMARY KEY,
    message_id INTEGER NOT NULL REFERENCES message_history(id) ON DELETE CASCADE,
    answer TEXT,
    tool_called VARCHAR(255)
);

CREATE TABLE answer_tools_embeddings (
    id SERIAL PRIMARY KEY,
    answer_tools_id INTEGER NOT NULL REFERENCES answer_tools(id) ON DELETE CASCADE,
    embedding VECTOR NOT NULL
);
# B1MO Agent Backend

Developed with NestJS, a modern and scalable backend architecture for AI request processing with support for function calling, vision, embeddings, and vector databases.

## 🚀 Features

- **NestJS Framework**: Modular and testable architecture
- **Multiple AI Models**: Management of different Ollama models for specific tasks
- **Function Calling**: Support for tool/API execution during conversations
- **Vector Embeddings**: Semantic search with PostgreSQL + pgvector
- **Image Analysis**: Support for visual analysis through vision models
- **Authentication**: API Key-based authentication
- **Swagger Documentation**: Complete API automatically documented
- **PostgreSQL**: Robust database with relationships and cascading

## 📋 Table of Contents

- [Architecture](#architecture)
- [Setup](#setup)
- [Configuration](#configuration)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [AI Models](#ai-models)
- [Development](#development)
- [Testing](#testing)
- [Deployment](#deployment)

## 🏗️ Architecture

### Main Modules

```
backend/
├── src/
│   ├── app.module.ts           # Root module
│   ├── modules/
│   │   ├── ollama/             # Service for Ollama
│   │   ├── generative/         # Controller for generative AI
│   │   └── multer/             # File upload configuration
│   ├── services/
│   │   ├── prisma/             # Prisma Service
│   │   ├── file-reader/        # File management
│   │   └── guards/
│   │       └── api-key-auth/   # Authentication guard
│   └── utils/                  # Utilities and constants
├── prisma/
│   └── schema.prisma           # Database schema
├── system_prompts/             # Prompts for various scenarios
└── db/
    └── init.sql               # Initial database script
```

### General Workflow

1. **User Request**: The user sends a request via POST `/router/function`
2. **System Prompt**: The appropriate system prompt is loaded
3. **Function Calling**: The LLM model identifies and invokes the necessary tools
4. **Tool Execution**: The tools are executed with the provided parameters
5. **Final Response**: The LLM model responds integrating the tool results
6. **Database Storage**: Messages, responses, and embeddings are saved
7. **Response**: The response is returned to the user (including any files)

## 📦 Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Docker (optional for Ollama)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd backend

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env

# Generate Prisma client
npx prisma generate

# Create/update the database
npx prisma db push
```

## ⚙️ Configuration

### Environment Variables (.env)

```env
# WEB APP CONFIG
PORT=3000
HOST=0.0.0.0
STS_API_KEY=your_api_key_here
TZ=Europe/Rome
LOCATION=Italy

# OLLAMA
OLLAMA_HOST=http://localhost:11434
OLLAMA_FUNCTION_CALLING_MODEL=llama3.2:latest
OLLAMA_GENERAL_MODEL=gemma2:latest
OLLAMA_SMALL_TASK_MODEL=phi3:latest
OLLAMA_VL_MODEL=llama3.2-vision:latest
OLLAMA_EMBEDDING_MODEL=nomic-embed-text:latest

# DB
DATABASE_URL="postgresql://user:password@localhost:5432/b1mo_db?schema=public"

# SEARXNG (Web Search)
SEARXNG_URL=http://localhost:8080

# OpenWeather (Weather API)
OPENWEATHERMAP_API_KEY=your_key
OPENWEATHERMAP_PRICED=false
OPENWEATHERMAP_BASE_URL=https://api.openweathermap.org/data/2.5
```

### Database

The PostgreSQL database must support the `vector` type for embeddings. Make sure you have installed `pgvector`:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

## 🛣️ API Endpoints

### POST /router/function

Handles generative requests with function calling, file upload, and analysis.

**Header:**

```
Authorization: Bearer YOUR_API_KEY
Content-Type: multipart/form-data
```

**Body Parameters:**

- `message` (string, required): The user's message
- `file` (file, optional): File to analyze

**Response:**

```typescript
{
  answer: string,        // AI model response
  file?: string,         // Base64 of the analyzed file (if present)
}
```

**Internal Workflow:**

1. Load the appropriate system prompt
2. Send the request to the model with function calling
3. Execute the requested tools
4. Send the results to the model for final response
5. Save everything in database with embeddings
6. Return the response

## 🗄️ Database Schema

### Models

#### message_history

```prisma
model message_history {
  id                Int
  message           String
  answer            String
  sent_at           DateTime
  answered_at       DateTime
  answer_embeddings answer_embeddings[]
  answer_tools      answer_tools[]
  images            images[]
}
```

#### answer_tools

```prisma
model answer_tools {
  id                      Int
  message_id              Int
  answer                  String?
  tool_called             String?
  message_history         message_history
  answer_tools_embeddings answer_tools_embeddings[]
}
```

#### answer_embeddings

```prisma
model answer_embeddings {
  id              Int
  message_id      Int
  embedding       Unsupported("vector")
  message_history message_history
}
```

#### answer_tools_embeddings

```prisma
model answer_tools_embeddings {
  id              Int
  answer_tools_id Int
  embedding       Unsupported("vector")
  answer_tools    answer_tools
}
```

#### images

```prisma
model images {
  id              Int
  message_id      Int
  image           String?
  message_history message_history
}
```

## 🤖 AI Models

The system uses configurable Ollama models for different purposes:

| Model                           | Usage               | Prompt                               |
| ------------------------------- | ----------------- | ------------------------------------ |
| `OLLAMA_FUNCTION_CALLING_MODEL` | Function calling  | Executes tools and API calls        |
| `OLLAMA_GENERAL_MODEL`          | General responses | Normal responses to the user        |
| `OLLAMA_SMALL_TASK_MODEL`       | Simple tasks      | Fast queries, minor processing     |
| `OLLAMA_VL_MODEL`               | Vision            | Image and visual analysis           |
| `OLLAMA_EMBEDDING_MODEL`        | Embeddings        | Generates vectors for semantic search |

## 🛠️ Development

### Available Commands

```bash
# Install dependencies
npm install

# Development (with hot-reload)
npm run start:dev

# Build
npm run build

# Production
npm run start:prod

# Lint
npm run lint

# Format
npm run format

# Test
npm run test

# Test with coverage
npm run test:cov

# E2E tests
npm run test:e2e
```

### Prisma Scripts

```bash
# Pull schema from database
npm run prisma:pull

# Generate client
npm run prisma:generate

# Combined pull + generate
npm run prisma
```

## 🧪 Testing

### Unit Tests

Unit tests are present in `*.spec.ts`:

```bash
npm run test
```

### E2E Tests

End-to-end tests are in `test/`:

```bash
npm run test:e2e
```

## 🚀 Deployment

### Production

1. **Build**: `npm run build`
2. **Environment**: Configure the environment variables
3. **Database**: Run `npx prisma db push` or migrations
4. **Start**: `npm run start:prod`

### Docker (Optional)

Example `docker-compose.yml`:

```yaml
version: "3.8"

networks:
  hartpal-network:
    driver: bridge

services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      - POSTGRES_USER=b1mo
      - POSTGRES_PASSWORD=changemepassword
      - POSTGRES_DB=b1mo_dev
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backend/db:/docker-entrypoint-initdb.d
    networks:
      - hartpal-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U b1mo -d b1mo_dev"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build: 
      context: ./backend
      tags:
        - hartpal.backend:0.0.1
        - hartpal.backend:latest
    env_file:
      - ./backend/.env
    environment:
      - PYTHONUNBUFFERED=1
    ports:
      - 3001:3001
    networks:
      - hartpal-network
    depends_on:
      postgres:
        condition: service_healthy
```

## 🔒 Security

- **API Key Authentication**: All endpoints require a valid API key
- **Input Validation**: Parameter validation through `class-validator`
- **File Validation**: MIME type verification for uploads
- **CORS**: Configurable via environment variables

## 📝 System Prompts

System prompts are organized in `system_prompts/`:

- `systems/`: Base system prompts
- `answers/`: Predefined responses for specific scenarios

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the project
2. Create a branch for the feature (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

GPL - Requires derivative works to use the same license. Ensures all modified versions remain open-source.

## 🆘 Support

For issues or questions:

- Contact the development team
- Refer to NestJS and Prisma documentation

## 🙏 Credits

Developed with ❤️ using NestJS, Prisma, and Ollama.
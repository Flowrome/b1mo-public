# Stage 1: Build
FROM node:22.21.0-alpine AS build
WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Generate prisma client
RUN npm run prisma

# Build the application
RUN npm run build

# Stage 2: Production
FROM node:22.21.0-alpine AS production
WORKDIR /app

# Copy only package.json and dist folder from build stage
COPY package.json package-lock.json ./

RUN npm ci --only=production

COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma

# Create script per caricare variabili d'ambiente
RUN echo '#!/bin/sh' > /app/load_env.sh && \
    echo 'printenv > /app/.env' >> /app/load_env.sh && \
    echo 'npm run start:prod' >> /app/load_env.sh && \
    chmod +x /app/load_env.sh

EXPOSE 3001

# Punto di ingresso che carica le variabili ed esegue l'app
ENTRYPOINT ["/app/load_env.sh"]
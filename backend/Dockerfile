# ---- builder ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build
RUN cp src/db/schema.sql dist/db/schema.sql

# ---- runtime ----
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=builder /app/dist ./dist
RUN mkdir -p /data/uploads
EXPOSE 8004
CMD ["node", "dist/server.js"]

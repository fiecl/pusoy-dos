# ---- builder ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build
# TypeScript doesn't copy non-.ts files — bring schema.sql into dist by hand.
RUN cp src/db/schema.sql dist/db/schema.sql

# ---- runtime ----
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=builder /app/dist ./dist
EXPOSE 8004
CMD ["node", "dist/server.js"]

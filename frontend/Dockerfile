# ---- builder ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json angular.json tsconfig*.json ./
RUN npm install
COPY src ./src
RUN npm run build

# ---- runtime: nginx ----
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/pusoy-dos/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

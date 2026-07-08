FROM node:20-alpine AS builder

WORKDIR /app
COPY client/package.json client/package-lock.json* ./
RUN npm install
COPY client/ ./
RUN npm run build

FROM node:20-alpine

WORKDIR /app
COPY server/package.json server/package-lock.json* ./
RUN npm install
COPY server/ ./

COPY --from=builder /app/dist ./client/dist

EXPOSE 3000
CMD ["npx", "tsx", "src/index.ts"]

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm install --workspace=@palco/backend
COPY backend ./backend
RUN npx prisma generate --schema=backend/prisma/schema.prisma
RUN npm prune --omit=dev
WORKDIR /app/backend
EXPOSE 3333
CMD ["sh", "-c", "npx prisma migrate deploy --schema=prisma/schema.prisma && node src/server.js"]

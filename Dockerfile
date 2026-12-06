# PDF 14p Dockerfile 기반 (Node 18은 EOL이라 20 사용)
FROM node:25-alpine

WORKDIR /app

# Layer Caching: 의존성 파일만 먼저 복사
COPY package*.json .npmrc ./
# Production Ready: lock 파일 기준, devDependencies 제외 (--only=production 의 최신 표기)
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]

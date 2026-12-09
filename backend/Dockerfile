FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5000

# Keep all workspace manifests available so npm can validate the root lockfile,
# while installing production dependencies for the backend workspace only.
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY client/package.json ./client/package.json
COPY demo-site/package.json ./demo-site/package.json
RUN npm ci --omit=dev --workspace=backend --include-workspace-root=false

COPY backend ./backend

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5000/api/v1/ready').then((response) => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "backend/src/index.js"]

# Production image of the web app: the built frontend served by nginx, which also proxies /api.
# Build from the repository root (npm workspaces share one lockfile):
#   docker build -f frontend/Dockerfile -t atlax-web .

FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY e2e/package.json e2e/
# --ignore-scripts: the root "prepare" script installs git hooks, which the image does not need.
RUN --mount=type=cache,target=/root/.npm npm ci --workspace=frontend --include-workspace-root=false --ignore-scripts
COPY frontend/ frontend/
RUN npm run build --workspace=frontend

# Runs as a non-root user and listens on 8080.
FROM nginxinc/nginx-unprivileged:1.31-alpine
COPY frontend/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY frontend/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /src/frontend/dist /usr/share/nginx/html
EXPOSE 8080

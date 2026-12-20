# FoodRescue web app: the Vite build served by nginx, which also proxies /api and /ws to the backend,
# so the browser stays on one origin and the SameSite=Strict session cookie keeps working.
# Build:  docker build -t foodrescue-web ./frontend
# Optional build argument: VITE_CONTACT_EMAIL (shown on the Contact page).

# ---- build
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_CONTACT_EMAIL=""
ENV VITE_CONTACT_EMAIL=${VITE_CONTACT_EMAIL}
RUN npm run build

# ---- serve
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

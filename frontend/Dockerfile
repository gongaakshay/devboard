# Override these for local builds without a dhi.io login (see .env.example).
ARG NODE_BUILD_IMAGE=dhi.io/node:26-dev
ARG NODE_RUNTIME_IMAGE=dhi.io/node:26

FROM ${NODE_BUILD_IMAGE} AS build

WORKDIR /app

COPY package*.json ./

RUN npm install --legacy-peer-deps --maxsockets=3 --fetch-retries=5

RUN test -x node_modules/.bin/vite

COPY . .

# Browser tracing is baked in at build time (Vite replaces import.meta.env).
# Off by default so a plain `docker build` or compose run stays untraced.
ARG VITE_OTEL_ENABLED=false
ARG VITE_OTEL_ENVIRONMENT=dev
ARG VITE_APP_VERSION=dev
ENV VITE_OTEL_ENABLED=$VITE_OTEL_ENABLED \
    VITE_OTEL_ENVIRONMENT=$VITE_OTEL_ENVIRONMENT \
    VITE_APP_VERSION=$VITE_APP_VERSION

RUN npm run build

FROM nginx:alpine

RUN apk upgrade --no-cache

COPY --from=build /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 4173

CMD ["nginx", "-g", "daemon off;"]

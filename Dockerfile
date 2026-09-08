# Nuxt 4（ssr:false）以 nuxt generate 产出纯静态 SPA 到 .output/public，
# 由 nginx 托管；SPA 路由回退由 nginx try_files 处理。
FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm install

COPY . .
# 静态 SPA 的 runtimeConfig.public 在 generate 时烘焙：必须用 build-arg 传入，运行时 ENV 改不动已产物
ARG NUXT_PUBLIC_DEV_MODE=false
ARG NUXT_PUBLIC_API_TIMEOUT_MS=15000
ENV NUXT_PUBLIC_DEV_MODE=${NUXT_PUBLIC_DEV_MODE}
ENV NUXT_PUBLIC_API_TIMEOUT_MS=${NUXT_PUBLIC_API_TIMEOUT_MS}
RUN npm run generate

# nginx 官方镜像启动时会对 /etc/nginx/templates/*.template 做 envsubst，
# 只替换已定义的环境变量（$uri 等 nginx 变量不受影响）。
FROM nginx:1.27-alpine

# socat 用于把 nginx 的上游请求经本机代理（Clash）CONNECT 隧道转发到后端，
# 解决「容器直连后端网络不通、但宿主代理可达」的场景。
RUN apk add --no-cache socat

COPY nginx.conf /etc/nginx/templates/default.conf.template

# 后端主机名：默认为文档给出的调试后端，可用 docker run -e BACKEND_HOST=xxx 覆盖。
# 网关按 Host 白名单路由，nginx 会把 Host 头改写为该值（等价于 changeOrigin: true）。
ENV BACKEND_HOST=yeex.bebeto.top
# 生产镜像强制真后端：Mock/免登录模式只能由本地 .env 显式开启
ENV NUXT_PUBLIC_DEV_MODE=false
# 宿主代理（Clash 默认 7897）；容器内经 host.docker.internal 访问宿主机
ENV PROXY_HOST=host.docker.internal
ENV PROXY_PORT=7897

COPY --from=build /app/.output/public /usr/share/nginx/html

EXPOSE 80

# 先起 socat 隧道（TCP-LISTEN:9180 → PROXY:<clash>:BACKEND_HOST:80），再启动 nginx。
# nginx 的 /api、/ws 全部指向上游 127.0.0.1:9180。
CMD ["sh", "-c", "socat TCP-LISTEN:9180,fork,reuseaddr PROXY:${PROXY_HOST}:${BACKEND_HOST}:80,proxyport=${PROXY_PORT} & exec nginx -g 'daemon off;'"]

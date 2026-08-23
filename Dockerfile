# Nuxt 4（ssr:false）以 nuxt generate 产出纯静态 SPA 到 .output/public，
# 由 nginx 托管；SPA 路由回退由 nginx try_files 处理。
FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm install

COPY . .
RUN npm run generate

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/.output/public /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# Stage 1: Build front-end application
FROM node:20-slim AS build

WORKDIR /usr/src/app

COPY package.json ./
RUN npm install

COPY . .

# Write a .env file from Railway's runtime environment variables so Vite
# picks them up at build time. ARG/--build-arg is not used because Railway
# exposes variables as plain environment variables, not Docker build args.
RUN echo "VITE_API_URL=${VITE_API_URL:-http://localhost:5000}" > .env && \
    echo "VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}" >> .env && \
    echo "VITE_GOOGLE_MAPS_API_KEY=${VITE_GOOGLE_MAPS_API_KEY}" >> .env

RUN npm run build

# Stage 2: Serve static files with Nginx
FROM nginx:stable-alpine

COPY --from=build /usr/src/app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

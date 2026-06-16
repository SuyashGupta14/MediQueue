# Stage 1: Build patient-portal static files
FROM node:20-slim AS build

WORKDIR /usr/src/app

COPY package.json ./
RUN npm install

COPY . .

# Declare ARG without a default so Railway's injected build-arg value is used.
# If not provided (e.g. local builds), fall back to localhost.
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL:-http://localhost:5000}

RUN echo "Building with VITE_API_URL=${VITE_API_URL}" && \
    npm run build

# Stage 2: Serve static files with Nginx
FROM nginx:stable-alpine

COPY --from=build /usr/src/app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

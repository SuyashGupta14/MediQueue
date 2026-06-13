# Stage 1: Build patient-portal static files
FROM node:20-slim AS build

WORKDIR /usr/src/app

COPY package.json ./
RUN npm install

COPY . .

# Set up build arguments for environment variables
ARG VITE_API_URL=http://localhost:5000

ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# Stage 2: Serve static files with Nginx
FROM nginx:stable-alpine

COPY --from=build /usr/src/app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

FROM node:18-alpine

WORKDIR /app

RUN apk add --no-cache git dcron

COPY package*.json ./
RUN npm install

COPY . .

RUN mkdir -p /app/temp && chmod 755 /app/temp

RUN echo "0 2 * * * cd /app && node -e 'require(\"./src/utils/cleanup\").cleanupTempDirectory()' >> /var/log/cron.log 2>&1" > /etc/crontabs/root

EXPOSE 4000
EXPOSE 4001

# RUN echo '#!/bin/sh\ncrond -b -l 8\nnpm run dev' > /app/start.sh && chmod +x /app/start.sh
CMD ["npm", "run", "dev"]